# Full Party: guia de reconstrução

## Run locally (current state)

What works today: a two-step signup at `/cadastro` (short form, then six tap-only profile questions) stored in Postgres through `POST /api/signup`. Login is not built yet.

Needs Go 1.27.4+, Node 22+ and the Neon `dev` and `test` branches. No Docker. On Windows, use the PowerShell scripts in `scripts/`; elsewhere, `make`.

```powershell
Copy-Item api\.env.example api\.env   # fill in the Neon URLs; never commit it
Copy-Item web\.env.example web\.env
cd web; npm ci; cd ..
.\scripts\migrate.ps1                 # applies api/migrations to the dev branch
.\scripts\dev.ps1                     # API on :8080, web on http://127.0.0.1:5173
.\scripts\test.ps1                    # Go tests (database tests use the test branch) + Vitest
.\scripts\lint.ps1                    # gofmt, go vet, staticcheck, ESLint, Prettier, tsc
.\scripts\gen.ps1                     # regenerate code from openapi.yaml and db/queries
```

Database tests read `TEST_DATABASE_URL` from `api/.env`. Without it, they are skipped locally and fail in CI. Migrate the `test` branch with `.\scripts\migrate.ps1 -Target test`.

The rest of this file is the original rebuild spec, in Portuguese.

Atualizado em 08/12/2026. Este arquivo resume tudo o que foi decidido e construído antes da perda do computador, e o que falta fazer. Ele serve para você e para o agente (Claude Code ou Cursor). O código ainda não existe neste repositório: só este README.

Os anexos no fim trazem o guia do agente (CLAUDE.md) e o esquema completo do banco, já testado. **Faça commit e push deste arquivo hoje**, para ele não depender de nenhuma máquina.

---

## 0. Antes de reconstruir: talvez o código não esteja perdido

O repositório antigo ficava em `C:\Users\HOME\OneDrive\Desktop\Full-Party`, ou seja, **dentro do OneDrive**. Se a sincronização estava ligada, a pasta inteira (inclusive `.git` com os 7 commits da branch `setup/scaffold`) pode estar na nuvem.

1. Abra o OneDrive no navegador, entre com a mesma conta Microsoft daquele PC e procure em **Área de Trabalho (Desktop) → Full-Party**.
2. Se não achar, olhe a **Lixeira** do OneDrive e o menu **Restaurar seu OneDrive**.
3. Se só a placa-mãe ou a fonte morreram, o SSD provavelmente está bom. Ligado a outro computador por um adaptador USB, ele devolve a pasta e também o histórico local do Claude Code (`C:\Users\HOME\.claude`).

Se recuperar, copie a pasta para `C:\Users\rafae\Desktop\projects\Full-Party`, rode `git status`, faça push da branch `setup/scaffold` e pule para a seção 6 (Etapa 2). O resto deste arquivo continua valendo como especificação.

O que **não** se perdeu, porque está na nuvem: o projeto do Neon (banco Postgres 18 em São Paulo), o repositório `RafaelRaios/Full-Party` no GitHub (só com o commit inicial) e as conversas do projeto "Startup" no claude.ai.

---

## 1. Nome

- **Decisão (08/12):** usar **Roll Party** se o nome estiver livre; senão, **Full Party**.
- **Checagem de 08/12 (só busca na web):** não apareceu app com o nome exato "Roll Party". Mas o prefixo "Roll" está cheio no mesmo nicho: Roll.gg (mesa virtual de jogos de tabuleiro), um app "Roll." de planejar saídas com amigos, o jogo Roll Player, a marca registrada ROLL20 e um grupo "Roll Call Referrals" no Meetup em Los Angeles.
- **Falta checar:** marca no INPI (Brasil) e no USPTO (EUA), domínio `.com` e `.com.br`, perfis no Instagram e no TikTok.
- **Risco a testar com o público:** em inglês, "rolling" é gíria para estar sob efeito de ecstasy, então "Roll Party" pode soar como festa de rave. "Full Party" tem o risco oposto, mais leve: soar como balada. Pergunte a 5 pessoas do público o que cada nome sugere.
- **No código:** o nome de exibição fica num lugar só (chave `brand.name` do i18n no front e `APP_NAME` na API). O repositório continua `Full-Party`. Trocar o nome depois deve custar uma linha.

---

## 2. O produto (resumo)

Web app (sem app nativo) que combate a solidão juntando pessoas de 20 a 35 anos, por afinidade, em encontros presenciais semanais em pequenos grupos. Começa com jogos de tabuleiro; depois, outras atividades, inclusive físicas.

- A startup forma os grupos, reserva a mesa num local público e avisa local e horário. Não há anfitrião no encontro.
- Uma cidade, uma vertical e um horário fixo por semana.
- Cobrança: avulso, pacote de créditos ou assinatura (créditos valem em qualquer atividade, estilo ClassPass). Só a turma zero é grátis.
- Validação em São Paulo (BRL, pt-BR); Santa Monica (USD, en-US) depois.
- Métrica principal: taxa de rebooking (quem foi reserva outro encontro em até 30 dias).
- Preços já decididos para SP: R$ 14,90 por noite na validação; R$ 24 por noite com o app. Pacote e assinatura ainda a definir.

---

## 3. O que já tinha sido feito (antes da perda)

### Pronto e que sobreviveu
| Item | Onde está | Situação |
|---|---|---|
| Esquema do banco (26 tabelas, 3 visões) | Anexo B deste arquivo | Desenhado e testado em Postgres 16 em 13/11; o CI vai confirmar no 18 |
| Guia do agente (CLAUDE.md) | Anexo A deste arquivo | Reconstruído com as correções de 14/11 |
| Projeto Neon "Full Party" | Console do Neon | Postgres 18, AWS São Paulo (`sa-east-1`), Better Auth desligado. Esquema ainda **não** aplicado |
| Repositório GitHub | `RafaelRaios/Full-Party` | Só o commit inicial em `main` |

### Feito e perdido (7 commits na branch `setup/scaffold`, nunca enviados)
- **Web:** Vite + React + TS, i18n pt-BR/en-US, página inicial mobile mostrando o status da API (`/healthz`), 4 testes.
- **API:** Go com `net/http`, `GET /healthz` checando o banco, logs JSON com `slog`, desligamento gracioso. Testada contra o Neon.
- **Contrato:** `api/openapi.yaml` gerando servidor Go (`oapi-codegen`, modo strict) e tipos TS (`openapi-typescript` + `openapi-fetch`).
- **CI:** `api.yml` e `web.yml` com filtros de caminho (escritos, nunca rodaram).
- **Deploy:** `deploy-api.yml` (Cloud Run) e `deploy-web.yml` (Cloudflare Pages), só manuais. Nunca rodaram. (Em 10/12/2026 a API da demo passou para o Render, o Cloud Run ficou em `deploy-api-cloud-run.yml` e o front passou do Pages para um Cloudflare Worker.)
- **Dockerfile** multi-stage, `distroless/static`, usuário não-root.
- **Docs:** README em inglês para portfólio (com diagrama Mermaid) e CLAUDE.md em português.
- Detalhe técnico que vale repetir: o TypeScript teve de ficar em `~5.9`, porque `openapi-typescript` e `typescript-eslint` ainda não aceitavam TS 6/7 (nov/2026). Conferir de novo.

