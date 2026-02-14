export interface KdsOrderItem {
  id: string;
  productName: string;
  quantity: number;
  modifiers?: string[];
  notes?: string;
  station: string;
  status: 'pending' | 'preparing' | 'ready' | 'bumped' | 'served';
}

export interface KdsOrder {
  id: string;
  orderNumber: number;
  tableNumber?: string;
  items: KdsOrderItem[];
  createdAt: string;
  priority: 'normal' | 'rush';
  status: 'active' | 'ready' | 'completed' | 'served' | 'cancelled'; // Added for tracking
}

export const KDS_EVENTS = {
  NEW_ORDER: 'kds:new_order',
  ITEM_UPDATE: 'kds:item_update',
  ORDER_COMPLETE: 'kds:order_complete',
  ORDER_CANCEL: 'kds:order_cancel',
  STATION_UPDATE: 'kds:station_update',
} as const;

export type KdsEventType = (typeof KDS_EVENTS)[keyof typeof KDS_EVENTS];
