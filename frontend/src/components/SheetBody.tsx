import { KIND_LABEL, LAYER_LABEL, PRIORITY_LABEL, TYPE_LABEL } from '../content';
import { caseToGherkin } from '../lib/gherkin';
import { automationToMarkdown } from '../lib/markdown';
import type { Result } from '../types';

interface Props {
  result: Result;
  onCopy: (text: string, what: string) => void;
}

export function SheetBody({ result, onCopy }: Props) {
  switch (result.mode) {
    case 'cases':
      return (
        <ol className="cards">
          {result.items.map((item) => (
            <li key={item.id} className="card">
              <div className="card-head">
                <span className="card-id">{item.id}</span>
                <span className={`tag priority-${item.priority}`}>{PRIORITY_LABEL[item.priority]}</span>
                <span className="tag">{TYPE_LABEL[item.type]}</span>
                <button type="button" className="small" aria-label={`Copiar ${item.id} em BDD`} onClick={() => onCopy(caseToGherkin(item), item.id)}>
                  Copiar BDD
                </button>
              </div>
              <h3>{item.title}</h3>
              {item.precondition && (
                <p>
                  <b>Antes:</b> {item.precondition}
                </p>
              )}
              <ol className="steps">
                {item.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
              <p className="expected">
                <b>Esperado:</b> {item.expected}
              </p>
            </li>
          ))}
        </ol>
      );

    case 'validations':
      return (
        <table className="values">
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Valor</th>
              <th scope="col">Classe</th>
              <th scope="col">Esperado</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((item) => (
              <tr key={item.id}>
                <td className="mono">{item.id}</td>
                <td className="mono value">{item.value}</td>
                <td>
                  <span className={`tag kind-${item.kind}`}>{KIND_LABEL[item.kind]}</span>
                </td>
                <td>{item.expected}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );

    case 'automation':
      return (
        <ol className="cards">
          {result.items.map((item) => (
            <li key={item.id} className="card">
              <div className="card-head">
                <span className="card-id">{item.id}</span>
                <span className={`tag layer-${item.layer}`}>{LAYER_LABEL[item.layer]}</span>
                <button type="button" className="small" aria-label={`Copiar ${item.id}`} onClick={() => onCopy(automationToMarkdown(item), item.id)}>
                  Copiar
                </button>
              </div>
              <h3>{item.title}</h3>
              <p>
                <b>{item.layer === 'manual' ? 'Observar:' : 'Verificar:'}</b> {item.check}
              </p>
              <p>
                <b>Por quê:</b> {item.reason}
              </p>
            </li>
          ))}
        </ol>
      );

    case 'question':
      return (
        result.concept && (
          <div className="concept">
            <h3>{result.concept.term}</h3>
            <p className="definition">{result.concept.definition}</p>
            <dl>
              <dt>Exemplo</dt>
              <dd>{result.concept.example}</dd>
              <dt>Erro comum</dt>
              <dd>{result.concept.common_mistake}</dd>
            </dl>
          </div>
        )
      );
  }
}
