// Package testdb connects tests to the Postgres test database.
//
// Locally TEST_DATABASE_URL points to the Neon `test` branch; without it,
// database tests are skipped with a message. In CI (CI is set) a missing URL
// fails the test instead, so database tests never silently stop running.
package testdb

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
)

// URL returns TEST_DATABASE_URL, or skips (locally) / fails (CI) without it.
// Outside CI, it also reads the variable from api/.env.
func URL(t testing.TB) string {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" && os.Getenv("CI") == "" {
		url = fromDotEnv()
	}
	if url != "" {
		return url
	}
	if os.Getenv("CI") != "" {
		t.Fatal("TEST_DATABASE_URL is required in CI")
	}
	t.Skip("TEST_DATABASE_URL is not set; skipping database test")
	return ""
}

// fromDotEnv reads TEST_DATABASE_URL from the api/.env file found by walking
// up from the test's working directory (go test runs in the package folder).
// Only that one key is read, so DATABASE_URL (dev branch) never leaks into tests.
func fromDotEnv() string {
	dir, err := os.Getwd()
	if err != nil {
		return ""
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			env, err := godotenv.Read(filepath.Join(dir, ".env"))
			if err != nil {
				return ""
			}
			return env["TEST_DATABASE_URL"]
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return ""
		}
		dir = parent
	}
}

// Conn opens a single connection, closed when the test ends.
func Conn(t testing.TB) *pgx.Conn {
	t.Helper()
	conn, err := pgx.Connect(t.Context(), URL(t))
	if err != nil {
		t.Fatalf("connect to test database: %v", err)
	}
	t.Cleanup(func() { _ = conn.Close(context.Background()) })
	return conn
}

// Pool opens a pool, closed when the test ends.
func Pool(t testing.TB) *pgxpool.Pool {
	t.Helper()
	pool, err := pgxpool.New(t.Context(), URL(t))
	if err != nil {
		t.Fatalf("open test database pool: %v", err)
	}
	t.Cleanup(pool.Close)
	return pool
}
