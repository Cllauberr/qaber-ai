import { useState } from 'react';
import type { Answer } from '../types';

interface Props {
  sheetId: string;
  questions: string[];
  busy: boolean;
  onAnswer: (answers: Answer[]) => void;
  onAssume: (answers: Answer[]) => void;
}

export function MissingInfo({ sheetId, questions, busy, onAnswer, onAssume }: Props) {
  const [values, setValues] = useState<string[]>(() => questions.map(() => ''));
  const answers = questions
    .map((question, i) => ({ question: question.slice(0, 500), answer: values[i].trim() }))
    .filter((a) => a.answer);

  return (
    <form
      className="missing"
      onSubmit={(e) => {
        e.preventDefault();
        if (answers.length) onAnswer(answers);
      }}
    >
      <h3>Falta informação para testar isso</h3>
      <p>Responda o que souber. Sem isso, os testes seriam chute.</p>
      {questions.map((question, i) => (
        <div className="field" key={question}>
          <label htmlFor={`${sheetId}-${i}`}>{question}</label>
          <input
            id={`${sheetId}-${i}`}
            type="text"
            maxLength={500}
            value={values[i]}
            onChange={(e) => setValues((all) => all.map((v, n) => (n === i ? e.target.value : v)))}
          />
        </div>
      ))}
      <div className="actions">
        <button type="submit" className="primary" disabled={busy || !answers.length}>
          Responder e gerar
        </button>
        <button type="button" disabled={busy} onClick={() => onAssume(answers)}>
          Assumir e seguir
        </button>
      </div>
    </form>
  );
}
