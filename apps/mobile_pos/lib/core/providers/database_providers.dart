import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../database/database.dart';
import '../services/sync_service.dart';

/// Main database provider for the app.
final databaseProvider = Provider<AppDatabase>((ref) {
  final db = AppDatabase();
  ref.onDispose(() => db.close());
  return db;
});

/// Sync service provider with database dependency.
final syncServiceProvider = Provider<SyncService>((ref) {
  final db = ref.watch(databaseProvider);
  final service = SyncService(db);
  
  // Start periodic sync
  service.startPeriodicSync();
  ref.onDispose(() => service.stopPeriodicSync());
  
  return service;
});

/// Provider for sync status.
final syncStatusProvider = FutureProvider<SyncStatus>((ref) async {
  final service = ref.watch(syncServiceProvider);
  return await service.getStatus();
});

/// Provider for pending sync count (for badge/indicator).
final pendingSyncCountProvider = FutureProvider<int>((ref) async {
  final db = ref.watch(databaseProvider);
  final stats = await db.getSyncStats();
  return stats['pending'] ?? 0;
});

/// Provider for today's orders.
final todayOrdersProvider = FutureProvider<List<Order>>((ref) async {
  final db = ref.watch(databaseProvider);
  return await db.getTodayOrders();
});

/// Provider for low stock items.
final lowStockProvider = FutureProvider<List<Ingredient>>((ref) async {
  final db = ref.watch(databaseProvider);
  return await db.getLowStockItems();
});

/// Provider for all products.
final productsProvider = FutureProvider<List<Product>>((ref) async {
  final db = ref.watch(databaseProvider);
  return await db.getAllProducts();
});

/// Initialize database with sample data (run once on first app start).
Future<void> initializeSampleData(AppDatabase db) async {
  // Check if already initialized
  final existingProducts = await db.getAllProducts();
  if (existingProducts.isNotEmpty) return;

  print('[DB] Initializing sample data...');

  // Insert sample categories
  await db.into(db.categories).insert(CategoriesCompanion.insert(
    categoryId: 'cat-starters',
    name: 'Starters',
    sortOrder: const Value(1),
  ));
  await db.into(db.categories).insert(CategoriesCompanion.insert(
    categoryId: 'cat-mains',
    name: 'Main Course',
    sortOrder: const Value(2),
  ));
  await db.into(db.categories).insert(CategoriesCompanion.insert(
    categoryId: 'cat-beverages',
    name: 'Beverages',
    sortOrder: const Value(3),
  ));

  // Insert sample products
  await db.into(db.products).insert(ProductsCompanion.insert(
    productId: 'p1',
    name: 'Paneer Tikka',
    categoryId: 'cat-starters',
    price: 290,
    isVeg: const Value(true),
    kitchenStation: const Value('hot'),
  ));
  await db.into(db.products).insert(ProductsCompanion.insert(
    productId: 'p2',
    name: 'Butter Chicken',
    categoryId: 'cat-mains',
    price: 380,
    kitchenStation: const Value('hot'),
  ));
  await db.into(db.products).insert(ProductsCompanion.insert(
    productId: 'p3',
    name: 'Mango Shake',
    categoryId: 'cat-beverages',
    price: 150,
    isVeg: const Value(true),
    kitchenStation: const Value('bar'),
  ));

  // Insert sample ingredients
  await db.into(db.ingredients).insert(IngredientsCompanion.insert(
    ingredientId: 'i1',
    name: 'Paneer',
    category: 'Dairy',
    currentStock: 10,
    minStock: 5,
    unit: 'kg',
  ));
  await db.into(db.ingredients).insert(IngredientsCompanion.insert(
    ingredientId: 'i2',
    name: 'Chicken',
    category: 'Meat',
    currentStock: 8,
    minStock: 5,
    unit: 'kg',
  ));

  print('[DB] Sample data initialized');
}
