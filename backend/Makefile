.PHONY: run build test lint docker-build compose-up compose-down

run:            ## run locally (reads .env if present)
	@set -a; [ -f .env ] && . ./.env; set +a; go run ./cmd/app

build:          ## build the binary into bin/
	CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o bin/app ./cmd/app

test:
	go test -race -cover ./...

lint:
	go vet ./...
	@command -v golangci-lint >/dev/null && golangci-lint run || echo "golangci-lint not installed, ran go vet only"

docker-build:   ## make docker-build VERSION=0.1.0
	docker build -t pi-morpho-proxy:$(or $(VERSION),local) .

compose-up:
	docker compose up -d --build

compose-down:
	docker compose down
