import { useReducer } from 'react';

export interface KdsOrderItem {
  id: string;
  productName: string;
  quantity: number;
  modifiers?: any[];
  notes?: string;
  station: string;
  status: 'pending' | 'preparing' | 'ready' | 'served' | 'bumped';
}

export interface KdsOrder {
  id: string;
  orderNumber: number;
  tableNumber?: string;
  items: KdsOrderItem[];
  createdAt: string;
  status: string;
  priority: 'normal' | 'medium' | 'high';
}

export interface KdsState {
  orders: KdsOrder[];
  recalledOrders: KdsOrder[];
  loading: boolean;
}

export type KdsAction =
  | { type: 'SET_ORDERS'; payload: KdsOrder[] }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'UPDATE_ITEM_STATUS'; payload: { orderId: string; itemId: string; status: string } }
  | { type: 'REMOVE_ORDER'; payload: { orderId: string } }
  | { type: 'SET_RECALLED_ORDERS'; payload: KdsOrder[] }
  | { type: 'RECALL_ORDER'; payload: { orderId: string } }
  | { type: 'UNDO_RECALL'; payload: { orderId: string } };

export type KdsDispatch = (action: KdsAction) => void;

function kdsReducer(state: KdsState, action: KdsAction): KdsState {
  switch (action.type) {
    case 'SET_ORDERS':
      return { ...state, orders: action.payload, loading: false };

    case 'SET_LOADING':
      return { ...state, loading: action.payload };

    case 'UPDATE_ITEM_STATUS':
      return {
        ...state,
        orders: state.orders.map(order =>
          order.id === action.payload.orderId
            ? {
                ...order,
                items: order.items.map(item =>
                  item.id === action.payload.itemId
                    ? { ...item, status: action.payload.status as any }
                    : item
                ),
              }
            : order
        ),
      };

    case 'REMOVE_ORDER':
      return {
        ...state,
        orders: state.orders.filter(order => order.id !== action.payload.orderId),
      };

    case 'SET_RECALLED_ORDERS':
      return { ...state, recalledOrders: action.payload };

    case 'RECALL_ORDER': {
      const recalled = state.recalledOrders.find(o => o.id === action.payload.orderId);
      if (recalled) {
        // Reset all item statuses to 'pending' for the recalled order
        const resetOrder: KdsOrder = {
          ...recalled,
          status: 'preparing',
          items: recalled.items.map(item => ({ ...item, status: 'pending' as const })),
        };
        return {
          ...state,
          orders: [...state.orders, resetOrder],
          recalledOrders: state.recalledOrders.filter(o => o.id !== action.payload.orderId),
        };
      }
      return state;
    }

    case 'UNDO_RECALL': {
      const undone = state.orders.find(o => o.id === action.payload.orderId);
      if (undone) {
        return {
          ...state,
          orders: state.orders.filter(o => o.id !== action.payload.orderId),
          recalledOrders: [...state.recalledOrders, undone],
        };
      }
      return state;
    }

    default:
      return state;
  }
}

export function useKdsReducer(): [KdsState, KdsDispatch] {
  const [state, dispatch] = useReducer(kdsReducer, {
    orders: [],
    recalledOrders: [],
    loading: true,
  });

  return [state, dispatch];
}
