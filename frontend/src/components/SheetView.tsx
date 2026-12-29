import { LEVELS, MODES } from '../content';
import { resultToGherkin } from '../lib/gherkin';
import { resultToMarkdown } from '../lib/markdown';
import type { Answer, Sheet } from '../types';
import { MissingInfo } from './MissingInfo';
import { SheetBody } from './SheetBody';

interface Props {
  sheet: Sheet;
  busy: boolean;
  onCopy: (text: string, what: string) => void;
  onAnswer: (answers: Answer[]) => void;
  onAssume: (answers: Answer[]) => void;
  onRepeat: () => void;
  onContinue: () => void;
  onRemove: () => void;
}

const time = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export function SheetView({ sheet, busy, onCopy, onAnswer, onAssume, onRepeat, onContinue, onRemove }: Props) {
  const { request, result } = sheet;
  const bdd = result.mode === 'cases' || result.mode === 'validations';
  const copyAll = () => onCopy(bdd ? resultToGherkin(result, request) : resultToMarkdown(result), 'ficha inteira');
  const technique = 'technique' in result ? result.technique : '';

  return (
    <article className="sheet" aria-labelledby={`${sheet.id}-title`}>
      <header className="sheet-head">
        <h2 id={`${sheet.id}-title`}>{MODES[result.mode].name}</h2>
        <p>
          {LEVELS[request.level].name} · <time dateTime={sheet.createdAt}>{time.format(new Date(sheet.createdAt))}</time>
        </p>
      </header>

      <div className="sheet-body">
        <details className="request">
          <summary>{request.message}</summary>
          <p>{request.message}</p>
          {request.answers.map((a) => (
            <p key={a.question}>
              <b>{a.question}</b> {a.answer}
            </p>
          ))}
        </details>

        {result.status === 'needs_info' && (
          <MissingInfo sheetId={sheet.id} questions={result.missing_questions} busy={busy} onAnswer={onAnswer} onAssume={onAssume} />
        )}

        {result.status === 'off_topic' && (
          <div className="missing">
            <h3>Isso não é um pedido de teste</h3>
            <p>{result.missing_questions[0] ?? 'Descreva uma funcionalidade, um campo ou uma dúvida sobre testes.'}</p>
          </div>
        )}

        {result.status === 'answered' && (
          <>
            {result.assumptions.length > 0 && (
              <section className="assumptions">
                <h3>Confira o que foi suposto</h3>
                <ul>
                  {result.assumptions.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </section>
            )}
            <SheetBody result={result} onCopy={onCopy} />
          </>
        )}

        {result.beginner_note && (
          <aside className="note">
            <h3>{technique && result.status === 'answered' ? `Técnica: ${technique}` : 'Por que assim'}</h3>
            <p>{result.beginner_note}</p>
          </aside>
        )}

        <footer className="actions">
          {result.status === 'answered' && (
            <>
              <button type="button" onClick={copyAll}>
                {bdd ? 'Copiar tudo em BDD' : 'Copiar tudo'}
              </button>
              <button type="button" onClick={onContinue}>
                Continuar daqui
              </button>
              <button type="button" disabled={busy} onClick={onRepeat}>
                Gerar de novo
              </button>
            </>
          )}
          <button type="button" className="link" onClick={onRemove}>
            Excluir ficha
          </button>
        </footer>
      </div>
    </article>
  );
}
