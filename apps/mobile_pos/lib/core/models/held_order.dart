import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'local_order.dart';

/// A held order that can be recalled later.
class HeldOrder {
  final String id;
  final String tableName;
  final String? customerName;
  final List<OrderItem> items;
  final double total;
  final DateTime heldAt;
  final String? notes;

  HeldOrder({
    required this.id,
    required this.tableName,
    this.customerName,
    required this.items,
    required this.total,
    required this.heldAt,
    this.notes,
  });
}

/// Provider for held orders.
final heldOrdersProvider = StateNotifierProvider<HeldOrdersNotifier, List<HeldOrder>>((ref) {
  return HeldOrdersNotifier();
});

class HeldOrdersNotifier extends StateNotifier<List<HeldOrder>> {
  HeldOrdersNotifier() : super([]);

  /// Hold current order.
  void holdOrder(HeldOrder order) {
    state = [...state, order];
    print('[HOLD] Order ${order.id} held for ${order.tableName}');
  }

  /// Recall a held order.
  HeldOrder? recallOrder(String orderId) {
    final order = state.firstWhere((o) => o.id == orderId, orElse: () => throw Exception('Not found'));
    state = state.where((o) => o.id != orderId).toList();
    print('[RECALL] Order ${order.id} recalled');
    return order;
  }

  /// Get orders for a specific table.
  List<HeldOrder> getForTable(String tableName) {
    return state.where((o) => o.tableName == tableName).toList();
  }

  /// Clear old held orders (older than 24 hours).
  void clearOld() {
    final cutoff = DateTime.now().subtract(const Duration(hours: 24));
    state = state.where((o) => o.heldAt.isAfter(cutoff)).toList();
  }
}
