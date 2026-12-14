// Command migrate applies the goose migrations in api/migrations.
//
//	go run ./cmd/migrate [-target dev|test] [up|down|status|reset|...]
//
// -target dev (default) uses DATABASE_URL_UNPOOLED, the direct URL: never run
// migrations through the pooler. -target test uses TEST_DATABASE_URL.
package main

import (
	"context"
	"database/sql"
	"flag"
	"fmt"
	"os"

	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/joho/godotenv"
	"github.com/pressly/goose/v3"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	_ = godotenv.Load()
	target := flag.String("target", "dev", "database to migrate: dev (DATABASE_URL_UNPOOLED) or test (TEST_DATABASE_URL)")
	flag.Parse()

	var key string
	switch *target {
	case "dev":
		key = "DATABASE_URL_UNPOOLED"
	case "test":
		key = "TEST_DATABASE_URL"
	default:
		return fmt.Errorf("unknown -target %q: use dev or test", *target)
	}
	url := os.Getenv(key)
	if url == "" {
		return fmt.Errorf("%s is required", key)
	}

	dir := os.Getenv("MIGRATIONS_DIR")
	if dir == "" {
		dir = "migrations"
	}
	command := "up"
	if flag.NArg() > 0 {
		command = flag.Arg(0)
	}

	db, err := sql.Open("pgx", url)
	if err != nil {
		return err
	}
	defer db.Close()

	if err := goose.SetDialect("postgres"); err != nil {
		return err
	}
	fmt.Printf("migrate %s on %s\n", command, *target) // never print the URL
	return goose.RunContext(context.Background(), command, db, dir, flag.Args()[min(1, flag.NArg()):]...)
}
