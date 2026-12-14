package domain

import "testing"

func TestNewMoney(t *testing.T) {
	m, err := NewMoney(1490, "BRL")
	if err != nil {
		t.Fatal(err)
	}
	if m.Cents != 1490 || m.Currency != "BRL" {
		t.Fatalf("%#v", m)
	}
	if _, err := NewMoney(-1, "BRL"); err == nil {
		t.Fatal("expected error")
	}
}
