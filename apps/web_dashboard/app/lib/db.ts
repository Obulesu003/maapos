import Dexie, { type Table } from 'dexie';

// ==========================================
// IndexedDB Schema for MAA POS
// ==========================================

export interface CartEntry {
  id?: number;
  outletId: string;
  items: string; // JSON-serialized CartItem[]
  orderType: string;
  selectedTableId: string | null;
  selectedTableJson: string | null; // JSON-serialized Table object
  selectedCustomerId: string | null;
  selectedCustomerJson: string | null; // JSON-serialized Customer object
  discount: string | null; // JSON-serialized discount object
  isNightTime: boolean;
  savedAt: Date;
}

export interface OfflineOrder {
  id?: number;
  tempId: string;
  outletId: string;
  orderJson: string; // JSON-serialized CreateOrderRequest
  status: 'pending' | 'syncing' | 'synced' | 'failed';
  createdAt: Date;
  retries: number;
  lastError?: string;
}

export interface CachedProduct {
  id: string;
  categoryId: string;
  dataJson: string; // JSON-serialized Product
  cachedAt: Date;
}

export interface SessionEntry {
  id?: number;
  key: string; // e.g. 'current_user', 'current_outlet'
  valueJson: string;
  updatedAt: Date;
}

class MaaPosDB extends Dexie {
  cart!: Table<CartEntry>;
  offlineOrders!: Table<OfflineOrder>;
  productCache!: Table<CachedProduct>;
  sessions!: Table<SessionEntry>;

  constructor() {
    super('maa-pos');
    this.version(1).stores({
      cart: '++id, outletId',
      offlineOrders: '++id, tempId, status, createdAt',
      productCache: 'id, categoryId',
      sessions: '++id, &key',
    });
  }
}

export const db = new MaaPosDB();
