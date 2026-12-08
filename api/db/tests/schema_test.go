// Package tests runs db/tests/test_schema.sql against the test database.
package tests

import (
	"os"
	"strings"
	"testing"

	"github.com/RafaelRaios/Full-Party/api/internal/testdb"
)

func TestSchema(t *testing.T) {
	raw, err := os.ReadFile("test_schema.sql")
	if err != nil {
		t.Fatal(err)
	}
	// Drop psql meta-commands (\set, \echo); the rest is plain SQL.
	var sql strings.Builder
	for line := range strings.Lines(string(raw)) {
		if strings.HasPrefix(strings.TrimSpace(line), `\`) {
			continue
		}
		sql.WriteString(line)
	}

	conn := testdb.Conn(t)
	// Without arguments, pgx sends the whole script as one simple-protocol
	// query, so the script's own BEGIN ... ROLLBACK frames the transaction.
	if _, err := conn.Exec(t.Context(), sql.String()); err != nil {
		t.Fatalf("test_schema.sql: %v", err)
	}
}
