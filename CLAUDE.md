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

- A startup forma os grupos, escolhe um local público (bar de jogos, café, bar) e avisa local e horário. **Não reservamos mesa** (nem a Timeleft faz; não se paga): cada pessoa consome e paga no local. **Não há anfitrião** no encontro.
- Cada cidade tem **um horário fixo por semana**.
- Cobrança: encontro avulso, pacote de créditos ou assinatura (créditos valem em qualquer atividade, estilo ClassPass). Só o **primeiro encontro de teste (turma zero) é grátis**.
- **Revelação paga** (decidido em 14/12/2026, como a Timeleft): cadastro e perfil inicial são grátis. Quando o grupo é formado, a pessoa vê dia, hora, bairro e o que o grupo tem em comum; local exato e quem vai só aparecem depois de finalizar a conta e pagar (avulso, crédito ou assinatura). Assim, contas novas não ganham nada de graça. Não existe "primeiro encontro grátis por pessoa"; a exceção continua sendo só a turma zero.
- Validação primeiro em **São Paulo**; depois **Belo Horizonte** e **Rio de Janeiro** (todas BRL, pt-BR). Cidade `planned` aceita cadastro como lista de espera. **Santa Monica, CA** (USD, en-US) está `paused` até haver caixa; o en-US continua no i18n.
- **Métrica principal: taxa de rebooking**: quem foi a um encontro reserva outro em até 30 dias (view `v_rebooking`).
- O projeto também é portfólio de engenharia: código limpo, testes, README e CI importam.
- Custo: tudo em planos gratuitos, para baixo volume. O único gasto previsto é o domínio (cerca de US$ 10/ano, a confirmar).

## Decisões técnicas (não mude sem perguntar ao dono do projeto)

- **Monorepo**: `/web` (front) e `/api` (back), deploy separado.
- **Front**: React + TypeScript + Vite (SPA), React Router, TanStack Query, react-i18next (pt-BR padrão e en-US), Tailwind CSS v4. **Mobile-first.** ESLint + Prettier, Vitest + Testing Library.
  - Em nov/2026, o TypeScript precisou ficar em `~5.9` porque `openapi-typescript` e `typescript-eslint` ainda não suportavam TS 6/7. Confira de novo antes de fixar.
- **Back**: Go (última estável), `net/http` com roteamento por padrões do Go 1.22+ (sem framework), `pgx/v5`, `sqlc`, `log/slog` em JSON, configuração por variáveis de ambiente, desligamento gracioso.
- **Contrato**: `api/openapi.yaml` é a fonte da verdade. `oapi-codegen` gera `api/internal/httpapi/api.gen.go` (servidor strict); `openapi-typescript` gera `web/src/api/schema.d.ts`, usado pelo cliente `openapi-fetch`. Se a API mudar e o front não acompanhar, o build do front quebra. O CI falha se o código gerado não estiver commitado.
  - Versões fixadas das ferramentas: oapi-codegen v2.5.0 (que exige `github.com/oapi-codegen/runtime` **v1.8.0**: o pacote `strictmiddleware` saiu na v1.9.0), sqlc v1.30.0, staticcheck v0.8.2. Enums gerados com prefixo (`compatibility.always-prefix-enum-values`). Enquanto o gerador for v2.5.0, prefira parâmetros de caminho a parâmetros de query: o código gerado para query usa uma função obsoleta que o staticcheck reprova.
  - No Windows, o sqlc não compila via `go run` (precisa de cgo e não linka com MinGW). `scripts/gen.ps1` baixa o binário oficial da release para `api/bin/` e confere o SHA-256. Nunca escreva arquivo gerado à mão.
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

`api/db/tests/test_schema.sql` não é migração: são testes do esquema, com asserções (`RAISE` se falhar). Rodam pelo teste Go `api/db/tests/schema_test.go` (no CI e em `make test`, sem precisar de `psql`) e também com `psql -v ON_ERROR_STOP=1 -f`.

## Regras de domínio

- **Dinheiro**: sempre inteiro em centavos + moeda ISO (`domain.Money`). **Nunca float.**
- **Horários**: gravados em UTC (`timestamptz`); exibidos no fuso da cidade.
- **Cadastro curto + perfil inicial**: o passo 1 pede só nome, contato (e-mail ou celular E.164), cidade, data de nascimento e disponibilidade semanal. O passo 2 é o perfil inicial: seis perguntas de toque, sem texto livre (`profile_questions.stage = 'signup'`), mais canal de aquisição (opcional) e aceite dos termos. O resto do perfil é perguntado aos poucos nos outros `stage` (feedback real: os formulários da validação eram longos demais). Máximo de seis perguntas no cadastro.
  - Base das perguntas: quiz da Timeleft (valores, jeito de pensar, faixa de idade) e Launay & Dunbar (PLOS ONE, 2015): gosto musical e valores aproximam desconhecidos. **Religião e opinião política ficam de fora** (dados sensíveis na LGPD).
- **Login sem senha**: link mágico por e-mail (token de uso único, curto, guardado com hash) **ou** "Continuar com Google" (OpenID Connect, só os escopos básicos `openid email profile`; decidido em 14/12/2026). O Google não comprova idade. O login é pedido na hora de revelar o encontro, não no começo do cadastro. **Ainda não implementado** (dez/2026): fica de fora até o dono configurar as APIs e os segredos. Até lá, cadastro e perfil inicial vão num só `POST /signup`, sem sessão.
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
