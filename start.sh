#!/bin/bash
# Start all services for Virtual Intern LMS

ROOT_DIR="$(pwd)"

# Run migrations on startup
php artisan migrate --force 2>&1 || true

# Start Laravel backend on port 8000 in background
php artisan serve --host=127.0.0.1 --port=8000 &

# Start frontend (Vite on port 5000 + PDF server on port 3001)
cd "$ROOT_DIR/lms-frontend" && npm run dev
