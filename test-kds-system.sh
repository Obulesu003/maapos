#!/bin/bash

# KDS System Integration Test Script
# Tests all endpoints and identifies bugs

echo "================================"
echo "KDS SYSTEM INTEGRATION TEST"
echo "================================"
echo ""

BASE_URL="http://localhost:7071"
TOKEN=""
OUTLET_ID="11111111-1111-1111-1111-111111111111"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Test counter
PASS=0
FAIL=0

# Test function
test_endpoint() {
    local name="$1"
    local method="$2"
    local endpoint="$3"
    local data="$4"
    local expected_code="$5"

    echo -n "Testing: $name ... "

    if [ "$method" = "GET" ]; then
        response=$(curl -s -w "\n%{http_code}" "$BASE_URL$endpoint" \
            -H "Authorization: Bearer $TOKEN" 2>/dev/null)
    else
        response=$(curl -s -w "\n%{http_code}" -X "$method" "$BASE_URL$endpoint" \
            -H "Authorization: Bearer $TOKEN" \
            -H "Content-Type: application/json" \
            -d "$data" 2>/dev/null)
    fi

    http_code=$(echo "$response" | tail -n1)
    body=$(echo "$response" | head -n -1)

    if [ "$http_code" = "$expected_code" ]; then
        echo -e "${GREEN}✓ PASS${NC} (HTTP $http_code)"
        PASS=$((PASS + 1))
        return 0
    else
        echo -e "${RED}✗ FAIL${NC} (Expected $expected_code, got $http_code)"
        echo "Response: $body" | head -c 200
        echo ""
        FAIL=$((FAIL + 1))
        return 1
    fi
}

# 1. Health Check
echo "=== HEALTH CHECKS ==="
test_endpoint "Backend health" "GET" "/" "" "200"
test_endpoint "API health" "GET" "/api/health" "" "200"
echo ""

# 2. Authentication (get token)
echo "=== AUTHENTICATION ==="
echo -n "Logging in as admin ... "
login_response=$(curl -s -X POST "$BASE_URL/api/login" \
    -H "Content-Type: application/json" \
    -d '{"phone":"9606309213","pin":"@ccesseR831","outletId":"'$OUTLET_ID'"}')

TOKEN=$(echo "$login_response" | grep -o '"token":"[^"]*' | cut -d'"' -f4)

if [ -n "$TOKEN" ] && [ "$TOKEN" != "null" ]; then
    echo -e "${GREEN}✓ PASS${NC}"
    echo "Token: ${TOKEN:0:20}..."
    PASS=$((PASS + 1))
else
    echo -e "${RED}✗ FAIL${NC}"
    echo "Response: $login_response"
    FAIL=$((FAIL + 1))
    echo ""
    echo "Cannot proceed without authentication"
    exit 1
fi
echo ""

# 3. Station CRUD
echo "=== STATION CRUD ==="
test_endpoint "List stations" "GET" "/api/kds/stations?outletId=$OUTLET_ID" "" "200"

# Get first station ID for further tests
STATIONS_RESPONSE=$(curl -s "$BASE_URL/api/kds/stations?outletId=$OUTLET_ID" \
    -H "Authorization: Bearer $TOKEN")
STATION_ID=$(echo "$STATIONS_RESPONSE" | grep -o '"id":"[^"]*' | head -1 | cut -d'"' -f4)

if [ -n "$STATION_ID" ]; then
    echo "Using station ID: $STATION_ID"
else
    echo -e "${YELLOW}⚠ WARNING: No stations found${NC}"
fi
echo ""

# 4. Product-Station Assignment
echo "=== PRODUCT-STATION ASSIGNMENT ==="
if [ -n "$STATION_ID" ]; then
    test_endpoint "Get station products" "GET" "/api/kds/stations/$STATION_ID/products" "" "200"

    # Get a product ID
    PRODUCTS_RESPONSE=$(curl -s "$BASE_URL/api/products?outletId=$OUTLET_ID" \
        -H "Authorization: Bearer $TOKEN")
    PRODUCT_ID=$(echo "$PRODUCTS_RESPONSE" | grep -o '"id":"[^"]*' | head -1 | cut -d'"' -f4)

    if [ -n "$PRODUCT_ID" ]; then
        echo "Using product ID: $PRODUCT_ID"
        test_endpoint "Assign products to station" "POST" "/api/kds/stations/$STATION_ID/products" \
            '{"productIds":["'$PRODUCT_ID'"]}' "200"
    else
        echo -e "${YELLOW}⚠ SKIP: No products found${NC}"
    fi
else
    echo -e "${YELLOW}⚠ SKIP: No station ID${NC}"
fi
echo ""

# 5. Order Endpoints
echo "=== ORDER ENDPOINTS ==="
test_endpoint "Get KDS orders (no filter)" "GET" "/api/kds/orders?outletId=$OUTLET_ID" "" "200"

