# **QAber.ai** aquele colega de QA que nunca se cansa de perguntar "tá, mas e se o usuário deixar o campo vazio?".
Você joga nele uma história, um campo ou uma dúvida, e ele devolve material de teste. Se a história vier pela metade, ele não finge que entendeu: pergunta o que falta antes de responder.

[![CI](https://github.com/Cllauberr/qaber-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/Cllauberr/qaber-ai/actions/workflows/ci.yml)

Ele trabalha em quatro modos:
- **Casos de teste:** o que testar na história, inclusive o que ninguém lembrou.
- **Validações:** tudo que pode dar errado naquele campo "simplesinho".
- **Automatizar ou não:** ajuda a decidir se vale o esforço ou se é melhor testar na mão.
- **Dúvida rápida:** para aquela pergunta que você ia mandar no grupo.

Casos de teste e validações já saem em BDD, em português, prontos para colar no ticket. Você fica com a melhor parte: achar o bug antes do cliente.

Feito com React, TypeScript e Vite no frontend, FastAPI no backend e a API do Groq.

## Como rodar

Existem dois jeitos. Escolha um:

- **Com Docker:** você instala só o Docker, e ele cuida do Python, do Node e das dependências. É o mais indicado para quem só quer usar.
- **Sem Docker:** você instala o Python e o Node no computador. É o mais indicado para quem vai mexer no código.

Os comandos abaixo são para Windows e devem ser digitados no PowerShell. Para abrir, clique no menu Iniciar, digite `PowerShell` e aperte Enter.

### Antes de começar (vale para os dois jeitos)

**1. Baixe o projeto**

Se você tem o [Git](https://git-scm.com/downloads) instalado:

```powershell
git clone https://github.com/Cllauberr/qaber-ai.git
cd qaber-ai
```

Se não tem, clique em **Code > Download ZIP** na página do projeto no GitHub e extraia o arquivo. Depois abra a pasta extraída (a que contém o `docker-compose.yml`), clique com o botão direito num espaço vazio e escolha **Abrir no Terminal**.

**2. Crie uma chave do Groq**

O Groq é o serviço de IA que gera as respostas. A chave funciona como uma senha que libera o uso.

1. Acesse https://console.groq.com/keys e crie uma conta.
2. Clique em **Create API Key** e dê um nome qualquer.
3. Copie a chave, que começa com `gsk_`. Ela aparece uma única vez.

**3. Coloque a chave no projeto**

Na pasta do projeto, crie o arquivo de configuração e abra no Bloco de Notas:

```powershell
Copy-Item backend\.env.example backend\.env
notepad backend\.env
```

Cole a chave logo depois do sinal de igual, sem espaços e sem aspas:

```
GROQ_API_KEY=gsk_sua_chave_aqui
```

Salve e feche. Não envie esse arquivo para ninguém nem para o GitHub. O projeto já está configurado para o Git ignorar o `.env`.

### Com Docker

O Docker roda o programa dentro de "contêineres", que são ambientes isolados com tudo o que ele precisa. Assim, nada além do Docker precisa ser instalado no seu computador.

**1. Instale o WSL**

O Docker usa o WSL, um recurso do Windows que permite rodar Linux. Abra o PowerShell **como administrador** (botão direito > Executar como administrador) e digite:

```powershell
wsl --install
```

Reinicie o computador quando terminar. Se aparecer que já está instalado, siga em frente.

**2. Instale o Docker Desktop**

1. Baixe em https://www.docker.com/products/docker-desktop. Na maioria dos computadores, a versão certa é a **AMD64**, mesmo que o processador seja Intel.
2. Execute o instalador e mantenha marcada a opção de usar **WSL 2**.
3. Reinicie o computador se ele pedir.
4. Abra o **Docker Desktop** e aceite os termos. Não é obrigatório criar conta.
5. Espere aparecer **Engine running** no canto inferior esquerdo.

**3. Confira se funcionou**

Abra um PowerShell novo:

```powershell
docker --version
docker compose version
```

Cada comando deve mostrar um número de versão.

**4. Inicie o projeto**

Com o Docker Desktop aberto, entre na pasta do projeto (a que tem o arquivo `docker-compose.yml`) e digite:

```powershell
docker compose up --build
```

A primeira vez demora alguns minutos, porque ele baixa tudo. Quando as mensagens pararem de passar, abra http://localhost:5173 no navegador. Deixe o PowerShell aberto enquanto usa.

**5. Pare o projeto**

Aperte `Ctrl + C` no PowerShell. Para também remover os contêineres:

```powershell
docker compose down
```

**No dia a dia**

| O que você quer | Comando |
| --- | --- |
| Iniciar | `docker compose up` |
| Iniciar sem prender o PowerShell | `docker compose up -d` |
| Iniciar depois de mudar o código | `docker compose up --build` |
| Aplicar uma mudança no `.env` | `docker compose up -d --force-recreate` |
| Ver as mensagens de erro da API | `docker compose logs backend` |
| Parar | `docker compose down` |

### Sem Docker

Instale antes:

- [Python](https://www.python.org/downloads/) 3.12 ou mais novo. Se o instalador mostrar a opção **Add python.exe to PATH**, marque.
- [Node.js](https://nodejs.org/) versão LTS, 22.22.2 ou mais nova.

Confira num PowerShell novo:

```powershell
python --version
node --version
```

O projeto tem duas partes, e cada uma roda no seu próprio PowerShell. Comece os dois na pasta do projeto.

**Primeiro PowerShell, a API:**

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m uvicorn app.main:app --reload
```

**Segundo PowerShell, a tela:**

```powershell
cd frontend
npm install
npm run dev
```

Abra http://localhost:5173 no navegador. Para parar, aperte `Ctrl + C` nos dois.

Nas próximas vezes, basta o último comando de cada parte, dentro da pasta certa.

## Problemas comuns

**`docker` não é reconhecido como comando**
O Docker Desktop não está instalado, ou o PowerShell já estava aberto durante a instalação. Feche e abra de novo.

**Cannot connect to the Docker daemon, ou erro com `dockerDesktopLinuxEngine`**
O Docker Desktop está fechado. Abra e espere aparecer **Engine running**.

**O Docker reclama de virtualização**
A virtualização está desligada na BIOS do computador. Procure por "ativar virtualização" junto com o modelo da sua placa-mãe ou notebook.

**`env file ... not found`**
Falta criar o `backend/.env`. Volte ao passo "Coloque a chave no projeto".

**A porta 5173 já está em uso**
O projeto já está aberto em outro lugar, como na versão sem Docker. Feche o outro e tente de novo.

**A tela diz que falta configurar a chave ou que ela foi recusada**
Confira se a chave está completa no `backend/.env`, sem espaços nem aspas. Depois reinicie a API: com Docker, use `docker compose up -d --force-recreate`; sem Docker, aperte `Ctrl + C` e inicie de novo.

**A tela diz que o limite foi atingido**
Espere um minuto. Se a mensagem falar do limite de hoje, veja a próxima seção.

**`npm` não pode ser carregado porque a execução de scripts foi desabilitada**
Use `npm.cmd` no lugar de `npm`, por exemplo `npm.cmd install`.

## Limites de uso

A API aceita 10 pedidos por minuto por IP e 200 por dia no total, para proteger a cota da sua chave. Para mudar, edite `REQUESTS_PER_MINUTE` e `REQUESTS_PER_DAY` no `backend/.env` e reinicie. Para usar outro domínio, inclua o endereço em `ALLOWED_HOSTS`.

Ainda não há login, então não publique na internet do jeito que está.

## Testes

Precisa da instalação sem Docker. Na pasta `backend`:

```powershell
.venv\Scripts\python -m pytest
```

Na pasta `frontend`:

```powershell
npm test
npm run lint
```

Esses testes não usam a IA. Já o comando abaixo, na pasta `backend`, testa as respostas da IA com histórias prontas e consome a cota da chave:

```powershell
.venv\Scripts\python -m evals.run
```
