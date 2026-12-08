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
