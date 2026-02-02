import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/local_order.dart';

/// Enhanced sync service with background sync capabilities.
class BackgroundSyncService {
  final Ref ref;
  Timer? _syncTimer;
  bool _isSyncing = false;

  BackgroundSyncService(this.ref);

  /// Start periodic background sync (every 30 seconds when online).
  void startBackgroundSync() {
    _syncTimer?.cancel();
    _syncTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      _attemptSync();
    });
    print('[SYNC] Background sync started');
  }

  /// Stop background sync.
  void stopBackgroundSync() {
    _syncTimer?.cancel();
    _syncTimer = null;
    print('[SYNC] Background sync stopped');
  }

  /// Attempt to sync pending orders.
  Future<void> _attemptSync() async {
    if (_isSyncing) return;
    _isSyncing = true;

    try {
      final localOrders = ref.read(localOrdersProvider.notifier);
      final pendingOrders = localOrders.getPendingOrders();

      if (pendingOrders.isEmpty) {
        print('[SYNC] No pending orders to sync');
        return;
      }

      print('[SYNC] Syncing ${pendingOrders.length} orders...');

      for (final order in pendingOrders) {
        try {
          // Simulate API call
          await Future.delayed(const Duration(milliseconds: 500));
          
          // In real app: Call Azure function to save order
          // await http.post('https://your-api.azurewebsites.net/api/orders', body: order.toJson());
          
          localOrders.markSynced(order.id);
          print('[SYNC] Order ${order.id} synced successfully');
        } catch (e) {
          localOrders.markFailed(order.id);
          print('[SYNC] Order ${order.id} sync failed: $e');
        }
      }
    } finally {
      _isSyncing = false;
    }
  }

  /// Force immediate sync (used when coming back online).
  Future<void> forceSync() async {
    await _attemptSync();
  }

  /// Cleanup old synced orders.
  void cleanup() {
    ref.read(localOrdersProvider.notifier).clearOldSyncedOrders();
  }
}

/// Provider for BackgroundSyncService.
final backgroundSyncServiceProvider = Provider<BackgroundSyncService>((ref) {
  return BackgroundSyncService(ref);
});
