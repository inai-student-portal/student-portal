#!/bin/bash

# Kill any existing process on port 8000
echo "Checking for existing processes on port 8000..."
if lsof -ti:8000 > /dev/null 2>&1; then
    echo "Killing existing process on port 8000..."
    lsof -ti:8000 | xargs kill -9
    sleep 1
fi

# Start the backend
echo "Starting backend server..."
uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