### Correções decididas em 14/11 que a versão perdida ainda **não** tinha
1. **Sem Docker na sua máquina.** Desenvolvimento no branch `dev` do Neon; testes no branch `test`; no CI, serviço `postgres:18`. O `Dockerfile` só é construído no CI e no deploy.
2. **Front e API no mesmo endereço.** Uma Pages Function (`web/functions/api/[[path]].ts`) repassa `/api/*` para o Cloud Run (hoje é o Worker em `web/worker/`, repassando para o Render). Sem subdomínio `api.`, sem segundo Worker, sem CORS em produção.
3. **Domínio próprio:** necessário por causa do e-mail de login (o Resend exige domínio verificado). Compra só depois de fechar o nome.
4. **Nomes de variável únicos:** `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `TEST_DATABASE_URL`, só em `api/.env`. Nada de `.env.local`.
5. **E-mail:** Resend.

---

## 4. Arquitetura e custo (tudo grátis em baixo volume)

| Parte | Serviço | Plano grátis (verificado em nov/2026) | Observação |
|---|---|---|---|
| Front | Cloudflare Workers (static assets) | Assets grátis e ilimitados; uso comercial permitido | A Vercel grátis proíbe uso comercial |
| Proxy `/api` | O mesmo Worker | 100 mil requisições/dia | Só `/api/*` executa código; o resto não conta |
| API (demo) | Render, plano free (`virginia`) | 750 h/mês; dorme após 15 min | Sem cartão; primeira visita leva ~1 min |
| API (depois) | Google Cloud Run (`southamerica-east1`) | 2 milhões de requisições/mês; escala a zero | Exige cartão na conta de cobrança; criar alerta de orçamento de US$ 1. Ver `docs/migration-cloud-run.md` |
| Banco | Neon (`sa-east-1`) | 1 GB por projeto, 100 CU-horas/mês, 10 branches | Escala a zero; sem cartão |
| Segredos (depois) | Google Secret Manager | 6 versões ativas e 10 mil acessos/mês | Destruir versões antigas ao trocar |
| E-mail | Resend | 3.000/mês, 100/dia, 1 domínio | Exige domínio verificado (SPF/DKIM) |
| CI | GitHub Actions | Cota grátis do GitHub | Testes com `postgres:18` |
| Domínio | Cloudflare Registrar | Não é grátis | Cerca de US$ 10/ano para `.com` (confirmar na compra). Único custo previsto |

Fluxo: celular → Cloudflare Worker (SPA nos static assets) → `/api/*` pelo proxy do Worker → Render (Go; Cloud Run depois) → Neon pooled. Migrações vão pela URL direta do Neon.

```mermaid
flowchart LR
  phone[Phone SPA] --> pages[Cloudflare Worker assets]
  pages -->|"/api/*"| fn[Worker proxy]
  fn --> run[Render Go API]
  run --> neon[(Neon pooled)]
  migrate[goose] --> neonDirect[(Neon direct)]
```

---

## 5. Como recomeçar (passo a passo)

**Responsável por tudo nesta seção: Rafael.**

1. **Hoje: segurança.** No console do Neon, em Roles, faça "Reset password" do papel do banco. A senha antiga estava no PC que morreu.
2. **Hoje: branches do Neon.** Confira se existem `dev` e `test`; crie se não existirem. O branch principal é produção e fica vazio por enquanto.
3. **Hoje: ferramentas no Windows.** Git for Windows, Go (última estável), Node.js LTS e o Claude Code (`irm https://claude.ai/install.ps1 | iex` no PowerShell). Se o `claude` não for reconhecido, adicione `%USERPROFILE%\.local\bin` ao PATH do usuário e reabra **todas** as janelas do VS Code. O Cursor também serve: ele lê o `AGENTS.md`.
4. **Hoje: commit deste README.** `git add README.md`, `git commit -m "docs: add rebuild guide"`, `git push`.
5. **Abrir o agente** na pasta `C:\Users\rafae\Desktop\projects\Full-Party` (fora do OneDrive) e colar o prompt da seção 8.
6. **Criar `api/.env`** quando o agente pedir, com as URLs dos branches `dev` (pooled e direta) e `test`. Nunca cole essas URLs em chat nem em commit.

---

## 6. O que falta fazer

### Etapa 1: refazer a fundação
Tudo da seção 3 ("feito e perdido"), já com as 5 correções. Critério de pronto: API e web rodando localmente contra o branch `dev`, testes passando, CI verde no primeiro push, PR aberto.

### Etapa 2: primeira fatia de produto (cadastro e reserva no celular)
É a tela para mostrar ao sócio.
1. Cadastro com 4 campos: nome, e-mail ou celular (E.164), cidade e disponibilidade (grade dias × faixas). Aceite dos termos em `consents` (com versão); origem em `acquisitions` (lendo `utm_*`).
2. Login por link mágico: token de uso único, curto, guardado com hash; sessão em cookie `HttpOnly`, `Secure`, `SameSite=Lax`, host-only.
3. Lista de encontros abertos da cidade: data no fuso da cidade, preço na moeda, vagas restantes.
4. Reserva da turma zero (`paid_with = 'free'`): respeita capacidade (lotou, vira `waitlisted`) e impede reserva duplicada, com transação e bloqueio. Teste de concorrência obrigatório.
5. "Minha reserva", com cancelamento até `booking_closes_at`.
6. Painel mínimo de admin: criar evento, ver inscritos, exportar CSV.
7. Encontros pagos mostram o botão com "pagamento em breve".

### Etapa 3: só planejar (documento `docs/next-steps.md`)
- Pagamentos: Stripe e Mercado Pago (Pix), webhook idempotente (`provider_webhook_events`), reservas `pending_payment` que expiram, créditos em `credit_ledger`.
- Formação das mesas: v0 manual no admin (`matching_runs`, `event_groups`, `group_members`); v1 por afinidade (disponibilidade, interesses, `peer_feedback`, `user_blocks`).
- Lembretes: e-mail primeiro; SMS só no dia; nunca duplicado (`messages_once_uq`).
- Tela de admin com a taxa de rebooking (`v_rebooking`).

### Demo grátis (agora, dez/2026)
Objetivo: app no ar sem custo, para portfólio e para mostrar ao sócio. Nada de domínio, Resend ou cartão.

| # | Item | Onde fica |
|---|---|---|
| 1 | Environment `production` no GitHub | GitHub |
| 2 | URL direta do Neon `main` → secret `DATABASE_URL_UNPOOLED` | GitHub |
| 3 | Conta grátis no Render; New → Blueprint apontando para este repositório (`render.yaml`); no painel, `DATABASE_URL` (pooled do `main`) e `WEB_ORIGIN` | Render |
| 4 | Deploy hook do serviço (Settings → Deploy Hook) → secret `RENDER_DEPLOY_HOOK_URL` | GitHub |
| 5 | Worker `full-party` na Cloudflare (feito: `https://full-party.rrcv2.workers.dev`). Workers Builds ligado ao GitHub: root `web`, build `npm run build`, deploy `npx wrangler deploy`, branch `main`. No Worker, variável `API_ORIGIN` = URL `onrender.com`. Variável `WEB_ORIGIN` no GitHub e no Render = `https://full-party.rrcv2.workers.dev` | Cloudflare / GitHub |
| 6 | Rodar o workflow **deploy-api**. O front publica sozinho pelo Workers Builds (ou rode **deploy-web**, que precisa dos secrets `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN`) | GitHub Actions |

### Contas e segredos para o lançamento (quando sair do papel; ver `docs/migration-cloud-run.md`)
| # | Item | Onde fica | Responsável |
|---|---|---|---|
| 1 | Conta Google só do projeto (não usar a da UFPE), com o sócio como 2º admin; verificação em duas etapas em tudo | Google | Rafael |
| 2 | Gerenciador de senhas compartilhado entre os dois sócios | Bitwarden ou similar | Rafael |
| 3 | `gh auth login`; environment `production` no GitHub | GitHub | Rafael |
| 4 | URL pooled da produção → Secret Manager `database-url`; URL direta → secret `DATABASE_URL_UNPOOLED` no GitHub | Neon → Google / GitHub | Rafael |
| 5 | Projeto Google Cloud, faturamento e alerta de US$ 1; rodar `scripts/gcp-bootstrap.ps1` (escrito pelo agente, revisado por você) | Google Cloud | Agente escreve, Rafael roda |
| 6 | Variáveis no GitHub: `GCP_PROJECT_ID`, `GCP_REGION`, `GCP_ARTIFACT_REPO`; secrets: `GCP_SERVICE_ACCOUNT`, `GCP_WORKLOAD_IDENTITY_PROVIDER` (restrito a `RafaelRaios/Full-Party` e ao environment `production`) | GitHub | Rafael |
| 7 | Fechar o nome (seção 1) e comprar o domínio | Cloudflare Registrar | Rafael |
| 8 | Resend: verificar o domínio (DNS na Cloudflare), chave só de envio → Secret Manager `email-api-key` | Resend / Google | Rafael |
| 9 | Worker na Cloudflare (já existe); se usar o deploy-web, token só com "Workers Scripts: Edit", `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN` no GitHub; `API_ORIGIN` como variável do Worker | Cloudflare / GitHub | Rafael |
| 10 | `WEB_ORIGIN` = endereço público do site | GitHub / Cloud Run | Rafael |

Depois (Etapa 3): chaves do Stripe e do Mercado Pago com segredos de webhook, provedor de SMS. A verificação de conta do Stripe e do Mercado Pago pode levar dias e pede CNPJ: vale começar cedo.

### Decisões em aberto (não técnicas)
- Nome e domínio (seção 1).
- Em nome de quem ficam as contas (pessoa física ou o MEI).
- Termos de Uso e Política de Privacidade (LGPD) versão 1: necessários antes de abrir o cadastro ao público.
- Preço do pacote e da assinatura em SP.

---

## 7. Regras para o agente (resumo; o completo está no Anexo A)

- **Regra zero:** ao fim de toda tarefa, commit e push da branch de trabalho. Foi a falta disso que perdeu a primeira versão.
- Sem Docker na máquina. Banco de desenvolvimento no Neon.
- Mudança no banco = migração nova. Nunca editar `0001_init.sql` nem `0002_seed.sql`.
- Dinheiro em centavos + moeda; horários em UTC.
- Não criar contas, não fazer deploy, não gastar dinheiro sem o dono pedir.
- Windows + PowerShell: se `make` não existir, criar scripts equivalentes em `scripts/`.

---

## 8. Prompt para colar no Claude Code ou no Cursor

```
Leia o README.md inteiro deste repositório antes de qualquer coisa. Ele é a especificação.

1. Crie CLAUDE.md e AGENTS.md na raiz com o conteúdo exato do Anexo A.
2. Crie api/migrations/0001_init.sql e api/migrations/0002_seed.sql com o conteúdo exato do Anexo B, e api/db/tests/test_schema.sql com o do Anexo C. Não altere o SQL: só acrescente as anotações do goose (-- +goose Up e um -- +goose Down que desfaça tudo).
3. Faça commit e push numa branch setup/scaffold antes de seguir.
4. Execute a Etapa 1 da seção 6, respeitando as decisões do CLAUDE.md. Faça commits pequenos (Conventional Commits) e push depois de cada um.
5. Pare no fim da Etapa 1 com um resumo: o que fez, o que testou, o que falta e quais variáveis eu preciso preencher em api/.env. Não comece a Etapa 2 sem a minha confirmação.

Regras: não instale Docker nem dependa dele; não crie contas; não faça deploy; não imprima segredos; pergunte se algo for ambíguo ou contradizer o esquema.
```

---

## Anexo A: CLAUDE.md

````markdown
# CLAUDE.md — Full Party

Guia para agentes (Claude Code, Cursor) e pessoas trabalhando neste repositório.
Para o Cursor, copie este arquivo como `AGENTS.md` também. Versão reconstruída em 08/12/2026, com as correções decididas depois da primeira versão (sem Docker local, front e API no mesmo endereço, Resend).

## Nome

Nome de exibição: **Roll Party** se estiver livre (marca e domínio); senão, **Full Party**. Ele fica num lugar só: chave `brand.name` do i18n no front e `APP_NAME` na API. O repositório continua `Full-Party`.

## Regra zero: nada fica só na máquina

A primeira versão do código se perdeu porque os commits nunca subiram para o GitHub. Agora:

- Ao fim de **toda** tarefa, faça commit e `git push` da branch de trabalho. Nunca termine uma sessão com commits só locais.
- Se o push falhar (autenticação, rede), pare e avise o dono antes de seguir.

## O produto

Full Party é um **web app** (sem app nativo) que combate a solidão juntando pessoas de 20 a 35 anos, por afinidade, em **encontros presenciais semanais em pequenos grupos**. Começa com jogos de tabuleiro e depois evolui para outras atividades, inclusive físicas.

- A startup forma os grupos, reserva a mesa num local público e avisa local e horário. **Não há anfitrião** no encontro.
- Cada cidade tem **um horário fixo por semana**.
- Cobrança: encontro avulso, pacote de créditos ou assinatura (créditos valem em qualquer atividade, estilo ClassPass). Só o **primeiro encontro de teste (turma zero) é grátis**.
- Validação primeiro em **São Paulo** (BRL, pt-BR); **Santa Monica, CA** (USD, en-US) depois.
- **Métrica principal: taxa de rebooking**: quem foi a um encontro reserva outro em até 30 dias (view `v_rebooking`).
- O projeto também é portfólio de engenharia: código limpo, testes, README e CI importam.
- Custo: tudo em planos gratuitos, para baixo volume. O único gasto previsto é o domínio (cerca de US$ 10/ano, a confirmar).

## Decisões técnicas (não mude sem perguntar ao dono do projeto)

- **Monorepo**: `/web` (front) e `/api` (back), deploy separado.
- **Front**: React + TypeScript + Vite (SPA), React Router, TanStack Query, react-i18next (pt-BR padrão e en-US), Tailwind CSS v4. **Mobile-first.** ESLint + Prettier, Vitest + Testing Library.
  - Em nov/2026, o TypeScript precisou ficar em `~5.9` porque `openapi-typescript` e `typescript-eslint` ainda não suportavam TS 6/7. Confira de novo antes de fixar.
- **Back**: Go (última estável), `net/http` com roteamento por padrões do Go 1.22+ (sem framework), `pgx/v5`, `sqlc`, `log/slog` em JSON, configuração por variáveis de ambiente, desligamento gracioso.
- **Contrato**: `api/openapi.yaml` é a fonte da verdade. `oapi-codegen` gera `api/internal/httpapi/api.gen.go` (servidor strict); `openapi-typescript` gera `web/src/api/schema.d.ts`, usado pelo cliente `openapi-fetch`. Se a API mudar e o front não acompanhar, o build do front quebra. O CI falha se o código gerado não estiver commitado.
- **Banco**: Postgres **18** em todo lugar.
  - Produção: Neon, projeto "Full Party", região AWS São Paulo (`sa-east-1`), branch principal.
  - Desenvolvimento: branch `dev` do mesmo projeto Neon. Testes locais: branch `test`.
  - CI: serviço `postgres:18` do GitHub Actions.
  - App usa `DATABASE_URL` (no Neon, a URL **pooled**, com `-pooler`). Migrações usam `DATABASE_URL_UNPOOLED` (URL **direta**). Nunca rode migração pelo pooler.
- **Sem Docker na máquina de desenvolvimento.** Nada de Docker Desktop nem Docker Compose. O `Dockerfile` da API existe, mas só o CI e o deploy constroem a imagem.
- **Migrações**: `goose`, via `api/cmd/migrate`. Arquivos em `api/migrations/`.
- **Hospedagem** (deploy só manual, via `workflow_dispatch`):
  - Front: **Cloudflare Workers com static assets** (Worker `full-party`, `web/wrangler.jsonc`; desde 10/12/2026, no lugar do Cloudflare Pages, que a Cloudflare deixou de recomendar para projetos novos). A Vercel está descartada (o plano grátis proíbe uso comercial).
  - API: **Render, plano grátis** (desde 10/12/2026, enquanto o projeto é demo e portfólio: sem cartão; dorme depois de 15 min sem tráfego). `render.yaml` na raiz. Se o projeto sair do papel, vai para o **Google Cloud Run** em `southamerica-east1` (perto do banco), seguindo `docs/migration-cloud-run.md`. O workflow `deploy-api-cloud-run.yml` já está pronto.
  - **Front e API no mesmo endereço.** O front chama `/api/...`. O Worker (`web/worker/`) atende `/api/*` e repassa para a URL da API (Render hoje, Cloud Run depois; variável `API_ORIGIN` do Worker); o resto sai dos static assets, com `index.html` para rotas desconhecidas (SPA), preservando método, corpo, cookies e `Set-Cookie`, e enviando `X-Forwarded-Host` e `X-Forwarded-Proto`. Em desenvolvimento, o proxy do Vite faz o mesmo. Sem subdomínio `api.`, sem segundo Worker, sem CORS em produção.
  - Motivo: `workers.dev` e `onrender.com` (ou `run.app`) são sites diferentes, e o cookie `SameSite=Lax` não iria nas chamadas. O domain mapping do Cloud Run não existe em `southamerica-east1`.
- **Domínio próprio**: necessário por causa do e-mail de login (o Resend exige domínio verificado com SPF e DKIM). Compra só depois de testar o nome com o público. Até lá, o app roda em `full-party.rrcv2.workers.dev`.
- **E-mail**: Resend em produção (`EMAIL_PROVIDER=resend`). Em desenvolvimento, `EMAIL_PROVIDER=log`: o link aparece no log. Produção se recusa a subir com `log`. Na demo (`APP_ENV=demo`), `log` é permitido porque nenhum e-mail é enviado ainda.
- **Ambientes** (`APP_ENV`): `development` (máquina local, com CORS), `demo` (Render; exige `WEB_ORIGIN`, sem CORS) e `production` (usuários reais; exige também e-mail de verdade). Sem `APP_ENV`, o Cloud Run (variável `K_SERVICE`) conta como `production`.

## Regra de ouro do banco

> **Mudança no banco = migração nova.** Nunca edite uma migração que já existe (em especial `0001_init.sql` e `0002_seed.sql`). Crie `api/migrations/000N_descricao.sql` com `-- +goose Up` e `-- +goose Down`.

`api/db/tests/test_schema.sql` não é migração: são testes do esquema, rodados no CI e em `make test`.

## Regras de domínio

- **Dinheiro**: sempre inteiro em centavos + moeda ISO (`domain.Money`). **Nunca float.**
- **Horários**: gravados em UTC (`timestamptz`); exibidos no fuso da cidade.
- **Cadastro curto**: o formulário inicial pede só nome, contato (e-mail ou celular E.164), cidade e disponibilidade semanal. O resto do perfil é perguntado aos poucos via `profile_questions.stage` (feedback real: os formulários da validação eram longos demais).
- **Login sem senha**: link mágico por e-mail; token de uso único, curto, guardado com hash.
- **Sessão**: cookie `HttpOnly`, `Secure`, `SameSite=Lax`, host-only (sem `Domain`). A API valida o cabeçalho `Origin` em toda requisição que muda dados.
- **Segredos**: nunca no repositório. Modelos em `api/.env.example` e `web/.env.example`. Tudo que começa com `VITE_` vai para o bundle público. Nenhum script imprime valor de segredo.

## Variáveis de ambiente

| Nome | Onde | Para quê |
|---|---|---|
| `DATABASE_URL` | `api/.env` (branch `dev`); painel do Render (demo, branch `main`); Secret Manager `database-url` (Cloud Run) | Conexão pooled da API |
| `DATABASE_URL_UNPOOLED` | `api/.env` (branch `dev`); secret do GitHub (branch `main`) | Migrações |
| `TEST_DATABASE_URL` | `api/.env` (branch `test`) | Testes locais; sem ela, testes de banco são pulados com aviso (no CI, falham) |
| `EMAIL_PROVIDER` | `api/.env` = `log`; produção = `resend` | Envio do link mágico |
| `RESEND_API_KEY` | Secret Manager `email-api-key` | Só produção |
| `API_ORIGIN` | Variável do Worker no painel da Cloudflare (`keep_vars`) | URL da API (Render hoje) para o proxy `/api` |
| `WEB_ORIGIN` | Variável do GitHub; painel do Render / Cloud Run | Origem aceita no cabeçalho `Origin` |
| `APP_ENV` | `api/.env` = `development`; Render = `demo` | Regras de cada ambiente |
| `ADMIN_TOKEN` | `api/.env`; gerado pelo Render (demo); Secret Manager `admin-token` (Cloud Run) | Libera `/admin`; vazio desliga |
| `RENDER_DEPLOY_HOOK_URL` | Secret do GitHub | Deploy da API no Render |
| `VITE_API_BASE_URL` | `web/.env` | Sempre `/api` |

Só existe um arquivo local por pasta: `api/.env` e `web/.env`. Não crie `.env.local`.

## Comandos

| Comando | O que faz |
|---|---|
| `make dev` | Aplica migrações no branch `dev` e roda API (:8080) e web (:5173) |
| `make migrate` | Aplica migrações no banco de `DATABASE_URL_UNPOOLED` |
| `make test` | Testes da API (branch `test` do Neon), `test_schema.sql` e testes do front |
| `make lint` | `go vet`, `staticcheck`, ESLint, `tsc`, Prettier |
| `make gen` | Regenera código a partir do `openapi.yaml` (Go + TS) e do SQL (sqlc) |

O dono usa Windows com PowerShell. Se `make` não estiver disponível, ofereça scripts PowerShell equivalentes em `scripts/`.

## Estrutura

```
api/
  cmd/server        servidor HTTP
  cmd/migrate       migrações (goose)
  internal/config   variáveis de ambiente
  internal/httpapi  handlers, middleware, código gerado do OpenAPI
  internal/store    pool pgx (+ código do sqlc em internal/store/db)
  internal/domain   tipos e regras de negócio
  internal/testdb   conexão com o Postgres de teste
  db/queries        SQL do sqlc
  db/tests          test_schema.sql
  migrations        migrações goose
  openapi.yaml
  Dockerfile        multi-stage, distroless/static, não-root
web/
  worker/           Worker da Cloudflare: proxy /api para a API (Render ou Cloud Run)
  wrangler.jsonc    configuração do Worker (static assets + proxy)
  src/api           cliente tipado + schema.d.ts gerado
  src/i18n          configuração e catálogos pt-BR / en-US
  src/pages, src/components
scripts/            gcp-bootstrap.ps1 e equivalentes do Makefile
.github/workflows/  api.yml, web.yml (CI); deploy-api.yml (Render), deploy-web.yml e deploy-api-cloud-run.yml (manuais)
docs/               migration-cloud-run.md (plano Render → Cloud Run)
render.yaml         serviço da API no Render (demo)
```

## Convenções

- Código, nomes, commits (Conventional Commits) e README em inglês; textos da interface em pt-BR e en-US; este arquivo em português.
- Todo texto de interface passa pelo i18n (as chaves são checadas pelo TypeScript).
- Trabalhe em branch e abra PR; não faça push direto na `main`. Mas faça push da branch sempre (regra zero).
- Não crie contas, não faça deploy e não gaste dinheiro sem o dono pedir.
````

## Anexo B: migrações

Arquivo `api/migrations/0001_init.sql` (testado em Postgres 16 em 13/11/2026):

```sql
-- 0001_init.sql
-- Esquema inicial do app de encontros em grupo (web + API em Go).
-- Alvo: Postgres 16 (Neon). Testado em Postgres 16.15.
--
-- Convenções
--   * IDs: uuid (gen_random_uuid, nativo do Postgres 13+).
--   * Dinheiro: inteiro em centavos + moeda ISO 4217 (BRL, USD). Nunca float.
--   * Horários: timestamptz em UTC. O fuso de exibição vem da cidade.
--   * Listas fechadas: text + CHECK, e não ENUM do Postgres, porque mudar
--     um CHECK numa migração é simples e mudar um ENUM é chato.
--   * Textos mostrados ao usuário que mudam por idioma ficam em jsonb
--     ({"pt-BR": "...", "en-US": "..."}), para SP e Santa Monica.
--   * updated_at é preenchido pela API, não por trigger.

CREATE EXTENSION IF NOT EXISTS citext;  -- e-mail sem diferenciar maiúsculas

-- =====================================================================
-- 1. Geografia e catálogo
-- =====================================================================

CREATE TABLE cities (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug          text NOT NULL UNIQUE,              -- 'sao-paulo', 'santa-monica'
    name          text NOT NULL,
    country_code  char(2) NOT NULL,                  -- 'BR', 'US'
    timezone      text NOT NULL,                     -- 'America/Sao_Paulo'
    currency      char(3) NOT NULL,                  -- 'BRL', 'USD'
    status        text NOT NULL DEFAULT 'planned'
                  CHECK (status IN ('planned', 'validating', 'live', 'paused')),
    created_at    timestamptz NOT NULL DEFAULT now()
);

-- Verticais: jogos de tabuleiro agora; atividades físicas depois.
CREATE TABLE activity_types (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug            text NOT NULL UNIQUE,            -- 'board-games', 'climbing'
    name            jsonb NOT NULL,                  -- por idioma
    category        text NOT NULL
                    CHECK (category IN ('board_games', 'food_drink', 'physical',
                                        'outdoor', 'creative', 'other')),
    min_group_size  int NOT NULL CHECK (min_group_size >= 2),
    max_group_size  int NOT NULL,
    active          boolean NOT NULL DEFAULT true,
    CHECK (max_group_size >= min_group_size)
);

-- Locais. Parceria informal por enquanto (decisão: sem comissão formal).
CREATE TABLE venues (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    city_id        uuid NOT NULL REFERENCES cities(id),
    name           text NOT NULL,
    address        text,
    neighborhood   text,
    lat            numeric(9, 6),
    lng            numeric(9, 6),
    kind           text NOT NULL DEFAULT 'other'
                   CHECK (kind IN ('board_game_bar', 'bar', 'restaurant', 'cafe',
                                   'park', 'gym', 'studio', 'other')),
    partnership    text NOT NULL DEFAULT 'none'
                   CHECK (partnership IN ('none', 'informal', 'formal')),
    contact_name   text,
    contact_phone  text,
    contact_email  text,
    notes          text,
    active         boolean NOT NULL DEFAULT true,
    created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX venues_city_idx ON venues (city_id) WHERE active;

CREATE TABLE venue_activity_types (
    venue_id          uuid NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    activity_type_id  uuid NOT NULL REFERENCES activity_types(id),
    PRIMARY KEY (venue_id, activity_type_id)
);

-- =====================================================================
-- 2. Pessoas
-- O cadastro pede pouco (feedback: formulários longos demais).
-- Quase tudo aqui é opcional e é preenchido aos poucos (seção 3).
-- =====================================================================

CREATE TABLE users (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email              citext UNIQUE,
    phone_e164         text UNIQUE CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
    first_name         text NOT NULL,
    last_name          text,
    birth_date         date,                         -- público 20 a 35; opcional no cadastro
    gender             text,                         -- opcional; útil para equilibrar mesas
    home_city_id       uuid REFERENCES cities(id),
    locale             text NOT NULL DEFAULT 'pt-BR',
    preferred_channel  text NOT NULL DEFAULT 'email'
                       CHECK (preferred_channel IN ('email', 'sms', 'whatsapp',
                                                    'imessage', 'groupme')),
    role               text NOT NULL DEFAULT 'member'
                       CHECK (role IN ('member', 'admin')),
    status             text NOT NULL DEFAULT 'active'
                       CHECK (status IN ('active', 'blocked', 'deleted')),
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now(),
    deleted_at         timestamptz,                  -- LGPD/CCPA: anonimizar, não apagar reservas
    CHECK (email IS NOT NULL OR phone_e164 IS NOT NULL OR status = 'deleted')
);

-- Login sem senha (link por e-mail, código por SMS) e social.
CREATE TABLE auth_identities (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider      text NOT NULL
                  CHECK (provider IN ('email_link', 'sms_otp', 'google', 'apple')),
    provider_uid  text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    UNIQUE (provider, provider_uid)
);

-- Consentimentos versionados (LGPD no Brasil, CCPA na Califórnia).
CREATE TABLE consents (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind            text NOT NULL
                    CHECK (kind IN ('terms', 'privacy', 'marketing', 'photo')),
    policy_version  text NOT NULL,
    granted_at      timestamptz NOT NULL DEFAULT now(),
    revoked_at      timestamptz
);
CREATE INDEX consents_user_idx ON consents (user_id, kind);

-- De onde a pessoa veio. Mede canal sem depender da memória dela.
CREATE TABLE acquisitions (
    user_id           uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    channel           text NOT NULL
                      CHECK (channel IN ('poster', 'reddit', 'instagram', 'facebook',
                                         'tiktok', 'message_group', 'friend', 'venue',
                                         'paid_ads', 'search', 'other')),
    detail            text,                          -- ex.: 'mural FFLCH', 'r/saopaulo'
    utm_source        text,
    utm_medium        text,
    utm_campaign      text,
    referrer_user_id  uuid REFERENCES users(id),
    created_at        timestamptz NOT NULL DEFAULT now()
);

-- =====================================================================
-- 3. Perfil progressivo
-- Perguntas ficam em tabela, não em colunas: trocar uma pergunta de
-- afinidade não exige migração. 'stage' define quando perguntar.
-- =====================================================================

CREATE TABLE user_availability (
    user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    weekday    smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),  -- 0 = domingo
    time_band  text NOT NULL
               CHECK (time_band IN ('morning', 'afternoon', 'evening_early', 'evening_late')),
    PRIMARY KEY (user_id, weekday, time_band)
);

CREATE TABLE user_activity_interests (
    user_id           uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    activity_type_id  uuid NOT NULL REFERENCES activity_types(id),
    interest          smallint NOT NULL CHECK (interest BETWEEN 1 AND 5),
    experience        smallint CHECK (experience BETWEEN 0 AND 3),  -- 0 = nunca fez
    updated_at        timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, activity_type_id)
);

CREATE TABLE profile_questions (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    key                text NOT NULL UNIQUE,          -- 'energy_level', 'looking_for'
    prompt             jsonb NOT NULL,                -- por idioma
    answer_type        text NOT NULL
                       CHECK (answer_type IN ('single', 'multi', 'scale', 'text', 'boolean')),
    options            jsonb,                         -- [{"value": "...", "label": {...}}]
    stage              text NOT NULL DEFAULT 'anytime'
                       CHECK (stage IN ('signup', 'before_first_event',
                                        'after_first_event', 'anytime')),
    used_for_matching  boolean NOT NULL DEFAULT false,
    sort_order         int NOT NULL DEFAULT 0,
    active             boolean NOT NULL DEFAULT true,
    created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE profile_answers (
    user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id  uuid NOT NULL REFERENCES profile_questions(id),
    value        jsonb NOT NULL,
    answered_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, question_id)
);

-- =====================================================================
-- 4. Oferta: horário fixo semanal e eventos
-- =====================================================================

-- "Uma cidade, uma vertical, um horário fixo por semana".
CREATE TABLE event_series (
    id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    city_id                uuid NOT NULL REFERENCES cities(id),
    activity_type_id       uuid NOT NULL REFERENCES activity_types(id),
    default_venue_id       uuid REFERENCES venues(id),
    weekday                smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
    local_start_time       time NOT NULL,             -- no fuso da cidade
    duration_minutes       int NOT NULL DEFAULT 150 CHECK (duration_minutes > 0),
    booking_cutoff_hours   int NOT NULL DEFAULT 48 CHECK (booking_cutoff_hours >= 0),
    capacity               int NOT NULL CHECK (capacity > 0),
    status                 text NOT NULL DEFAULT 'active'
                           CHECK (status IN ('active', 'paused', 'ended')),
    created_at             timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE events (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    series_id          uuid REFERENCES event_series(id),   -- nulo = evento avulso
    city_id            uuid NOT NULL REFERENCES cities(id),
    activity_type_id   uuid NOT NULL REFERENCES activity_types(id),
    starts_at          timestamptz NOT NULL,
    ends_at            timestamptz NOT NULL,
    booking_closes_at  timestamptz NOT NULL,
    capacity           int NOT NULL CHECK (capacity > 0),
    price_cents        int NOT NULL CHECK (price_cents >= 0),  -- 0 = turma zero
    currency           char(3) NOT NULL,
    credits_cost       int NOT NULL DEFAULT 1 CHECK (credits_cost >= 0),
    is_pilot           boolean NOT NULL DEFAULT false,         -- turma zero, teste de logística
    status             text NOT NULL DEFAULT 'draft'
                       CHECK (status IN ('draft', 'open', 'closed', 'matched',
                                         'done', 'cancelled')),
    notes              text,
    created_at         timestamptz NOT NULL DEFAULT now(),
    CHECK (ends_at > starts_at),
    CHECK (booking_closes_at <= starts_at)
);
CREATE INDEX events_city_time_idx ON events (city_id, starts_at);
CREATE UNIQUE INDEX events_series_start_uq ON events (series_id, starts_at)
    WHERE series_id IS NOT NULL;

-- =====================================================================
-- 5. Produtos, pagamentos e créditos
-- Avulso, pacote, assinatura e adicional (ex.: jogos próprios) cabem
-- todos em 'products'. Créditos à la ClassPass: um saldo que vale em
-- qualquer vertical; o evento diz quantos créditos custa.
-- =====================================================================

CREATE TABLE products (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind                  text NOT NULL
                          CHECK (kind IN ('single', 'pack', 'subscription', 'addon')),
    name                  jsonb NOT NULL,
    city_id               uuid REFERENCES cities(id),          -- nulo = todas
    activity_type_id      uuid REFERENCES activity_types(id),  -- nulo = todas
    price_cents           int NOT NULL CHECK (price_cents >= 0),
    currency              char(3) NOT NULL,
    credits               int CHECK (credits >= 0),            -- créditos concedidos
    billing_interval      text CHECK (billing_interval IN ('month', 'year')),
    credit_validity_days  int CHECK (credit_validity_days > 0),
    provider_price_id     text,                                -- id do preço no Stripe/MP
    active                boolean NOT NULL DEFAULT true,
    created_at            timestamptz NOT NULL DEFAULT now(),
    CHECK (kind <> 'subscription' OR billing_interval IS NOT NULL),
    CHECK (kind NOT IN ('single', 'pack') OR billing_interval IS NULL)
);

CREATE TABLE subscriptions (
    id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                   uuid NOT NULL REFERENCES users(id),
    product_id                uuid NOT NULL REFERENCES products(id),
    provider                  text NOT NULL
                              CHECK (provider IN ('stripe', 'mercadopago', 'manual')),
    provider_subscription_id  text,
    status                    text NOT NULL
                              CHECK (status IN ('trialing', 'active', 'past_due',
                                                'cancelled', 'expired')),
    current_period_start      timestamptz,
    current_period_end        timestamptz,
    cancel_at                 timestamptz,
    created_at                timestamptz NOT NULL DEFAULT now(),
    UNIQUE (provider, provider_subscription_id)
);
CREATE INDEX subscriptions_user_idx ON subscriptions (user_id, status);

-- Um registro por cobrança. O webhook do provedor atualiza o status.
CREATE TABLE payments (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id              uuid NOT NULL REFERENCES users(id),
    provider             text NOT NULL
                         CHECK (provider IN ('stripe', 'mercadopago', 'pix_manual', 'manual')),
    provider_payment_id  text,
    amount_cents         int NOT NULL CHECK (amount_cents >= 0),
    refunded_cents       int NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0),
    currency             char(3) NOT NULL,
    status               text NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending', 'succeeded', 'failed',
                                           'refunded', 'partially_refunded')),
    product_id           uuid REFERENCES products(id),
    subscription_id      uuid REFERENCES subscriptions(id),
    created_at           timestamptz NOT NULL DEFAULT now(),
    paid_at              timestamptz,
    UNIQUE (provider, provider_payment_id),
    CHECK (refunded_cents <= amount_cents)
);
CREATE INDEX payments_user_idx ON payments (user_id, created_at);

-- Webhooks recebidos, para não processar o mesmo evento duas vezes.
CREATE TABLE provider_webhook_events (
    provider           text NOT NULL,
    provider_event_id  text NOT NULL,
    payload            jsonb NOT NULL,
    received_at        timestamptz NOT NULL DEFAULT now(),
    processed_at       timestamptz,
    PRIMARY KEY (provider, provider_event_id)
);

-- =====================================================================
-- 6. Reservas e convites
-- =====================================================================

CREATE TABLE bookings (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id            uuid NOT NULL REFERENCES events(id),
    user_id             uuid NOT NULL REFERENCES users(id),
    status              text NOT NULL DEFAULT 'pending_payment'
                        CHECK (status IN ('pending_payment', 'confirmed', 'waitlisted',
                                          'cancelled', 'attended', 'no_show')),
    paid_with           text NOT NULL
                        CHECK (paid_with IN ('free', 'payment', 'credit')),
    payment_id          uuid REFERENCES payments(id),
    invited_by_user_id  uuid REFERENCES users(id),   -- "+1": limite aplicado pela API
    cancelled_at        timestamptz,
    cancel_reason       text,
    checked_in_at       timestamptz,
    created_at          timestamptz NOT NULL DEFAULT now(),
    UNIQUE (event_id, user_id),
    CHECK (paid_with <> 'payment' OR payment_id IS NOT NULL OR status = 'pending_payment')
);
CREATE INDEX bookings_user_idx ON bookings (user_id, created_at);
CREATE INDEX bookings_event_status_idx ON bookings (event_id, status);

-- Saldo de créditos = soma de delta (válidos). Nunca editar linhas: só inserir.
CREATE TABLE credit_ledger (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          uuid NOT NULL REFERENCES users(id),
    delta            int NOT NULL CHECK (delta <> 0),
    reason           text NOT NULL
                     CHECK (reason IN ('purchase', 'subscription_grant', 'booking',
                                       'booking_refund', 'expiry', 'admin', 'referral')),
    payment_id       uuid REFERENCES payments(id),
    subscription_id  uuid REFERENCES subscriptions(id),
    booking_id       uuid REFERENCES bookings(id),
    expires_at       timestamptz,
    created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX credit_ledger_user_idx ON credit_ledger (user_id, created_at);

CREATE TABLE invitations (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id         uuid NOT NULL REFERENCES events(id),
    inviter_user_id  uuid NOT NULL REFERENCES users(id),
    invitee_contact  text NOT NULL,                  -- e-mail ou telefone
    invitee_user_id  uuid REFERENCES users(id),
    token            text NOT NULL UNIQUE,
    status           text NOT NULL DEFAULT 'sent'
                     CHECK (status IN ('sent', 'accepted', 'expired', 'revoked')),
    created_at       timestamptz NOT NULL DEFAULT now(),
    accepted_at      timestamptz
);

-- =====================================================================
-- 7. Formação dos grupos (mesas)
-- Cada rodada de formação fica guardada (rascunho ou publicada), com a
-- versão do algoritmo, para comparar regras e explicar resultados.
-- =====================================================================

CREATE TABLE matching_runs (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id           uuid NOT NULL REFERENCES events(id),
    algorithm_version  text NOT NULL,                -- 'manual-v0', 'affinity-v1'
    params             jsonb NOT NULL DEFAULT '{}',
    status             text NOT NULL DEFAULT 'draft'
                       CHECK (status IN ('draft', 'published', 'discarded')),
    created_by         uuid REFERENCES users(id),
    created_at         timestamptz NOT NULL DEFAULT now(),
    published_at       timestamptz
);
-- Só uma rodada publicada por evento.
CREATE UNIQUE INDEX matching_runs_one_published_uq ON matching_runs (event_id)
    WHERE status = 'published';

CREATE TABLE event_groups (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    matching_run_id   uuid NOT NULL REFERENCES matching_runs(id) ON DELETE CASCADE,
    venue_id          uuid REFERENCES venues(id),
    label             text NOT NULL,                 -- 'Mesa 1'
    reservation_name  text,                          -- nome da reserva no local
    chat_channel      text NOT NULL DEFAULT 'none'
                      CHECK (chat_channel IN ('none', 'whatsapp', 'groupme', 'sms', 'imessage')),
    chat_url          text,
    created_at        timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, matching_run_id)
);

CREATE TABLE group_members (
    group_id         uuid NOT NULL,
    matching_run_id  uuid NOT NULL,
    booking_id       uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    PRIMARY KEY (group_id, booking_id),
    UNIQUE (matching_run_id, booking_id),            -- uma mesa por pessoa por rodada
    FOREIGN KEY (group_id, matching_run_id)
        REFERENCES event_groups (id, matching_run_id) ON DELETE CASCADE
);

-- =====================================================================
-- 8. Feedback pós-encontro
-- =====================================================================

CREATE TABLE event_feedback (
    booking_id          uuid PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE,
    rating              smallint NOT NULL CHECK (rating BETWEEN 0 AND 10),
    would_return        text NOT NULL CHECK (would_return IN ('yes', 'maybe', 'no')),
    group_fit           smallint CHECK (group_fit BETWEEN 1 AND 5),
    exchanged_contacts  boolean,                     -- risco de vazamento para fora do app
    comment             text,
    created_at          timestamptz NOT NULL DEFAULT now()
);

-- "Quero rever essa pessoa". Alimenta a formação de grupos e a rede da pessoa.
CREATE TABLE peer_feedback (
    from_booking_id      uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    to_user_id           uuid NOT NULL REFERENCES users(id),
    wants_to_meet_again  boolean NOT NULL,
    created_at           timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (from_booking_id, to_user_id)
);

-- Bloqueio entre pessoas: nunca ficam na mesma mesa de novo.
CREATE TABLE user_blocks (
    blocker_user_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_user_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason           text,
    created_at       timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (blocker_user_id, blocked_user_id),
    CHECK (blocker_user_id <> blocked_user_id)
);

-- =====================================================================
-- 9. Comunicação
-- =====================================================================

CREATE TABLE messages (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id              uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_id             uuid REFERENCES events(id),
    channel              text NOT NULL
                         CHECK (channel IN ('email', 'sms', 'whatsapp', 'push')),
    template             text NOT NULL,              -- 'booking_confirmed', 'reminder_24h'
    provider_message_id  text,
    status               text NOT NULL DEFAULT 'queued'
                         CHECK (status IN ('queued', 'sent', 'delivered', 'failed')),
    error                text,
    created_at           timestamptz NOT NULL DEFAULT now(),
    sent_at              timestamptz
);
CREATE INDEX messages_user_idx ON messages (user_id, created_at);
-- Evita mandar o mesmo lembrete duas vezes para a mesma pessoa e evento.
CREATE UNIQUE INDEX messages_once_uq ON messages (user_id, event_id, template)
    WHERE event_id IS NOT NULL AND status <> 'failed';

-- =====================================================================
-- 10. Visões de métrica
-- =====================================================================

-- Rebooking (métrica principal): para cada presença, a pessoa reservou
-- outro evento que acontece depois, com a reserva feita até 30 dias
-- depois do encontro? Para a taxa, filtre starts_at < now() - 30 dias,
-- senão quem acabou de ir conta como "não voltou".
CREATE VIEW v_rebooking AS
SELECT
    b.id            AS booking_id,
    b.user_id,
    e.city_id,
    e.activity_type_id,
    e.starts_at,
    e.is_pilot,
    EXISTS (
        SELECT 1
        FROM bookings b2
        JOIN events e2 ON e2.id = b2.event_id
        WHERE b2.user_id = b.user_id
          AND b2.status IN ('confirmed', 'attended', 'no_show')
          AND e2.starts_at > e.starts_at
          AND b2.created_at <= e.starts_at + interval '30 days'
    ) AS rebooked_30d
FROM bookings b
JOIN events e ON e.id = b.event_id
WHERE b.status = 'attended';

-- Pares em que as duas pessoas marcaram "quero rever".
CREATE VIEW v_mutual_connections AS
WITH likes AS (
    SELECT b.user_id AS from_user, p.to_user_id AS to_user
    FROM peer_feedback p
    JOIN bookings b ON b.id = p.from_booking_id
    WHERE p.wants_to_meet_again
)
SELECT DISTINCT
    LEAST(x.from_user, x.to_user)    AS user_a,
    GREATEST(x.from_user, x.to_user) AS user_b
FROM likes x
JOIN likes y ON y.from_user = x.to_user AND y.to_user = x.from_user;

-- Saldo de créditos válido agora.
CREATE VIEW v_credit_balance AS
SELECT user_id, COALESCE(SUM(delta), 0)::int AS balance
FROM credit_ledger
WHERE expires_at IS NULL OR expires_at > now()
GROUP BY user_id;
```

Arquivo `api/migrations/0002_seed.sql`:

```sql
-- 0002_seed.sql
-- Dados mínimos de referência. Preços conforme a síntese (19/out/2026).

INSERT INTO cities (slug, name, country_code, timezone, currency, status) VALUES
    ('sao-paulo',    'São Paulo',    'BR', 'America/Sao_Paulo',   'BRL', 'validating'),
    ('santa-monica', 'Santa Monica', 'US', 'America/Los_Angeles', 'USD', 'planned');

INSERT INTO activity_types (slug, name, category, min_group_size, max_group_size) VALUES
    ('board-games',
     '{"pt-BR": "Jogos de tabuleiro", "en-US": "Board games"}',
     'board_games', 4, 6);

INSERT INTO products (kind, name, city_id, price_cents, currency, credits)
SELECT 'single',
       '{"pt-BR": "Noite avulsa (turma pioneira)"}',
       id, 1490, 'BRL', 1
FROM cities WHERE slug = 'sao-paulo';
```

## Anexo C: teste do esquema

Arquivo `api/db/tests/test_schema.sql`. Esperado: rebooking Ana `t`, Bia `f`, Caio `f`; 1 conexão mútua; saldo da Bia 3; e as quatro inserções finais falhando.

```sql
-- Teste de fumaça: insere um ciclo completo e confere visões e restrições.
\set ON_ERROR_STOP on
BEGIN;

INSERT INTO users (id, email, first_name, home_city_id)
SELECT u.id::uuid, u.email, u.name, c.id
FROM (VALUES
  ('00000000-0000-0000-0000-00000000000a', 'ana@ex.com', 'Ana'),
  ('00000000-0000-0000-0000-00000000000b', 'bia@ex.com', 'Bia'),
  ('00000000-0000-0000-0000-00000000000c', 'caio@ex.com', 'Caio')
) AS u(id, email, name), cities c WHERE c.slug = 'sao-paulo';

INSERT INTO events (id, city_id, activity_type_id, starts_at, ends_at, booking_closes_at,
                    capacity, price_cents, currency, is_pilot, status)
SELECT e.id::uuid, c.id, a.id, e.s::timestamptz, e.s::timestamptz + interval '2 hours',
       e.s::timestamptz - interval '2 days', 12, e.p, 'BRL', e.pilot, 'done'
FROM (VALUES
  ('10000000-0000-0000-0000-000000000001', '2026-11-04 22:00Z', 0,    true),
  ('10000000-0000-0000-0000-000000000002', '2026-11-11 22:00Z', 1490, false)
) AS e(id, s, p, pilot), cities c, activity_types a
WHERE c.slug = 'sao-paulo' AND a.slug = 'board-games';

-- Noite 1 (grátis): três presenças.
INSERT INTO bookings (id, event_id, user_id, status, paid_with, created_at) VALUES
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'attended', 'free', '2026-11-01'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'attended', 'free', '2026-11-01'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 'attended', 'free', '2026-11-01');

-- Ana paga a noite 2.
INSERT INTO payments (id, user_id, provider, provider_payment_id, amount_cents, currency, status, paid_at)
VALUES ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
        'stripe', 'pi_123', 1490, 'BRL', 'succeeded', '2026-11-05');
INSERT INTO bookings (event_id, user_id, status, paid_with, payment_id, created_at)
VALUES ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a',
        'confirmed', 'payment', '30000000-0000-0000-0000-000000000001', '2026-11-05');

-- Mesa da noite 1.
INSERT INTO matching_runs (id, event_id, algorithm_version, status)
VALUES ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'manual-v0', 'published');
INSERT INTO event_groups (id, matching_run_id, label)
VALUES ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'Mesa 1');
INSERT INTO group_members (group_id, matching_run_id, booking_id)
SELECT '50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', id
FROM bookings WHERE event_id = '10000000-0000-0000-0000-000000000001';

-- Feedback: Ana e Bia querem se rever; Caio não.
INSERT INTO peer_feedback (from_booking_id, to_user_id, wants_to_meet_again) VALUES
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', true),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', true),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', false);

-- Créditos: pacote de 4 e uso de 1.
INSERT INTO credit_ledger (user_id, delta, reason) VALUES
  ('00000000-0000-0000-0000-00000000000b', 4, 'purchase'),
  ('00000000-0000-0000-0000-00000000000b', -1, 'booking');

\echo '--- rebooking (esperado: Ana true, Bia false, Caio false)'
SELECT u.first_name, r.rebooked_30d FROM v_rebooking r JOIN users u ON u.id = r.user_id ORDER BY 1;
\echo '--- conexões mútuas (esperado: 1 par)'
SELECT count(*) FROM v_mutual_connections;
\echo '--- saldo (esperado: Bia 3)'
SELECT u.first_name, b.balance FROM v_credit_balance b JOIN users u ON u.id = b.user_id;

-- Restrições que precisam falhar.
\set ON_ERROR_STOP off
\echo '--- deve falhar: mesma pessoa em duas mesas na mesma rodada'
INSERT INTO event_groups (id, matching_run_id, label)
VALUES ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', 'Mesa 2');
SAVEPOINT s1;
INSERT INTO group_members VALUES ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001');
ROLLBACK TO s1;
\echo '--- deve falhar: segunda rodada publicada no mesmo evento'
INSERT INTO matching_runs (event_id, algorithm_version, status)
VALUES ('10000000-0000-0000-0000-000000000001', 'affinity-v1', 'published');
ROLLBACK TO s1;
\echo '--- deve falhar: assinatura sem intervalo'
INSERT INTO products (kind, name, price_cents, currency) VALUES ('subscription', '{}', 3400, 'BRL');
ROLLBACK TO s1;
\echo '--- deve falhar: telefone fora do formato E.164'
INSERT INTO users (phone_e164, first_name) VALUES ('11999990000', 'X');
ROLLBACK TO s1;

ROLLBACK;
```
