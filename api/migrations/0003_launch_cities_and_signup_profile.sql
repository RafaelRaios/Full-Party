-- +goose Up
-- 0003_launch_cities_and_signup_profile.sql
-- Cidades: São Paulo primeiro; depois Belo Horizonte e Rio de Janeiro.
-- Santa Monica fica pausada até haver caixa para operar fora do Brasil.
--
-- Perfil inicial (stage = 'signup'): seis perguntas de toque, sem texto livre,
-- respondidas logo depois do cadastro curto. Base da escolha:
--   * Timeleft: quiz de valores e jeito de pensar; casa por personalidade e
--     faixa de idade, equilibrando afinidade com variedade na mesa.
--   * Launay & Dunbar (PLOS ONE, 2015): gosto musical, religião e visões
--     morais foram os traços em comum que mais aproximaram desconhecidos.
--     Religião e opinião política são dados sensíveis na LGPD e ficam de fora;
--     música entra direto e "o que importa para você" cobre valores.
-- Outras perguntas entram depois (stage 'before_first_event' em diante).

UPDATE cities SET status = 'paused' WHERE slug = 'santa-monica';

INSERT INTO cities (slug, name, country_code, timezone, currency, status) VALUES
    ('belo-horizonte', 'Belo Horizonte', 'BR', 'America/Sao_Paulo', 'BRL', 'planned'),
    ('rio-de-janeiro', 'Rio de Janeiro', 'BR', 'America/Sao_Paulo', 'BRL', 'planned');

-- Limite de escolhas para perguntas 'multi' (nulo = sem limite).
ALTER TABLE profile_questions
    ADD COLUMN max_choices smallint CHECK (max_choices IS NULL OR max_choices >= 1);

INSERT INTO profile_questions (key, prompt, answer_type, options, max_choices, stage, used_for_matching, sort_order) VALUES
('board_game_experience',
 '{"pt-BR": "Qual sua experiência com jogos de tabuleiro?", "en-US": "How much have you played board games?"}',
 'single',
 '[{"value": "beginner",   "label": {"pt-BR": "Quase nenhuma, quero aprender", "en-US": "Barely any, I want to learn"}},
   {"value": "casual",     "label": {"pt-BR": "Jogo de vez em quando", "en-US": "I play now and then"}},
   {"value": "regular",    "label": {"pt-BR": "Jogo com frequência", "en-US": "I play often"}},
   {"value": "enthusiast", "label": {"pt-BR": "Sou fã, conheço muitos jogos", "en-US": "Big fan, I know lots of games"}}]',
 NULL, 'signup', true, 10),

('game_styles',
 '{"pt-BR": "Que tipo de jogo mais te anima?", "en-US": "Which kinds of games excite you most?"}',
 'multi',
 '[{"value": "party",       "label": {"pt-BR": "Party e sociais", "en-US": "Party and social"}},
   {"value": "strategy",    "label": {"pt-BR": "Estratégia", "en-US": "Strategy"}},
   {"value": "cooperative", "label": {"pt-BR": "Cooperativos", "en-US": "Cooperative"}},
   {"value": "deduction",   "label": {"pt-BR": "Dedução e blefe", "en-US": "Deduction and bluffing"}},
   {"value": "cards",       "label": {"pt-BR": "Cartas rápidas", "en-US": "Quick card games"}},
   {"value": "anything",    "label": {"pt-BR": "Topo qualquer um", "en-US": "Up for anything"}}]',
 3, 'signup', true, 20),

('table_vibe',
 '{"pt-BR": "Que clima de mesa você prefere?", "en-US": "What kind of table vibe do you prefer?"}',
 'scale',
 '[{"value": "1", "label": {"pt-BR": "Bem tranquilo, muito papo", "en-US": "Very relaxed, lots of chat"}},
   {"value": "2", "label": {"pt-BR": "Tranquilo", "en-US": "Relaxed"}},
   {"value": "3", "label": {"pt-BR": "Equilibrado", "en-US": "Balanced"}},
   {"value": "4", "label": {"pt-BR": "Animado", "en-US": "Lively"}},
   {"value": "5", "label": {"pt-BR": "Bem animado e competitivo", "en-US": "Very lively and competitive"}}]',
 NULL, 'signup', true, 30),

