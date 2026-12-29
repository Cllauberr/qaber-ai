import type { AnalyzeRequest, Result, TestCase, Validation } from '../types';

const TYPE_TAG: Record<TestCase['type'], string> = { positive: '@positivo', negative: '@negativo', edge: '@borda' };
const PRIORITY_TAG: Record<TestCase['priority'], string> = {
  high: '@prioridade-alta',
  medium: '@prioridade-media',
  low: '@prioridade-baixa',
};
const KIND_NAME: Record<Validation['kind'], string> = { valid: 'válido', invalid: 'inválido', boundary: 'borda' };

const inline = (text: string) => text.replace(/\s+/g, ' ').trim();
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
// mantém espaços repetidos, que podem ser o próprio dado de teste
const cell = (text: string) => text.replace(/\s*[\r\n]+\s*/g, ' ').trim().replace(/\\/g, '\\\\').replace(/\|/g, '\\|');

function phrase(text: string, prefix: RegExp): string {
  const clean = inline(text).replace(prefix, '').replace(/(?<!\.)\.$|;+$/, '');
  // só baixa a inicial de palavras comuns, para não estragar nomes e siglas
  return clean.replace(/^(A|O|As|Os|Um|Uma|Há|Existe|Nenhum|Nenhuma|Usuário|Cliente|Conta|Gerente)(?=\s)/, (w) => w.toLowerCase());
}

function block(keyword: string, texts: string[], prefix: RegExp): string[] {
  return texts
    .map((text) => phrase(text, prefix))
    .filter(Boolean)
    .map((text, i) => `${i ? 'E' : keyword} ${text}`);
}

const parts = (text: string) => text.split(/;\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/);
const indent = (lines: string[], size: number) => lines.map((line) => (line ? ' '.repeat(size) + line : line));

function scenario(item: TestCase): string[] {
  return [
    `@${item.id} ${PRIORITY_TAG[item.priority]} ${TYPE_TAG[item.type]}`,
    `Cenário: ${capitalize(inline(item.title))}`,
    ...indent(
      [
        ...block('Dado que', parts(item.precondition), /^(dado\s+(que\s+)?|que\s+|e\s+)/i),
        ...block('Quando', item.steps, /^(quando|e)\s+/i),
        ...block('Então', parts(item.expected), /^(então|e)\s+/i),
      ],
      2,
    ),
  ];
}

function outline(items: Validation[]): string[] {
  const rows = [
    ['id', 'valor', 'classe', 'resultado'],
    ...items.map((i) => [i.id, cell(i.value), KIND_NAME[i.kind], cell(i.expected)]),
  ];
  const widths = rows[0].map((_, col) => Math.max(...rows.map((row) => row[col].length)));
  const table = rows.map((row) => `| ${row.map((text, col) => text.padEnd(widths[col])).join(' | ')} |`);
  return [
    'Esquema do Cenário: Validar o valor informado (<id>)',
    '  Quando o valor informado é "<valor>"',
    '  Então o resultado é "<resultado>"',
    '',
    '  Exemplos:',
    ...indent(table, 4),
  ];
}

function featureName(request: AnalyzeRequest): string {
  const line = (request.context?.message ?? request.message).trim().split('\n')[0].replace(/^(\d+[.)]|[-*#]+)\s+/, '');
  const text = line.match(/^(.{15,}?)[.!?]\s/)?.[1] ?? line;
  const name = capitalize(inline(text).replace(/[.:]+$/, ''));
  return name.length <= 100 ? name : `${name.slice(0, 100).replace(/\s+\S*$/, '')}...`;
}

export const caseToGherkin = (item: TestCase): string => scenario(item).join('\n');

export function resultToGherkin(result: Extract<Result, { mode: 'cases' | 'validations' }>, request: AnalyzeRequest): string {
  const scenarios = result.mode === 'cases' ? result.items.map(scenario) : [outline(result.items)];
  return [
    '# language: pt',
    `Funcionalidade: ${featureName(request)}`,
    ...(result.assumptions.length ? ['', ...result.assumptions.map((a) => `  # Suposição: ${inline(a)}`)] : []),
    ...scenarios.flatMap((lines) => ['', ...indent(lines, 2)]),
    '',
  ].join('\n');
}
