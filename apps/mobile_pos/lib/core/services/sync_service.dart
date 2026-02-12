import 'dart:async';
import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import '../database/database.dart';

/// Service for syncing local data with cloud.
class SyncService {
  final AppDatabase db;
  Timer? _syncTimer;
  bool _isSyncing = false;

  SyncService(this.db);

  /// Start periodic sync (every 30 seconds when online).
  void startPeriodicSync() {
    _syncTimer = Timer.periodic(const Duration(seconds: 30), (_) async {
      final connectivity = await Connectivity().checkConnectivity();
      if (connectivity != ConnectivityResult.none) {
        await syncPendingItems();
        await _pullRemoteChanges(); // Add Pull Logic
      }
    });
    print('[SYNC] Periodic sync started');
  }

  /// Stop periodic sync.
  void stopPeriodicSync() {
    _syncTimer?.cancel();
    print('[SYNC] Periodic sync stopped');
  }

  /// Sync all pending items.
  Future<SyncResult> syncPendingItems() async {
    if (_isSyncing) {
      return SyncResult(synced: 0, failed: 0, message: 'Sync already in progress');
    }

    _isSyncing = true;
    int synced = 0;
    int failed = 0;

    try {
      final items = await db.getPendingSyncItems();
      if (items.isNotEmpty) {
        print('[SYNC] Syncing ${items.length} pending items...');
      }

      for (final item in items) {
        try {
          await _syncItem(item);
          await db.markSyncCompleted(item.id);
          synced++;
        } catch (e) {
          await db.incrementRetryCount(item.id, e.toString());
          failed++;
          print('[SYNC] Failed to sync ${item.entityType}/${item.entityId}: $e');
        }
      }

      // Also sync any dirty orders
      await _syncDirtyOrders();

      if (synced > 0 || failed > 0) {
        print('[SYNC] Completed: $synced synced, $failed failed');
      }
      return SyncResult(synced: synced, failed: failed);
    } finally {
      _isSyncing = false;
    }
  }

  /// Sync a single queue item.
  Future<void> _syncItem(SyncQueueData item) async {
    // In real app: Make API call to cloud backend
    final payload = jsonDecode(item.payload);
    
    switch (item.entityType) {
      case 'order':
        await _syncOrder(item.entityId, item.operation, payload);
        break;
      case 'customer':
        await _syncCustomer(item.entityId, item.operation, payload);
        break;
      case 'ingredient':
        await _syncIngredient(item.entityId, item.operation, payload);
        break;
      case 'outlet_settings':
        await _syncOutletSettings(item.entityId, item.operation, payload);
        break;
      default:
        print('[SYNC] Unknown entity type: ${item.entityType}');
    }
  }

  Future<void> _syncOrder(String orderId, String operation, Map<String, dynamic> payload) async {
    // print('[SYNC] Syncing order $orderId ($operation)');
    // Simulate API call
    await Future.delayed(const Duration(milliseconds: 100));
  }

  Future<void> _syncCustomer(String customerId, String operation, Map<String, dynamic> payload) async {
    // print('[SYNC] Syncing customer $customerId ($operation)');
    await Future.delayed(const Duration(milliseconds: 100));
  }

  Future<void> _syncIngredient(String ingredientId, String operation, Map<String, dynamic> payload) async {
    // print('[SYNC] Syncing ingredient $ingredientId ($operation)');
    await Future.delayed(const Duration(milliseconds: 100));
  }

  Future<void> _syncOutletSettings(String settingsId, String operation, Map<String, dynamic> payload) async {
    print('[SYNC] Pushing outlet settings update...');
    // In real app: supabase.from('outlet_settings').upsert(...)
    await Future.delayed(const Duration(milliseconds: 200));
  }

  /// Pull remote changes (Settings, Menu, etc.)
  Future<void> _pullRemoteChanges() async {
    // print('[SYNC] Pulling remote changes...');
    
    // Simulate fetching latest settings from Supabase
    // final remoteSettings = await supabase.from('outlet_settings').select().single();
    // if (remoteSettings.updated_at > localSettings.updated_at) {
    //   await db.saveOutletSettings(...);
    // }
  }

  Future<void> _syncDirtyOrders() async {
    final pendingOrders = await db.getPendingOrders();
    for (final order in pendingOrders) {
      try {
        // Simulate API call
        await Future.delayed(const Duration(milliseconds: 50));
        await db.markOrderSynced(order.orderId);
        // print('[SYNC] Order ${order.orderId} synced');
      } catch (e) {
        print('[SYNC] Failed to sync order ${order.orderId}: $e');
      }
    }
  }

  /// Queue an entity for sync.
  Future<void> queueForSync({
    required String entityType,
    required String entityId,
    required String operation,
    required Map<String, dynamic> data,
  }) async {
    await db.addToSyncQueue(
      entityType: entityType,
      entityId: entityId,
      operation: operation,
      payload: jsonEncode(data),
    );
    print('[SYNC] Queued $entityType/$entityId for sync');
  }

  /// Get current sync status.
  Future<SyncStatus> getStatus() async {
    final stats = await db.getSyncStats();
    final connectivity = await Connectivity().checkConnectivity();
    return SyncStatus(
      pendingCount: stats['pending'] ?? 0,
      failedCount: stats['failed'] ?? 0,
      isOnline: connectivity != ConnectivityResult.none,
      lastSync: DateTime.now(), // In real app: Store and retrieve
    );
  }

  /// Force immediate sync.
  Future<SyncResult> forceSync() async {
    print('[SYNC] Force sync triggered');
    return await syncPendingItems();
  }

  /// Clear failed items (after manual resolution).
  Future<void> clearFailedItems() async {
    // In real app: Delete or reset failed items
    print('[SYNC] Clearing failed items');
  }
}

class SyncResult {
  final int synced;
  final int failed;
  final String? message;

  SyncResult({required this.synced, required this.failed, this.message});
}

class SyncStatus {
  final int pendingCount;
  final int failedCount;
  final bool isOnline;
  final DateTime lastSync;

  SyncStatus({
    required this.pendingCount,
    required this.failedCount,
    required this.isOnline,
    required this.lastSync,
  });

  bool get hasPending => pendingCount > 0;
  bool get hasFailed => failedCount > 0;
}

/// Provider for sync service.
final syncServiceProvider = Provider<SyncService>((ref) {
  // In real app: Get database from provider
  throw UnimplementedError('Database provider not initialized');
});

/// Provider for sync status.
final syncStatusProvider = FutureProvider<SyncStatus>((ref) async {
  final service = ref.watch(syncServiceProvider);
  return await service.getStatus();
});
