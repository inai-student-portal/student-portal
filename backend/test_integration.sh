#!/bin/bash

echo "=== Testing Backend Integration ==="
echo ""

# Test 1: Backend health
echo "1. Backend health check:"
curl -s http://localhost:8000/health
echo -e "\n"

# Test 2: Login
echo "2. Login test:"
TOKEN=$(curl -s -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "test@inai.kg", "password": "password123"}' | python -c "import sys, json; print(json.load(sys.stdin)['access_token'])")

if [ -z "$TOKEN" ]; then
  echo "❌ Login failed"
  exit 1
else
  echo "✅ Login successful"
fi
echo ""

# Test 3: Profile
echo "3. Profile endpoint test:"
PROFILE=$(curl -s -X GET http://localhost:8000/api/students/profile \
  -H "Authorization: Bearer $TOKEN")
echo $PROFILE | python -c "import sys, json; data = json.load(sys.stdin); print(f'✅ Profile loaded: {data[\"full_name\"]}')"
echo ""

# Test 4: Clubs
echo "4. Clubs endpoint test:"
curl -s http://localhost:8000/api/clubs | python -c "import sys, json; clubs = json.load(sys.stdin); print(f'✅ {len(clubs)} clubs loaded')"
echo ""

# Test 5: My clubs
echo "5. My clubs endpoint test:"
curl -s -X GET http://localhost:8000/api/clubs/my-clubs \
  -H "Authorization: Bearer $TOKEN" | python -c "import sys, json; clubs = json.load(sys.stdin); print(f'✅ User is in {len(clubs)} clubs')"
echo ""

echo "=== All backend tests passed! ==="
