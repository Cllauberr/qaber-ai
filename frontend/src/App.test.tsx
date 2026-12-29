import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { resultToMarkdown, summarize } from './lib/markdown';
import type { Result } from './types';

const cases: Result = {
  mode: 'cases',
  status: 'answered',
  missing_questions: [],
  assumptions: ['O e-mail já está confirmado'],
  beginner_note: 'Separei entradas aceitas e recusadas.',
  technique: 'Partição de equivalência',
  items: [
    {
      id: 'TC-01',
      title: 'Senha errada não libera o acesso',
      type: 'negative',
      priority: 'high',
      precondition: 'Conta existe',
      steps: ['Digitar a senha errada', 'Entrar'],
      expected: 'Acesso recusado',
    },
  ],
};
const needsInfo: Result = { ...cases, status: 'needs_info', assumptions: [], items: [], missing_questions: ['Quem aprova?'] };

const fetchMock = vi.fn();
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const sent = (call: number) => JSON.parse(fetchMock.mock.calls[call][1].body);
const button = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(cleanup);

test('envia o pedido com modo e nível, mostra os casos e limpa o campo', async () => {
  fetchMock.mockResolvedValue(reply(cases));
  const user = userEvent.setup();
  render(<App />);
  expect(button('Gerar ficha')).toHaveProperty('disabled', true);
  await user.click(screen.getByRole('radio', { name: 'Pleno' }));
  await user.type(screen.getByLabelText('História ou regra'), 'Login');
  await user.click(button('Gerar ficha'));

  await screen.findByText('Senha errada não libera o acesso');
  expect(sent(0)).toMatchObject({ mode: 'cases', level: 'pro', message: 'Login', context: null });
  expect(screen.getByLabelText('História ou regra')).toHaveProperty('value', '');
});

test('perguntas faltantes são respondidas na ficha, que é substituída', async () => {
  fetchMock.mockResolvedValueOnce(reply(needsInfo)).mockResolvedValueOnce(reply(cases));
  const user = userEvent.setup();
  render(<App />);
  await user.click(button(/Login com senha errada/));
  await user.type(await screen.findByLabelText('Quem aprova?'), 'O gerente');
  await user.click(button('Responder e gerar'));

  await screen.findByText('Senha errada não libera o acesso');
  expect(sent(1).answers).toEqual([{ question: 'Quem aprova?', answer: 'O gerente' }]);
  expect(screen.getAllByRole('article')).toHaveLength(1);
});

test('assumir e seguir avisa o backend e leva o que foi respondido', async () => {
  fetchMock.mockResolvedValueOnce(reply(needsInfo)).mockResolvedValueOnce(reply(cases));
  const user = userEvent.setup();
  render(<App />);
  await user.click(button(/Login com senha errada/));
  await user.type(await screen.findByLabelText('Quem aprova?'), 'O gerente');
  await user.click(button('Assumir e seguir'));
  await screen.findByText('Confira o que foi suposto');
  expect(sent(1).allow_assumptions).toBe(true);
  expect(sent(1).answers).toEqual([{ question: 'Quem aprova?', answer: 'O gerente' }]);
});

test('erro mostra a mensagem do servidor, mantém o texto e permite repetir', async () => {
  fetchMock.mockResolvedValueOnce(reply({ detail: 'Limite atingido' }, 429)).mockResolvedValueOnce(reply(cases));
  const user = userEvent.setup();
  render(<App />);
  await user.type(screen.getByLabelText('História ou regra'), 'Login');
  await user.click(button('Gerar ficha'));
  await screen.findByText('Limite atingido');
  expect(screen.getByLabelText('História ou regra')).toHaveProperty('value', 'Login');
  await user.click(button('Tentar de novo'));
  await screen.findByText('Senha errada não libera o acesso');
  expect(screen.queryByText('Limite atingido')).toBeNull();
});

test('cancelar interrompe o pedido sem mostrar erro', async () => {
  fetchMock.mockImplementation(
    (_url, { signal }: { signal: AbortSignal }) =>
      new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('abort')))),
  );
  const user = userEvent.setup();
  render(<App />);
  await user.click(button(/Campo de e-mail/));
  await user.click(button('Cancelar'));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull());
  expect(screen.queryByRole('alert')).toBeNull();
});

test('continuar envia a ficha anterior como contexto', async () => {
  fetchMock.mockImplementation(async () => reply(cases));
  const user = userEvent.setup();
  render(<App />);
  await user.click(button(/Login com senha errada/));
  await user.click(await screen.findByRole('button', { name: 'Continuar daqui' }));
  await user.type(screen.getByLabelText('História ou regra'), 'Detalhe o TC-01');
  await user.click(button('Gerar ficha'));
  await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(2));
  expect(sent(1).context.summary).toBe('TC-01: Senha errada não libera o acesso');
});

test('fichas sobrevivem ao recarregar e dados corrompidos são ignorados', async () => {
  fetchMock.mockResolvedValue(reply(cases));
  const user = userEvent.setup();
  const first = render(<App />);
  await user.click(button(/Login com senha errada/));
  await screen.findByText('Senha errada não libera o acesso');
  first.unmount();
  const second = render(<App />);
  expect(screen.getByText('Senha errada não libera o acesso')).toBeTruthy();
  second.unmount();
  localStorage.setItem('qaber:fichas:v1', '[{"id":1},null]');
  render(<App />);
  expect(screen.getByText('Comece por um exemplo')).toBeTruthy();
});

test('copiar gera checklist em markdown', async () => {
  fetchMock.mockResolvedValue(reply(cases));
  const user = userEvent.setup();
  render(<App />);
  await user.click(button(/Login com senha errada/));
  await user.click(await screen.findByRole('button', { name: 'Copiar TC-01' }));
  await screen.findByText('Copiado: TC-01');
  const copied = await navigator.clipboard.readText();
  expect(copied).toContain('### TC-01 · Senha errada não libera o acesso');
  expect(copied).toContain('- [ ] Digitar a senha errada');
});

test('markdown de validações escapa a barra vertical', () => {
  const result: Result = {
    ...needsInfo,
    status: 'answered',
    mode: 'validations',
    technique: 'Valor limite',
    items: [{ id: 'VL-01', value: 'a|b', kind: 'invalid', expected: 'Recusado' }],
  };
  expect(resultToMarkdown(result)).toContain('| VL-01 | a\\|b | Inválido | Recusado |');
  expect(summarize(result)).toBe('VL-01: a|b (Inválido)');
});

test('fichas criadas em outra aba aparecem nesta', async () => {
  render(<App />);
  const request = { mode: 'cases', level: 'pro', message: 'Login', answers: [], context: null, allow_assumptions: false };
  localStorage.setItem('qaber:fichas:v1', JSON.stringify([{ id: 'a', createdAt: new Date().toISOString(), request, result: cases }]));
  window.dispatchEvent(new StorageEvent('storage', { key: 'qaber:fichas:v1' }));
  expect(await screen.findByText('Senha errada não libera o acesso')).toBeTruthy();
});
