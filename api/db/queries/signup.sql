-- name: ListOpenCities :many
-- Paused cities are hidden. Cities already running come before the waitlist.
SELECT slug, name, timezone, status
FROM cities
WHERE status <> 'paused'
ORDER BY status = 'planned', name;

-- name: ListProfileQuestions :many
SELECT key, answer_type, prompt, options, max_choices
FROM profile_questions
WHERE stage = $1 AND active
ORDER BY sort_order, key;

-- name: CreateUser :one
INSERT INTO users (email, phone_e164, first_name, birth_date, home_city_id, locale)
SELECT sqlc.narg('email')::text, sqlc.narg('phone_e164')::text, @first_name, @birth_date, c.id, @locale
FROM cities c
WHERE c.slug = @city_slug AND c.status <> 'paused'
RETURNING id;

-- name: AddAvailability :exec
INSERT INTO user_availability (user_id, weekday, time_band)
VALUES ($1, $2, $3);

-- name: AddProfileAnswer :execrows
INSERT INTO profile_answers (user_id, question_id, value)
SELECT @user_id, q.id, @value
FROM profile_questions q
WHERE q.key = @key;

-- name: AddConsent :exec
INSERT INTO consents (user_id, kind, policy_version)
VALUES ($1, $2, $3);

-- name: AddAcquisition :exec
INSERT INTO acquisitions (user_id, channel)
VALUES ($1, $2);
