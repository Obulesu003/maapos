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
  // Guest / customer details
  guestName?: string;
  guestPhone?: string;
  orderType?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  totalAmount?: number;
  notes?: string;
  deliveryAddress?: string;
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
    case 'SET_ORDERS': {
      // Preserve optimistic item statuses: if a local item was bumped/served
      // but the server still returns an older status, keep the local status.
      const prevMap = new Map<string, Map<string, string>>();
      for (const order of state.orders) {
        const itemMap = new Map<string, string>();
        for (const item of order.items) {
          itemMap.set(item.id, item.status);
        }
        prevMap.set(order.id, itemMap);
      }

      const merged = action.payload.map(order => {
        const prevItems = prevMap.get(order.id);
        if (!prevItems) return order;

        return {
          ...order,
          items: order.items.map(item => {
            const prevStatus = prevItems.get(item.id);
            if (!prevStatus) return item;
            // If local status is further along the pipeline, keep it
            const rank: Record<string, number> = { pending: 0, preparing: 1, ready: 2, served: 3, bumped: 4 };
            if ((rank[prevStatus] ?? -1) > (rank[item.status] ?? -1)) {
              return { ...item, status: prevStatus as any };
            }
            return item;
          }),
        };
      });

      return { ...state, orders: merged, loading: false };
    }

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
