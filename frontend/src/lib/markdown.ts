import { KIND_LABEL, LAYER_LABEL } from '../content';
import type { Automation, Result } from '../types';

const inline = (text: string) => text.replace(/\s*\n\s*/g, ' ').trim();

export function automationToMarkdown(item: Automation): string {
  return `- [ ] **${item.id} · ${inline(item.title)}** (${LAYER_LABEL[item.layer]}): ${inline(item.check)} Por quê: ${inline(item.reason)}`;
}

export function resultToMarkdown(result: Extract<Result, { mode: 'automation' | 'question' }>): string {
  const parts: string[] = [];
  if (result.assumptions.length) {
    parts.push(['**Suposições**', ...result.assumptions.map((a) => `- ${inline(a)}`)].join('\n'));
  }
  if (result.mode === 'automation') {
    parts.push(result.items.map(automationToMarkdown).join('\n'));
  } else if (result.concept) {
    const { term, definition, example, common_mistake } = result.concept;
    parts.push(`### ${term}`, definition, `**Exemplo:** ${example}`, `**Erro comum:** ${common_mistake}`);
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
