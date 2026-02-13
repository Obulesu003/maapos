
// kds-test-runner.js
// Run with: node kds-test-runner.js

const assert = require('assert');

// --- Mock Reducer Logic (Copy-Pasted from useKdsReducer.ts for isolation test) ---
const initialState = {
  orders: [],
  recalledOrders: [],
  isLoading: true,
};

function kdsReducer(state, action) {
  switch (action.type) {
    case 'SET_ORDERS':
      return { ...state, orders: action.payload, isLoading: false };
    case 'ADD_ORDER':
      if (state.orders.some(o => o.id === action.payload.id)) return state;
      return { ...state, orders: [...state.orders, action.payload] };
    case 'UPDATE_ORDER':
      return { ...state, orders: state.orders.map(o => (o.id === action.payload.id ? action.payload : o)) };
    case 'UPDATE_ITEM_STATUS':
      return {
        ...state,
        orders: state.orders.map(order => {
          if (order.id !== action.payload.orderId) return order;
          return {
            ...order,
            items: order.items.map(item =>
              item.id === action.payload.itemId ? { ...item, status: action.payload.status } : item
            ),
          };
        }),
      };
    case 'REMOVE_ORDER':
      return { ...state, orders: state.orders.filter(o => o.id !== action.payload.orderId) };
    default:
      return state;
  }
}

// --- Tests ---

console.log('🧪 Starting KDS Logic Tests...');

// Test 1: Add Order
{
    let state = initialState;
    const newOrder = { id: 'o1', items: [] };
    state = kdsReducer(state, { type: 'ADD_ORDER', payload: newOrder });
    assert.strictEqual(state.orders.length, 1, 'Order should be added');
    assert.strictEqual(state.orders[0].id, 'o1', 'Order ID should match');
    console.log('✅ Test 1 Passed: Add Order');
}

// Test 2: Idempotency (Duplicate Add)
{
    let state = { ...initialState, orders: [{ id: 'o1' }] };
    state = kdsReducer(state, { type: 'ADD_ORDER', payload: { id: 'o1' } });
    assert.strictEqual(state.orders.length, 1, 'Duplicate order should not be added');
    console.log('✅ Test 2 Passed: Idempotency');
}

// Test 3: Update Item Status
{
    let state = { 
        ...initialState, 
        orders: [{ id: 'o1', items: [{ id: 'i1', status: 'pending' }] }] 
    };
    state = kdsReducer(state, { 
        type: 'UPDATE_ITEM_STATUS', 
        payload: { orderId: 'o1', itemId: 'i1', status: 'ready' } 
    });
    assert.strictEqual(state.orders[0].items[0].status, 'ready', 'Item status should update to ready');
    console.log('✅ Test 3 Passed: Update Item Status');
}

// Test 4: Remove Order
{
    let state = { ...initialState, orders: [{ id: 'o1' }] };
    state = kdsReducer(state, { type: 'REMOVE_ORDER', payload: { orderId: 'o1' } });
    assert.strictEqual(state.orders.length, 0, 'Order should be removed');
    console.log('✅ Test 4 Passed: Remove Order');
}

// Test 5: Update Order (Full Replacement)
{
    let state = { ...initialState, orders: [{ id: 'o1', status: 'active' }] };
    const updatedOrder = { id: 'o1', status: 'served' };
    state = kdsReducer(state, { type: 'UPDATE_ORDER', payload: updatedOrder });
    assert.strictEqual(state.orders[0].status, 'served', 'Order object should be replaced');
    console.log('✅ Test 5 Passed: Update Order');
}

console.log('🎉 All KDS Logic Tests Passed!');
