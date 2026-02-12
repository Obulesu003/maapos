import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Represents a locally stored order for offline mode.
class LocalOrder {
  final String id;
  final String tableId;
  final List<OrderItem> items;
  final double totalAmount;
  final double? discountAmount;
  final String? customerId;
  final DateTime createdAt;
  final SyncStatus syncStatus;
  final String? paymentMethod;

  LocalOrder({
    required this.id,
    required this.tableId,
    required this.items,
    required this.totalAmount,
    this.discountAmount,
    this.customerId,
    required this.createdAt,
    this.syncStatus = SyncStatus.pending,
    this.paymentMethod,
  });

  LocalOrder copyWith({SyncStatus? syncStatus}) {
    return LocalOrder(
      id: id,
      tableId: tableId,
      items: items,
      totalAmount: totalAmount,
      discountAmount: discountAmount,
      customerId: customerId,
      createdAt: createdAt,
      syncStatus: syncStatus ?? this.syncStatus,
      paymentMethod: paymentMethod,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'tableId': tableId,
    'items': items.map((i) => i.toJson()).toList(),
    'totalAmount': totalAmount,
    'discountAmount': discountAmount,
    'customerId': customerId,
    'createdAt': createdAt.toIso8601String(),
    'syncStatus': syncStatus.name,
    'paymentMethod': paymentMethod,
  };
}

class OrderItem {
  final String productId;
  final String productName;
  final int quantity;
  final double price;
  final List<String>? modifiers;
  final String? notes;

  OrderItem({
    required this.productId,
    required this.productName,
    required this.quantity,
    required this.price,
    this.modifiers,
    this.notes,
  });

  Map<String, dynamic> toJson() => {
    'productId': productId,
    'productName': productName,
    'quantity': quantity,
    'price': price,
    'modifiers': modifiers,
    'notes': notes,
  };
}

enum SyncStatus {
  pending,  // Not yet synced to cloud
  syncing,  // Currently syncing
  synced,   // Successfully synced
  failed,   // Sync failed, will retry
}

/// Provider for local orders storage.
final localOrdersProvider = StateNotifierProvider<LocalOrdersNotifier, List<LocalOrder>>((ref) {
  return LocalOrdersNotifier();
});

class LocalOrdersNotifier extends StateNotifier<List<LocalOrder>> {
  LocalOrdersNotifier() : super([]);

  /// Add a new order to local storage.
  void addOrder(LocalOrder order) {
    state = [...state, order];
    // In real app: Also persist to SQLite/Drift
    print('[OFFLINE] Order ${order.id} saved locally');
  }

  /// Get all pending orders that need sync.
  List<LocalOrder> getPendingOrders() {
    return state.where((o) => o.syncStatus == SyncStatus.pending || o.syncStatus == SyncStatus.failed).toList();
  }

  /// Mark order as synced.
  void markSynced(String orderId) {
    state = [
      for (final o in state)
        if (o.id == orderId) o.copyWith(syncStatus: SyncStatus.synced) else o
    ];
  }

  /// Mark order as failed.
  void markFailed(String orderId) {
    state = [
      for (final o in state)
        if (o.id == orderId) o.copyWith(syncStatus: SyncStatus.failed) else o
    ];
  }

  /// Clear synced orders older than 7 days.
  void clearOldSyncedOrders() {
    final cutoff = DateTime.now().subtract(const Duration(days: 7));
    state = state.where((o) => 
      o.syncStatus != SyncStatus.synced || o.createdAt.isAfter(cutoff)
    ).toList();
  }
}
