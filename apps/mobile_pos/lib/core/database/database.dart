import 'dart:io';
import 'package:drift/drift.dart';
import 'package:drift/native.dart';
import 'package:path_provider/path_provider.dart';
import 'package:path/path.dart' as p;
import 'tables.dart';
import 'daos/customers_dao.dart';

part 'database.g.dart';

/// Main Drift database for offline-first POS.
@DriftDatabase(tables: [
  Orders,
  OrderItems,
  Products,
  Categories,
  Customers,
  Ingredients,
  Recipes,
  Staff,
  SyncQueue,
  AuditLogs,
  Shifts,
  OutletSettings,
], daos: [
  CustomersDao,
])
class AppDatabase extends _$AppDatabase {
  AppDatabase() : super(_openConnection());

  @override
  int get schemaVersion => 1;

  // ============================================
  // ORDER OPERATIONS
  // ============================================

  /// Place a full order with items and update inventory.
  Future<void> placeOrder(OrdersCompanion order, List<OrderItemsCompanion> items) async {
    return transaction(() async {
      // 1. Insert Order
      final orderId = await into(orders).insert(order);
      
      // 2. Insert Items & Update Inventory
      for (final item in items) {
        await into(orderItems).insert(item);
        
        // 3. Inventory Deduction (Recipe-based)
        final productId = item.productId.value;
        final qtySold = item.quantity.value;
        
        // Find Recipe
        final recipeItems = await (select(recipes)..where((r) => r.productId.equals(productId))).get();
        for (final recipe in recipeItems) {
           final deduction = recipe.quantity * qtySold;
           await deductStock(recipe.ingredientId, deduction);
        }
      }
    });
  }

  /// Insert a new order (Internal/Legacy).
  Future<int> insertOrder(OrdersCompanion order) async {
    return await into(orders).insert(order);
  }

  /// Get all pending (unsynced) orders.
  Future<List<Order>> getPendingOrders() async {
    return await (select(orders)
          ..where((o) => o.syncStatus.equals('pending')))
        .get();
  }

  /// Mark order as synced.
  Future<void> markOrderSynced(String orderId) async {
    await (update(orders)..where((o) => o.orderId.equals(orderId)))
        .write(const OrdersCompanion(syncStatus: Value('synced')));
  }

  /// Get orders for today.
  Future<List<Order>> getTodayOrders() async {
    final today = DateTime.now();
    final startOfDay = DateTime(today.year, today.month, today.day);
    return await (select(orders)
          ..where((o) => o.createdAt.isBiggerOrEqualValue(startOfDay)))
        .get();
  }

  // ============================================
  // PRODUCT OPERATIONS
  // ============================================

  /// Get all products.
  Future<List<Product>> getAllProducts() => select(products).get();

  /// Get products by category.
  Future<List<Product>> getProductsByCategory(String categoryId) async {
    return await (select(products)
          ..where((p) => p.categoryId.equals(categoryId))
          ..orderBy([(p) => OrderingTerm.asc(p.sortOrder)]))
        .get();
  }

  /// Update product availability.
  Future<void> setProductAvailability(String productId, bool available) async {
    await (update(products)..where((p) => p.productId.equals(productId)))
        .write(ProductsCompanion(isAvailable: Value(available)));
  }

  // ============================================
  // CUSTOMER OPERATIONS
  // ============================================

  /// Find customer by phone.
  Future<Customer?> findCustomerByPhone(String phone) async {
    return await (select(customers)..where((c) => c.phone.equals(phone)))
        .getSingleOrNull();
  }

  /// Add loyalty points.
  Future<void> addLoyaltyPoints(String customerId, int points) async {
    final customer = await (select(customers)
          ..where((c) => c.customerId.equals(customerId)))
        .getSingle();
    await (update(customers)..where((c) => c.customerId.equals(customerId)))
        .write(CustomersCompanion(
      loyaltyPoints: Value(customer.loyaltyPoints + points),
      totalVisits: Value(customer.totalVisits + 1),
    ));
  }

  // ============================================
  // INVENTORY OPERATIONS
  // ============================================

