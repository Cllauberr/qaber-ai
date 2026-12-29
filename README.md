# QAber.ai

Ferramenta para QA que transforma uma história, um campo ou uma dúvida em material de teste. Quando falta informação, ela pergunta antes de responder.

Tem quatro modos: casos de teste, validações, automatizar ou não e dúvida rápida.

Feito com React, TypeScript e Vite no frontend, FastAPI no backend e a API do Groq.

## Como rodar

Requisitos: Python 3.12+ e Node 22.22.2+.

Backend:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
Copy-Item .env.example .env
.venv\Scripts\python -m uvicorn app.main:app --reload
```

Antes de subir, coloque sua chave do Groq (https://console.groq.com/keys) em `GROQ_API_KEY` no `backend/.env`.

Frontend, em outro terminal:

```powershell
cd frontend
npm install
npm run dev
```

A aplicação abre em http://localhost:5173.

Com Docker, já com o `backend/.env` criado: `docker compose up --build`.

## Testes

No `backend`:

```powershell
.venv\Scripts\python -m pytest
```

No `frontend`:

```powershell
npm test
npm run lint
```

`.venv\Scripts\python -m evals.run`, no `backend`, testa as respostas da IA com histórias prontas e consome a cota da chave.

## Observação

O backend aceita 10 pedidos por minuto por IP e 200 por dia no total. Os limites mudam em `REQUESTS_PER_MINUTE` e `REQUESTS_PER_DAY`, no `backend/.env`. Para usar outro domínio, inclua o endereço em `ALLOWED_HOSTS`.

Ainda não há login, então não publique na internet do jeito que está.
