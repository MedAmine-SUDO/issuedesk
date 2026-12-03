.PHONY: install build run dev-api dev-web test check backup

install:
	uv sync --locked
	npm ci --prefix frontend

build:
	npm run build --prefix frontend

run: build
	uv run uvicorn issuedesk.app:app --app-dir backend --host 127.0.0.1 --port 8000

dev-api:
	uv run uvicorn issuedesk.app:app --app-dir backend --host 127.0.0.1 --port 8000 --reload

dev-web:
	npm run dev --prefix frontend

test:
	uv run pytest
	npm test --prefix frontend

check: test build
	uv run ruff check backend scripts
	uv run ruff format --check backend scripts

backup:
	uv run python scripts/backup.py
