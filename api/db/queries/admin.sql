-- name: ListSignups :many
-- Newest first. Answers come as {"question_key": value} and availability as
-- [{"weekday": 5, "time_band": "evening_early"}].
SELECT
    u.id,
    u.first_name,
    COALESCE(u.email::text, '')::text AS email,
    COALESCE(u.phone_e164, '')::text AS phone,
    u.birth_date,
    u.created_at,
    COALESCE(c.slug, '')::text AS city_slug,
    COALESCE(c.name, '')::text AS city_name,
    COALESCE(acq.channel, '')::text AS acquisition_channel,
    COALESCE((
        SELECT jsonb_agg(jsonb_build_object('weekday', a.weekday, 'time_band', a.time_band)
                         ORDER BY a.weekday, a.time_band)
        FROM user_availability a
        WHERE a.user_id = u.id
    ), '[]'::jsonb)::jsonb AS availability,
    COALESCE((
        SELECT jsonb_object_agg(q.key, pa.value)
        FROM profile_answers pa
        JOIN profile_questions q ON q.id = pa.question_id
        WHERE pa.user_id = u.id
    ), '{}'::jsonb)::jsonb AS answers
FROM users u
LEFT JOIN cities c ON c.id = u.home_city_id
LEFT JOIN acquisitions acq ON acq.user_id = u.id
WHERE u.status = 'active' AND u.role = 'member'
ORDER BY u.created_at DESC
LIMIT 500;

-- name: ListVenues :many
SELECT v.id, c.slug AS city_slug, c.name AS city_name, v.name, v.kind,
       COALESCE(v.neighborhood, '')::text AS neighborhood,
       COALESCE(v.address, '')::text AS address,
       COALESCE(v.notes, '')::text AS notes,
       v.active
FROM venues v
JOIN cities c ON c.id = v.city_id
ORDER BY c.name, v.name;

-- name: CreateVenue :one
INSERT INTO venues (city_id, name, kind, neighborhood, address, notes)
SELECT c.id, @name, @kind, sqlc.narg('neighborhood')::text, sqlc.narg('address')::text, sqlc.narg('notes')::text
FROM cities c
WHERE c.slug = @city_slug AND c.status <> 'paused'
RETURNING id;

-- name: GetVenue :one
SELECT v.id, c.slug AS city_slug, c.name AS city_name, v.name, v.kind,
       COALESCE(v.neighborhood, '')::text AS neighborhood,
       COALESCE(v.address, '')::text AS address,
       COALESCE(v.notes, '')::text AS notes,
       v.active
FROM venues v
JOIN cities c ON c.id = v.city_id
WHERE v.id = $1;

-- name: ListSeries :many
SELECT s.id, c.slug AS city_slug, c.name AS city_name, c.timezone, c.currency::text AS currency,
       v.id AS venue_id, v.name AS venue_name,
       s.weekday, s.local_start_time, s.duration_minutes, s.capacity,
       s.booking_cutoff_hours, s.status
FROM event_series s
JOIN cities c ON c.id = s.city_id
JOIN venues v ON v.id = s.default_venue_id
ORDER BY c.name, s.created_at;

-- name: GetSeries :one
SELECT s.id, c.slug AS city_slug, c.name AS city_name, c.timezone, c.currency::text AS currency,
       v.id AS venue_id, v.name AS venue_name,
       s.weekday, s.local_start_time, s.duration_minutes, s.capacity,
       s.booking_cutoff_hours, s.status
FROM event_series s
JOIN cities c ON c.id = s.city_id
JOIN venues v ON v.id = s.default_venue_id
WHERE s.id = $1;

-- name: CreateSeries :one
-- Board games is the only activity for now. Returns no row when the venue is
-- not an active venue of that city, or the city already has an active slot.
INSERT INTO event_series (city_id, activity_type_id, default_venue_id, weekday,
                          local_start_time, duration_minutes, booking_cutoff_hours, capacity)
SELECT c.id, a.id, v.id, @weekday, @local_start_time, @duration_minutes, @booking_cutoff_hours, @capacity
FROM cities c
JOIN venues v ON v.city_id = c.id AND v.id = @venue_id AND v.active
JOIN activity_types a ON a.slug = 'board-games'
WHERE c.slug = @city_slug
  AND NOT EXISTS (
      SELECT 1 FROM event_series s WHERE s.city_id = c.id AND s.status = 'active'
  )
RETURNING id;

-- name: CityHasActiveSeries :one
SELECT EXISTS (
    SELECT 1
    FROM event_series s
    JOIN cities c ON c.id = s.city_id
    WHERE c.slug = $1 AND s.status = 'active'
);

-- name: CreateEvent :one
INSERT INTO events (series_id, city_id, activity_type_id, starts_at, ends_at,
                    booking_closes_at, capacity, price_cents, currency, is_pilot, status)
SELECT s.id, s.city_id, s.activity_type_id, @starts_at, @ends_at,
       @booking_closes_at, s.capacity, @price_cents, c.currency, @is_pilot, 'open'
FROM event_series s
JOIN cities c ON c.id = s.city_id
WHERE s.id = @series_id
RETURNING id;

-- name: ListEvents :many
-- From 30 days ago onward, soonest first.
SELECT e.id, e.series_id, c.slug AS city_slug, c.name AS city_name, c.timezone,
       COALESCE(v.name, '')::text AS venue_name,
       e.starts_at, e.ends_at, e.booking_closes_at, e.capacity, e.price_cents,
       e.currency::text AS currency, e.is_pilot, e.status,
       (SELECT count(*) FROM bookings b
        WHERE b.event_id = e.id AND b.status IN ('confirmed', 'attended'))::int AS bookings
FROM events e
JOIN cities c ON c.id = e.city_id
LEFT JOIN event_series s ON s.id = e.series_id
LEFT JOIN venues v ON v.id = s.default_venue_id
WHERE e.starts_at >= @since
ORDER BY e.starts_at;

-- name: GetEvent :one
SELECT e.id, e.series_id, c.slug AS city_slug, c.name AS city_name, c.timezone,
       COALESCE(v.name, '')::text AS venue_name,
       e.starts_at, e.ends_at, e.booking_closes_at, e.capacity, e.price_cents,
       e.currency::text AS currency, e.is_pilot, e.status,
       (SELECT count(*) FROM bookings b
        WHERE b.event_id = e.id AND b.status IN ('confirmed', 'attended'))::int AS bookings
FROM events e
JOIN cities c ON c.id = e.city_id
LEFT JOIN event_series s ON s.id = e.series_id
LEFT JOIN venues v ON v.id = s.default_venue_id
WHERE e.id = $1;
