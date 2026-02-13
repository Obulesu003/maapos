'use client';

import { useReducer } from 'react';
import type { KdsOrder, KdsOrderItem } from './kds-types';

// Action types
type KdsAction =
  | { type: 'SET_ORDERS'; payload: KdsOrder[] }
  | { type: 'ADD_ORDER'; payload: KdsOrder }
  | { type: 'UPDATE_ORDER'; payload: KdsOrder }
  | { type: 'UPDATE_ITEM_STATUS'; payload: { orderId: string; itemId: string; status: KdsOrderItem['status'] } }
  | { type: 'REMOVE_ORDER'; payload: { orderId: string } }
  | { type: 'RECALL_ORDER'; payload: { orderId: string } }
  | { type: 'SET_RECALLED_ORDERS'; payload: KdsOrder[] }
  | { type: 'SET_LOADING'; payload: boolean };

export interface KdsState {
  orders: KdsOrder[];
  recalledOrders: KdsOrder[];
  isLoading: boolean;
}

const initialState: KdsState = {
  orders: [],
  recalledOrders: [],
  isLoading: true,
};

function kdsReducer(state: KdsState, action: KdsAction): KdsState {
  switch (action.type) {
    case 'SET_ORDERS':
      return { ...state, orders: action.payload, isLoading: false };

    case 'ADD_ORDER': {
      // Avoid duplicates
      if (state.orders.some(o => o.id === action.payload.id)) {
        return state;
      }
      return { ...state, orders: [...state.orders, action.payload] };
    }

    case 'UPDATE_ORDER': {
      const updated = action.payload;
      return {
        ...state,
        orders: state.orders.map(o => (o.id === updated.id ? updated : o)),
      };
    }

    case 'UPDATE_ITEM_STATUS': {
      const { orderId, itemId, status } = action.payload;
      return {
        ...state,
        orders: state.orders.map(order => {
          if (order.id !== orderId) return order;
          return {
            ...order,
            items: order.items.map(item =>
              item.id === itemId ? { ...item, status } : item
            ),
          };
        }),
      };
    }

    case 'REMOVE_ORDER': {
      const removed = state.orders.find(o => o.id === action.payload.orderId);
      return {
        ...state,
        orders: state.orders.filter(o => o.id !== action.payload.orderId),
        recalledOrders: removed
          ? [removed, ...state.recalledOrders].slice(0, 20)
          : state.recalledOrders,
      };
    }

    case 'RECALL_ORDER': {
      const recalled = state.recalledOrders.find(o => o.id === action.payload.orderId);
      if (!recalled) return state;
      return {
        ...state,
        orders: [...state.orders, recalled],
        recalledOrders: state.recalledOrders.filter(o => o.id !== action.payload.orderId),
      };
    }

    case 'SET_RECALLED_ORDERS':
      return { ...state, recalledOrders: action.payload };

    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };

    default:
      return state;
  }
}

export function useKdsReducer() {
  return useReducer(kdsReducer, initialState);
}

export type KdsDispatch = React.Dispatch<KdsAction>;
