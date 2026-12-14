-- +goose Up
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

-- +goose Down
DROP VIEW IF EXISTS v_credit_balance;
DROP VIEW IF EXISTS v_mutual_connections;
DROP VIEW IF EXISTS v_rebooking;
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS user_blocks;
DROP TABLE IF EXISTS peer_feedback;
DROP TABLE IF EXISTS event_feedback;
DROP TABLE IF EXISTS group_members;
DROP TABLE IF EXISTS event_groups;
DROP TABLE IF EXISTS matching_runs;
DROP TABLE IF EXISTS invitations;
DROP TABLE IF EXISTS credit_ledger;
DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS provider_webhook_events;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS subscriptions;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS events;
DROP TABLE IF EXISTS event_series;
DROP TABLE IF EXISTS profile_answers;
DROP TABLE IF EXISTS profile_questions;
DROP TABLE IF EXISTS user_activity_interests;
DROP TABLE IF EXISTS user_availability;
DROP TABLE IF EXISTS acquisitions;
DROP TABLE IF EXISTS consents;
DROP TABLE IF EXISTS auth_identities;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS venue_activity_types;
DROP TABLE IF EXISTS venues;
DROP TABLE IF EXISTS activity_types;
DROP TABLE IF EXISTS cities;
DROP EXTENSION IF EXISTS citext;
