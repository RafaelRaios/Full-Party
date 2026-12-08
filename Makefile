.PHONY: dev migrate test lint gen

API_DIR := api
WEB_DIR := web

dev:
	$(MAKE) migrate
	cd $(API_DIR) && go run ./cmd/server &
	cd $(WEB_DIR) && npm run dev

migrate:
	cd $(API_DIR) && go run ./cmd/migrate -target dev up

test:
	cd $(API_DIR) && go test ./...
	cd $(WEB_DIR) && npm test

lint:
	cd $(API_DIR) && test -z "$$(gofmt -l .)" && go vet ./... && go run honnef.co/go/tools/cmd/staticcheck@v0.8.2 ./...
	cd $(WEB_DIR) && npm run lint

gen:
	cd $(API_DIR) && go run github.com/sqlc-dev/sqlc/cmd/sqlc@v1.30.0 generate
	cd $(API_DIR) && go run github.com/oapi-codegen/oapi-codegen/v2/cmd/oapi-codegen@v2.5.0 --config=oapi-codegen.yaml openapi.yaml
	cd $(WEB_DIR) && npm run gen