  /// Deduct stock for ingredient.
  Future<void> deductStock(String ingredientId, double quantity) async {
    final ingredient = await (select(ingredients)
          ..where((i) => i.ingredientId.equals(ingredientId)))
        .getSingle();
    await (update(ingredients)..where((i) => i.ingredientId.equals(ingredientId)))
        .write(IngredientsCompanion(
      currentStock: Value(ingredient.currentStock - quantity),
      syncStatus: Value('dirty'),
    ));
  }

  /// Get low stock items.
  Future<List<Ingredient>> getLowStockItems() async {
    return await customSelect(
      'SELECT * FROM ingredients WHERE current_stock <= min_stock',
      readsFrom: {ingredients},
    ).map((row) => Ingredient(
      id: row.read<int>('id'),
      ingredientId: row.read<String>('ingredient_id'),
      name: row.read<String>('name'),
      category: row.read<String>('category'),
      currentStock: row.read<double>('current_stock'),
      minStock: row.read<double>('min_stock'),
      unit: row.read<String>('unit'),
      costPerUnit: row.read<double>('cost_per_unit'),
      syncStatus: row.read<String>('sync_status'),
    )).get();
  }

  // ============================================
  // SYNC QUEUE OPERATIONS
  // ============================================

  /// Add item to sync queue.
  Future<void> addToSyncQueue({
    required String entityType,
    required String entityId,
    required String operation,
    required String payload,
  }) async {
    await into(syncQueue).insert(SyncQueueCompanion.insert(
      entityType: entityType,
      entityId: entityId,
      operation: operation,
      payload: payload,
    ));
  }

  /// Get pending sync items.
  Future<List<SyncQueueData>> getPendingSyncItems() async {
    return await (select(syncQueue)
          ..where((s) => s.status.equals('pending'))
          ..orderBy([(s) => OrderingTerm.asc(s.createdAt)])
          ..limit(50))
        .get();
  }

  /// Mark sync item as completed.
  Future<void> markSyncCompleted(int id) async {
    await (update(syncQueue)..where((s) => s.id.equals(id)))
        .write(const SyncQueueCompanion(status: Value('completed')));
  }

  /// Increment retry count.
  Future<void> incrementRetryCount(int id, String error) async {
    final item = await (select(syncQueue)..where((s) => s.id.equals(id))).getSingle();
    await (update(syncQueue)..where((s) => s.id.equals(id))).write(SyncQueueCompanion(
      retryCount: Value(item.retryCount + 1),
      errorMessage: Value(error),
      status: Value(item.retryCount >= 3 ? 'failed' : 'pending'),
    ));
  }

  /// Get sync queue stats.
  Future<Map<String, int>> getSyncStats() async {
    final pending = await (select(syncQueue)..where((s) => s.status.equals('pending'))).get();
    final failed = await (select(syncQueue)..where((s) => s.status.equals('failed'))).get();
    return {
      'pending': pending.length,
      'failed': failed.length,
    };
  }

  // ============================================
  // AUDIT LOG OPERATIONS
  // ============================================

  /// Log an action.
  Future<void> logAction({
    required String action,
    required String entityType,
    required String entityId,
    required String staffId,
    String? details,
  }) async {
    await into(auditLogs).insert(AuditLogsCompanion.insert(
      action: action,
      entityType: entityType,
      entityId: entityId,
      staffId: staffId,
      details: Value(details),
    ));
  }

  // ============================================
  // OUTLET SETTINGS OPERATIONS
  // ============================================

  /// Get outlet settings (single row).
  Future<OutletSettingsData?> getOutletSettings() async {
    return await select(outletSettings).getSingleOrNull();
  }

  /// Save or update outlet settings.
  Future<void> saveOutletSettings(OutletSettingsCompanion settings) async {
    // Upsert logic for single row (usually ID=1 or matches outletId)
    // We'll use a transaction to ensure only one row exists or just upsert by ID
    await into(outletSettings).insertOnConflictUpdate(settings);
  }
}


/// Open database connection.
LazyDatabase _openConnection() {
  return LazyDatabase(() async {
    final dbFolder = await getApplicationDocumentsDirectory();
    final file = File(p.join(dbFolder.path, 'maa_pos.sqlite'));
    return NativeDatabase.createInBackground(file);
  });
}
