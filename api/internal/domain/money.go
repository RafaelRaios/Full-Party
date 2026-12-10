package domain

import "fmt"

// Money is an integer amount in cents plus an ISO 4217 currency code.
type Money struct {
	Cents    int
	Currency string
}

func NewMoney(cents int, currency string) (Money, error) {
	if cents < 0 {
		return Money{}, fmt.Errorf("money cents must be >= 0")
	}
	if len(currency) != 3 {
		return Money{}, fmt.Errorf("currency must be a 3-letter ISO code")
	}
	return Money{Cents: cents, Currency: currency}, nil
}
