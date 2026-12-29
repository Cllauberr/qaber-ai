import { KIND_LABEL, LAYER_LABEL, PRIORITY_LABEL, TYPE_LABEL } from '../content';
import type { Automation, Result, TestCase, Validation } from '../types';

const inline = (text: string) => text.replace(/\s*\n\s*/g, ' ').trim();
const cell = (text: string) => inline(text).replace(/\|/g, '\\|');

export function caseToMarkdown(item: TestCase): string {
  return [
    `### ${item.id} · ${inline(item.title)}`,
    `${TYPE_LABEL[item.type]} · ${PRIORITY_LABEL[item.priority]}`,
    '',
    ...(item.precondition ? [`**Pré-condição:** ${inline(item.precondition)}`, ''] : []),
    ...item.steps.map((step) => `- [ ] ${inline(step)}`),
    '',
    `**Resultado esperado:** ${inline(item.expected)}`,
  ].join('\n');
}

export function validationsToMarkdown(items: Validation[]): string {
  return [
    '| ID | Valor | Classe | Resultado esperado |',
    '| --- | --- | --- | --- |',
    ...items.map((i) => `| ${i.id} | ${cell(i.value)} | ${KIND_LABEL[i.kind]} | ${cell(i.expected)} |`),
  ].join('\n');
}

export function automationToMarkdown(item: Automation): string {
  return `- [ ] **${item.id} · ${inline(item.title)}** (${LAYER_LABEL[item.layer]}): ${inline(item.check)} Por quê: ${inline(item.reason)}`;
}

export function resultToMarkdown(result: Result): string {
  const parts: string[] = [];
  if (result.assumptions.length) {
    parts.push(['**Suposições**', ...result.assumptions.map((a) => `- ${inline(a)}`)].join('\n'));
  }
  switch (result.mode) {
    case 'cases':
      parts.push(...result.items.map(caseToMarkdown));
      break;
    case 'validations':
      parts.push(validationsToMarkdown(result.items));
      break;
    case 'automation':
      parts.push(result.items.map(automationToMarkdown).join('\n'));
      break;
    case 'question':
      if (result.concept) {
        const { term, definition, example, common_mistake } = result.concept;
        parts.push(`### ${term}`, definition, `**Exemplo:** ${example}`, `**Erro comum:** ${common_mistake}`);
      }
  }
  return parts.join('\n\n');
}

export function summarize(result: Result): string {
  const lines =
    result.mode === 'question'
      ? [result.concept?.term ?? '']
      : result.mode === 'validations'
        ? result.items.map((i) => `${i.id}: ${i.value} (${KIND_LABEL[i.kind]})`)
        : result.items.map((i) => `${i.id}: ${i.title}`);
  return lines.join('\n').slice(0, 2000);
}
