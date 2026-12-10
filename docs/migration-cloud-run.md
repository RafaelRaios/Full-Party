# Plano de migração: Render (demo) → Google Cloud Run (produção)

Escrito em 10/12/2026. Hoje a API roda no **Render, plano grátis**, como demo para portfólio e para mostrar ao sócio. Se o projeto sair do papel, ela vai para o **Cloud Run** em `southamerica-east1`, que era a escolha original (ver CLAUDE.md). Este documento diz quando e como fazer isso.

## Como está hoje (demo)

```
navegador ──► Cloudflare Worker full-party (front + /api/*)
                   │  web/worker repassa /api/* para API_ORIGIN
                   ▼
              Render, plano free, região virginia (API em Go, Docker)
                   │  DATABASE_URL (pooled)
                   ▼
              Neon, projeto "Full Party", branch main, sa-east-1
```

- `render.yaml`: o serviço (`APP_ENV=demo`, `EMAIL_PROVIDER=log`, `ADMIN_TOKEN` gerado pelo Render).
- `.github/workflows/deploy-api.yml`: manual. Roda as migrações no Neon e chama o deploy hook do Render com o commit exato.
- Custo: zero, sem cartão. Limites: a API dorme depois de 15 min sem tráfego, a primeira visita leva cerca de 1 min, são 750 h/mês por workspace, e a latência até o banco em São Paulo é maior.

## O que não muda na migração

- **Banco**: o mesmo Neon (`main`). Nada de exportar ou importar dados. As migrações são as mesmas (goose).
- **Front e proxy**: o Cloudflare Worker (`web/worker/`, `web/wrangler.jsonc`) continua igual. Só muda o valor de `API_ORIGIN`.
- **Imagem**: o mesmo `api/Dockerfile`.
- **Código**: nenhum. A API lê `PORT` (os dois definem) e `APP_ENV`.

Por isso a troca é **sem downtime e com volta imediata**: as duas APIs podem rodar juntas contra o mesmo banco, e o que decide qual delas atende é o `API_ORIGIN`.

## Quando migrar (qualquer um destes)

1. Vai abrir para usuários de verdade (não só demo).
2. A espera de cerca de 1 min na primeira visita está atrapalhando.
3. Chegou perto das 750 h/mês ou do limite de banda do Render.
4. A latência entre Virginia e São Paulo está aparecendo nas telas.
5. O login por link mágico vai ser implementado (precisa do Resend, logo de domínio, logo de `APP_ENV=production`).

## Pré-requisitos (decisões e contas do dono)

| # | Item | Observação |
|---|---|---|
| 1 | Conta Google só do projeto, com o sócio como 2º admin e verificação em duas etapas | Não usar a conta da UFPE |
| 2 | Projeto no Google Cloud **com faturamento (cartão)** e alerta de orçamento de US$ 1 | O Cloud Run tem cota grátis, mas exige cartão |
| 3 | Domínio comprado e Resend com domínio verificado (SPF/DKIM) | Só se for subir com `APP_ENV=production`. Sem isso, dá para subir o Cloud Run com `APP_ENV=demo` primeiro |
| 4 | Termos de uso e política de privacidade (LGPD) v1 | Antes de abrir ao público |

## Passo a passo

### 1. Infra no Google Cloud
1. Revisar e rodar `scripts/gcp-bootstrap.ps1 -ProjectId <id>`. Ele ativa as APIs, cria o Artifact Registry e os secrets `database-url`, `email-api-key` e `admin-token`.
2. Criar as versões dos secrets:
   - `database-url`: URL **pooled** do Neon `main` (a mesma do Render).
   - `admin-token`: um token **novo** (32+ caracteres; o comando está em `api/.env.example`).
   - `email-api-key`: chave do Resend só de envio (se for `production`).
3. Criar a service account de deploy e o **Workload Identity Federation** do GitHub, restrito a `RafaelRaios/Full-Party` e ao environment `production`. Papéis: `roles/run.admin`, `roles/artifactregistry.writer`, `roles/iam.serviceAccountUser`. A conta de serviço que roda o Cloud Run precisa de `roles/secretmanager.secretAccessor`.
   - **Falta escrever**: esta parte ainda não está no `gcp-bootstrap.ps1`. Pedir ao agente para acrescentar antes da migração.

### 2. GitHub (environment `production`)
- Variáveis: `GCP_PROJECT_ID`, `GCP_REGION` (= `southamerica-east1`), `GCP_ARTIFACT_REPO` (= `full-party`). `WEB_ORIGIN` já existe.
- Secrets: `GCP_SERVICE_ACCOUNT`, `GCP_WORKLOAD_IDENTITY_PROVIDER`. `DATABASE_URL_UNPOOLED` já existe.
- Se ainda for demo: em `deploy-api-cloud-run.yml`, trocar para `APP_ENV=demo,EMAIL_PROVIDER=log` e tirar `RESEND_API_KEY` do `--set-secrets`.

### 3. Subir em paralelo
1. Rodar o workflow **deploy-api-cloud-run** (Actions → Run workflow). Ele roda as migrações e publica a imagem.
2. Testar direto: `https://<serviço>.run.app/healthz` deve responder 200.

### 4. Virar a chave
1. No Worker `full-party` (Cloudflare → Workers → Settings → Variables): trocar `API_ORIGIN` da URL `onrender.com` para a URL `run.app`.
2. Salvar a variável já publica uma versão nova do Worker; conferir em Deployments.
3. Testar no site: cadastro e `/admin` (com o token novo).

**Voltar atrás**: devolver `API_ORIGIN` para a URL do Render e rodar deploy-web. O banco é o mesmo, então nada se perde.

### 5. Limpeza (uma ou duas semanas depois, sem problemas)
1. Renomear `deploy-api-cloud-run.yml` para `deploy-api.yml` e apagar o workflow do Render.
2. Apagar `render.yaml`, o serviço no Render e o secret `RENDER_DEPLOY_HOOK_URL` do GitHub.
3. Atualizar o README e o CLAUDE.md (hospedagem da API = Cloud Run).

## Alternativa considerada e descartada

Reescrever a API em TypeScript dentro do próprio Worker, tudo no Cloudflare, sem cartão e sem cold start. Foi descartada porque joga fora o back em Go e o pipeline do OpenAPI e do sqlc, que são o forte do projeto como portfólio.
