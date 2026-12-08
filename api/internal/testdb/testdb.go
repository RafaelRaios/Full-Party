package testdb

import (
	"context"
	"fmt"
	"os"
	"testing"
)

func URL(t *testing.T) string {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url != "" {
		return url
	}
	if os.Getenv("CI") != "" {
		t.Fatal("TEST_DATABASE_URL is required in CI")
	}
	t.Skip("TEST_DATABASE_URL is not set; skipping database tests")
	return ""
}

func Require(ctx context.Context, t *testing.T) string {
	t.Helper()
	url := URL(t)
	if err := ctx.Err(); err != nil {
		t.Fatal(err)
	}
	if url == "" {
		t.Fatal("expected test database URL")
	}
	return url
}

func SkipMessage() string {
	if os.Getenv("TEST_DATABASE_URL") == "" && os.Getenv("CI") == "" {
		return "TEST_DATABASE_URL is not set; database tests will be skipped"
	}
	return ""
}

func MustHaveURLForSchemaTests() error {
	if os.Getenv("TEST_DATABASE_URL") == "" && os.Getenv("CI") != "" {
		return fmt.Errorf("TEST_DATABASE_URL is required in CI")
	}
	return nil
}
