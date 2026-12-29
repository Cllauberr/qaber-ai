import type { Ref } from 'react';
import { LEVELS, MAX_MESSAGE, MODE_ORDER, MODES } from '../content';
import type { Level, Mode, Sheet } from '../types';

interface Props {
  mode: Mode;
  level: Level;
  text: string;
  continuing: Sheet | null;
  busy: boolean;
  inputRef: Ref<HTMLTextAreaElement>;
  onMode: (mode: Mode) => void;
  onLevel: (level: Level) => void;
  onText: (text: string) => void;
  onStopContinuing: () => void;
  onSubmit: () => void;
}

export function Composer(props: Props) {
  const { mode, level, text, continuing, busy, inputRef } = props;
  const info = MODES[mode];
  const nearLimit = text.length > MAX_MESSAGE * 0.8;

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit();
      }}
    >
      <fieldset className="modes">
        <legend>O que você precisa?</legend>
        {MODE_ORDER.map((m) => (
          <label key={m} className={`mode mode-${m}`}>
            <input type="radio" name="mode" value={m} checked={m === mode} onChange={() => props.onMode(m)} />
            <span className="mode-name">{MODES[m].name}</span>
            <span className="mode-hint">{MODES[m].hint}</span>
          </label>
        ))}
      </fieldset>

      {continuing && (
        <div className="continuing">
          <p>
            Continuando: <q>{continuing.request.message}</q>
          </p>
          <button type="button" className="link" onClick={props.onStopContinuing}>
            Começar do zero
          </button>
        </div>
      )}

      <div className="field">
        <label htmlFor="message">{info.label}</label>
        <textarea
          id="message"
          ref={inputRef}
          rows={5}
          value={text}
          maxLength={MAX_MESSAGE}
          placeholder={continuing ? 'Detalhe o TC-03 e acrescente um caso de borda.' : info.placeholder}
          aria-describedby="message-help"
          onChange={(e) => props.onText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              props.onSubmit();
            }
          }}
        />
        <p id="message-help" className="help">
          O texto é enviado a uma IA externa (Groq). Não cole dados reais de clientes.
          {nearLimit && <span> {text.length} de {MAX_MESSAGE} caracteres.</span>}
        </p>
      </div>

      <div className="submit-row">
        <fieldset className="levels">
          <legend>Nível</legend>
          <div>
            {(Object.keys(LEVELS) as Level[]).map((l) => (
              <label key={l}>
                <input type="radio" name="level" value={l} checked={l === level} onChange={() => props.onLevel(l)} />
                <span>{LEVELS[l].name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <button className="primary" type="submit" disabled={busy || !text.trim()}>
          Gerar ficha
        </button>
        <p className="help">{LEVELS[level].hint}</p>
      </div>
    </form>
  );
}
