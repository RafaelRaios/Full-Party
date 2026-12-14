-- +goose Up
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

-- +goose Down
DELETE FROM products WHERE kind = 'single' AND currency = 'BRL' AND price_cents = 1490;
DELETE FROM activity_types WHERE slug = 'board-games';
DELETE FROM cities WHERE slug IN ('sao-paulo', 'santa-monica');
