#!/bin/bash

echo "🧠 Starting Engram..."
echo ""

# Activate virtual environment
if [ -d ".venv" ]; then
    echo "🐍 Activating virtual environment..."
    source .venv/bin/activate
else
    echo "⚠️  Warning: .venv not found. Creating virtual environment..."
    python3 -m venv .venv
    source .venv/bin/activate
fi

# Check if backend dependencies are installed
if ! python -c "import fastapi" 2>/dev/null; then
    echo "📦 Installing backend dependencies..."
    pip install -r backend/requirements.txt
fi

# Check if frontend dependencies are installed
if [ ! -d "frontend/node_modules" ]; then
    echo "📦 Installing frontend dependencies..."
    (cd frontend && npm install)
fi

# Check for Gemini API key
if ! grep -q "AIza" backend/.env 2>/dev/null; then
    echo "⚠️  Warning: GEMINI_API_KEY not configured in backend/.env"
    echo "   Get your API key from: https://aistudio.google.com/app/apikey"
    echo ""
fi

echo "🚀 Starting backend server..."
uvicorn backend.main:app --reload &
BACKEND_PID=$!

echo "⏳ Waiting for backend to start..."
sleep 3

echo "🚀 Starting frontend server..."
(cd frontend && npm run dev) &
FRONTEND_PID=$!

echo ""
echo "✅ Engram is running!"
echo ""
echo "   Backend:  http://localhost:8000"
echo "   Frontend: http://localhost:3000"
echo "   API Docs: http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop all servers"
echo ""

# Wait for Ctrl+C
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT
wait
