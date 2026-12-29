import type { Automation, Level, Mode, TestCase, Validation } from './types';

export const MAX_MESSAGE = 4000;
export const MAX_ANSWERS = 12;

export const MODES: Record<Mode, { name: string; hint: string; label: string; placeholder: string }> = {
  cases: {
    name: 'Casos de teste',
    hint: 'História vira casos prontos para executar',
    label: 'História ou regra',
    placeholder:
      'Como cliente, quero entrar com e-mail e senha.\nCom senha errada, vejo "E-mail ou senha inválidos".',
  },
  validations: {
    name: 'Validações',
    hint: 'Campo vira valores para digitar',
    label: 'Campo e suas regras',
    placeholder: 'Campo idade, obrigatório, só números inteiros, de 18 a 65.',
  },
  automation: {
    name: 'Automatizar ou não',
    hint: 'O que automatizar e em qual camada',
    label: 'Funcionalidades ou fluxo',
    placeholder: 'Carrinho: adicionar item, calcular frete por CEP, aplicar cupom, pagar com cartão.',
  },
  question: {
    name: 'Dúvida rápida',
    hint: 'Um conceito, um exemplo, um erro comum',
    label: 'Sua dúvida',
    placeholder: 'Qual a diferença entre severidade e prioridade?',
  },
};

export const MODE_ORDER: Mode[] = ['cases', 'validations', 'automation', 'question'];

export const LEVELS: Record<Level, { name: string; hint: string }> = {
  beginner: { name: 'Iniciante', hint: 'Explica a técnica usada em cada ficha.' },
  pro: { name: 'Pleno', hint: 'Só o resultado, sem explicação.' },
};

export const EXAMPLES: { title: string; mode: Mode; message: string }[] = [
  {
    title: 'Login com senha errada',
    mode: 'cases',
    message:
      'Como cliente cadastrado, quero entrar com e-mail e senha para ver meus pedidos.\nCom os dados corretos, vou para a página inicial.\nCom senha errada, vejo "E-mail ou senha inválidos".\nDepois de 5 erros seguidos, a conta fica bloqueada por 15 minutos.',
  },
  {
    title: 'Campo de e-mail',
    mode: 'validations',
    message: 'Campo e-mail do cadastro: obrigatório, formato nome@dominio, até 100 caracteres, não pode repetir um e-mail já cadastrado.',
  },
  {
    title: 'O que automatizar num carrinho',
    mode: 'automation',
    message: 'Carrinho de loja virtual: adicionar item, alterar quantidade, calcular frete por CEP, aplicar cupom, pagar com cartão e ver o resumo no celular.',
  },
];

export const TYPE_LABEL: Record<TestCase['type'], string> = {
  positive: 'Positivo',
  negative: 'Negativo',
  edge: 'Borda',
};

export const PRIORITY_LABEL: Record<TestCase['priority'], string> = {
  high: 'Prioridade alta',
  medium: 'Prioridade média',
  low: 'Prioridade baixa',
};

export const KIND_LABEL: Record<Validation['kind'], string> = {
  valid: 'Válido',
  invalid: 'Inválido',
  boundary: 'Borda',
};

export const LAYER_LABEL: Record<Automation['layer'], string> = {
  unit: 'Unidade',
  api: 'API',
  ui: 'Interface',
  manual: 'Manual',
};