if [ -n "$STATION_ID" ]; then
    # Get station name
    STATION_NAME=$(echo "$STATIONS_RESPONSE" | grep -A5 "\"id\":\"$STATION_ID\"" | grep -o '"name":"[^"]*' | cut -d'"' -f4)
    if [ -n "$STATION_NAME" ]; then
        test_endpoint "Get KDS orders (with station)" "GET" "/api/kds/orders?outletId=$OUTLET_ID&station=$STATION_NAME" "" "200"
    fi
fi

test_endpoint "Get allday summary" "GET" "/api/kds/allday?outletId=$OUTLET_ID" "" "200"
test_endpoint "Get KDS metrics" "GET" "/api/kds/metrics?outletId=$OUTLET_ID" "" "200"
echo ""

# 6. Create test order
echo "=== CREATE TEST ORDER ==="
echo -n "Creating test order ... "
if [ -n "$PRODUCT_ID" ] && [ -n "$STATION_ID" ]; then
    order_data='{
        "outletId":"'$OUTLET_ID'",
        "tableId":null,
        "orderType":"dine_in",
        "items":[{
            "productId":"'$PRODUCT_ID'",
            "productName":"Test Product",
            "quantity":2,
            "unitPrice":"100.00",
            "totalPrice":"200.00",
            "stationId":"'$STATION_ID'",
            "kdsStatus":"pending"
        }]
    }'

    order_response=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/orders" \
        -H "Authorization: Bearer $TOKEN" \
        -H "Content-Type: application/json" \
        -d "$order_data")

    http_code=$(echo "$order_response" | tail -n1)
    order_body=$(echo "$order_response" | head -n -1)
    ORDER_ID=$(echo "$order_body" | grep -o '"id":"[^"]*' | head -1 | cut -d'"' -f4)

    if [ "$http_code" = "201" ] || [ "$http_code" = "200" ]; then
        echo -e "${GREEN}✓ PASS${NC}"
        echo "Order ID: $ORDER_ID"
        PASS=$((PASS + 1))
    else
        echo -e "${RED}✗ FAIL${NC} (HTTP $http_code)"
        echo "Response: $order_body" | head -c 200
        FAIL=$((FAIL + 1))
    fi
else
    echo -e "${YELLOW}⚠ SKIP: Missing product or station${NC}"
fi
echo ""

# 7. Order item operations
echo "=== ORDER ITEM OPERATIONS ==="
if [ -n "$ORDER_ID" ]; then
    # Get order items
    ORDER_DETAILS=$(curl -s "$BASE_URL/api/orders/$ORDER_ID" \
        -H "Authorization: Bearer $TOKEN")
    ITEM_ID=$(echo "$ORDER_DETAILS" | grep -o '"id":"[^"]*' | sed -n '2p' | cut -d'"' -f4)

    if [ -n "$ITEM_ID" ]; then
        echo "Using item ID: $ITEM_ID"

        # Update item to in-progress
        test_endpoint "Update item to in-progress" "PATCH" \
            "/api/kds/orders/$ORDER_ID/items/$ITEM_ID" \
            '{"kdsStatus":"in-progress"}' "200"

        # Update item to ready
        test_endpoint "Update item to ready" "PATCH" \
            "/api/kds/orders/$ORDER_ID/items/$ITEM_ID" \
            '{"kdsStatus":"ready"}' "200"
    else
        echo -e "${YELLOW}⚠ SKIP: No item ID found${NC}"
    fi

    # Test bump
    if [ -n "$STATION_NAME" ]; then
        test_endpoint "Bump all items at station" "PATCH" \
            "/api/kds/orders/$ORDER_ID/bump?station=$STATION_NAME" "" "200"
    fi

    # Test recall
    test_endpoint "Recall order" "POST" \
        "/api/kds/orders/$ORDER_ID/recall" \
        '{}' "200"
else
    echo -e "${YELLOW}⚠ SKIP: No order created${NC}"
fi
echo ""

# 8. Socket.IO test
echo "=== SOCKET.IO TEST ==="
echo -n "Testing Socket.IO server ... "
socket_test=$(curl -s "http://localhost:7071/socket.io/?EIO=4&transport=polling")
if echo "$socket_test" | grep -q "sid"; then
    echo -e "${GREEN}✓ PASS${NC}"
    echo "Socket.IO is accessible"
    PASS=$((PASS + 1))
else
    echo -e "${RED}✗ FAIL${NC}"
    echo "Socket.IO may not be running"
    FAIL=$((FAIL + 1))
fi
echo ""

# Summary
echo "================================"
echo "TEST SUMMARY"
echo "================================"
echo -e "PASSED: ${GREEN}$PASS${NC}"
echo -e "FAILED: ${RED}$FAIL${NC}"
echo "TOTAL:  $((PASS + FAIL))"
echo ""

if [ $FAIL -eq 0 ]; then
    echo -e "${GREEN}✓ ALL TESTS PASSED${NC}"
    exit 0
else
    echo -e "${RED}✗ SOME TESTS FAILED${NC}"
    exit 1
fi