('music_taste',
 '{"pt-BR": "Que música você mais ouve?", "en-US": "What music do you listen to most?"}',
 'multi',
 '[{"value": "mpb_samba",   "label": {"pt-BR": "MPB e samba", "en-US": "MPB and samba"}},
   {"value": "rock_indie",  "label": {"pt-BR": "Rock e indie", "en-US": "Rock and indie"}},
   {"value": "pop",         "label": {"pt-BR": "Pop", "en-US": "Pop"}},
   {"value": "rap_funk",    "label": {"pt-BR": "Rap, trap e funk", "en-US": "Rap, trap and funk"}},
   {"value": "sertanejo",   "label": {"pt-BR": "Sertanejo, forró e pagode", "en-US": "Sertanejo, forró and pagode"}},
   {"value": "electronic",  "label": {"pt-BR": "Eletrônica", "en-US": "Electronic"}},
   {"value": "jazz_classic","label": {"pt-BR": "Jazz, blues e clássica", "en-US": "Jazz, blues and classical"}},
   {"value": "eclectic",    "label": {"pt-BR": "Um pouco de tudo", "en-US": "A bit of everything"}}]',
 3, 'signup', true, 40),

('life_values',
 '{"pt-BR": "O que mais importa para você hoje?", "en-US": "What matters most to you right now?"}',
 'multi',
 '[{"value": "family",     "label": {"pt-BR": "Família", "en-US": "Family"}},
   {"value": "friendship", "label": {"pt-BR": "Amizades", "en-US": "Friendships"}},
   {"value": "career",     "label": {"pt-BR": "Carreira e estudos", "en-US": "Career and studies"}},
   {"value": "humor",      "label": {"pt-BR": "Humor e leveza", "en-US": "Humor and lightness"}},
   {"value": "adventure",  "label": {"pt-BR": "Aventura e novidades", "en-US": "Adventure and new things"}},
   {"value": "creativity", "label": {"pt-BR": "Criatividade e arte", "en-US": "Creativity and art"}},
   {"value": "health",     "label": {"pt-BR": "Saúde e esporte", "en-US": "Health and sports"}},
   {"value": "causes",     "label": {"pt-BR": "Causas sociais", "en-US": "Social causes"}}]',
 3, 'signup', true, 50),

('looking_for',
 '{"pt-BR": "O que você busca nos encontros?", "en-US": "What are you looking for at the meetups?"}',
 'multi',
 '[{"value": "friends",     "label": {"pt-BR": "Fazer amigos", "en-US": "Make friends"}},
   {"value": "new_in_town", "label": {"pt-BR": "Conhecer gente, sou novo na cidade", "en-US": "Meet people, I am new in town"}},
   {"value": "routine",     "label": {"pt-BR": "Sair da rotina", "en-US": "Break the routine"}},
   {"value": "play_more",   "label": {"pt-BR": "Jogar mais", "en-US": "Play more games"}},
   {"value": "circle",      "label": {"pt-BR": "Ampliar meu círculo", "en-US": "Grow my circle"}}]',
 2, 'signup', true, 60),

-- Perguntada depois, antes do primeiro encontro (exemplo de perfil progressivo).
('decision_style',
 '{"pt-BR": "Nas decisões, você vai mais pela lógica ou pelo sentimento?", "en-US": "When deciding, do you go more by logic or by feeling?"}',
 'scale',
 '[{"value": "1", "label": {"pt-BR": "Só lógica", "en-US": "Logic only"}},
   {"value": "2", "label": {"pt-BR": "Mais lógica", "en-US": "Mostly logic"}},
   {"value": "3", "label": {"pt-BR": "Meio a meio", "en-US": "Half and half"}},
   {"value": "4", "label": {"pt-BR": "Mais sentimento", "en-US": "Mostly feeling"}},
   {"value": "5", "label": {"pt-BR": "Só sentimento", "en-US": "Feeling only"}}]',
 NULL, 'before_first_event', true, 70);

-- +goose Down
DELETE FROM profile_questions WHERE key IN ('board_game_experience', 'game_styles', 'table_vibe',
    'music_taste', 'life_values', 'looking_for', 'decision_style');
ALTER TABLE profile_questions DROP COLUMN max_choices;
DELETE FROM cities WHERE slug IN ('belo-horizonte', 'rio-de-janeiro');
UPDATE cities SET status = 'planned' WHERE slug = 'santa-monica';
