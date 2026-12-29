import { useEffect, useRef, useState } from 'react';
import { Composer } from './components/Composer';
import { Header } from './components/Header';
import { SheetView } from './components/SheetView';
import { EXAMPLES, MAX_ANSWERS, MODES } from './content';
import { useBench } from './hooks/useBench';
import { copyText } from './lib/clipboard';
import { summarize } from './lib/markdown';
import type { AnalyzeRequest, Answer, Level, Mode, Sheet } from './types';

const withAnswers = (request: AnalyzeRequest, answers: Answer[]): AnalyzeRequest => ({
  ...request,
  answers: [...request.answers, ...answers].slice(-MAX_ANSWERS),
});

export function App() {
  const { sheets, pending, failed, run, cancel, remove, clear } = useBench();
  const [mode, setMode] = useState<Mode>('cases');
  const [level, setLevel] = useState<Level>('beginner');
  const [text, setText] = useState('');
  const [continuing, setContinuing] = useState<Sheet | null>(null);
  const [toast, setToast] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const busy = pending !== null;

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(''), 2000);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!pending) return;
    const top = resultsRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.6) resultsRef.current?.scrollIntoView();
  }, [pending]);

  async function submit(message = text.trim(), chosen = mode) {
    if (!message || busy) return;
    const context = continuing && { message: continuing.request.message, summary: summarize(continuing.result) };
    const ok = await run({ mode: chosen, level, message, answers: [], context, allow_assumptions: false });
    if (ok) {
      setText((now) => (now.trim() === message ? '' : now));
      setContinuing(null);
    }
  }

  async function copy(value: string, what: string) {
    setToast((await copyText(value)) ? `Copiado: ${what}` : 'Não foi possível copiar');
  }

  function continueFrom(sheet: Sheet) {
    setMode(sheet.request.mode);
    setContinuing(sheet);
    inputRef.current?.focus();
  }

  return (
    <>
      <div className="grain" aria-hidden="true" />
      <Header />

      <main className="wrap bench">
        <Composer
          mode={mode}
          level={level}
          text={text}
          continuing={continuing}
          busy={busy}
          inputRef={inputRef}
          onMode={setMode}
          onLevel={setLevel}
          onText={setText}
          onStopContinuing={() => setContinuing(null)}
          onSubmit={() => submit()}
        />

        <section className="results" ref={resultsRef} aria-label="Fichas" aria-busy={busy}>
          <div role="status">
            {pending && (
              <div className="sheet waiting">
                <div className="sheet-head">
                  <h2>{MODES[pending.request.mode].name}</h2>
                </div>
                <div className="sheet-body">
                  <p>Lendo o pedido e montando a ficha. Leva alguns segundos.</p>
                  <div className="progress" aria-hidden="true" />
                  <button type="button" onClick={cancel}>
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>

          {failed && (
            <div className="failed" role="alert">
              <h2>A ficha não saiu</h2>
              <p>{failed.message}</p>
              <button type="button" onClick={() => run(failed.request, failed.replaces)}>
                Tentar de novo
              </button>
            </div>
          )}

          {sheets.map((sheet) => (
            <SheetView
              key={sheet.id}
              sheet={sheet}
              busy={busy}
              onCopy={copy}
              onAnswer={(answers) => run(withAnswers(sheet.request, answers), sheet.id)}
              onAssume={(answers) => run({ ...withAnswers(sheet.request, answers), allow_assumptions: true }, sheet.id)}
              onRepeat={() => run(sheet.request)}
              onContinue={() => continueFrom(sheet)}
              onRemove={() => {
                remove(sheet.id);
                if (continuing?.id === sheet.id) setContinuing(null);
              }}
            />
          ))}

          {sheets.length === 0 && !busy && (
            <div className="empty">
              <h2>Comece por um exemplo</h2>
              <p>Ou escreva o seu pedido no formulário.</p>
              <ul>
                {EXAMPLES.map((example) => (
                  <li key={example.title}>
                    <button
                      type="button"
                      className={`example mode-${example.mode}`}
                      onClick={() => {
                        setMode(example.mode);
                        setText(example.message);
                        submit(example.message, example.mode);
                      }}
                    >
                      <span>{MODES[example.mode].name}</span>
                      <strong>{example.title}</strong>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {sheets.length > 1 && (
            <button
              type="button"
              className="link"
              onClick={() => {
                if (window.confirm(`Excluir as ${sheets.length} fichas? Não dá para desfazer.`)) {
                  clear();
                  setContinuing(null);
                }
              }}
            >
              Excluir todas as fichas
            </button>
          )}
        </section>
      </main>

      <footer className="wrap site-footer">
        <p>Testar é perguntar antes.</p>
        <p>As fichas ficam salvas só neste navegador. Revise tudo antes de usar.</p>
      </footer>

      <div className={toast ? 'toast show' : 'toast'} role="status">
        {toast}
      </div>
    </>
  );
}
