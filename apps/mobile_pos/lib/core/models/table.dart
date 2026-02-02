import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';

/// Table model with order association.
class RestaurantTable {
  final String id;
  final String name;
  final int capacity;
  final String section; // indoor, outdoor, terrace, bar
  TableStatus status;
  String? currentOrderId;
  DateTime? occupiedSince;

  RestaurantTable({
    required this.id,
    required this.name,
    required this.capacity,
    this.section = 'indoor',
    this.status = TableStatus.vacant,
    this.currentOrderId,
    this.occupiedSince,
  });

  RestaurantTable copyWith({
    TableStatus? status,
    String? currentOrderId,
    DateTime? occupiedSince,
  }) {
    return RestaurantTable(
      id: id,
      name: name,
      capacity: capacity,
      section: section,
      status: status ?? this.status,
      currentOrderId: currentOrderId ?? this.currentOrderId,
      occupiedSince: occupiedSince ?? this.occupiedSince,
    );
  }
}

enum TableStatus {
  vacant,
  occupied,
  billed,
  reserved,
}

/// Provider for table management.
final tableProvider = StateNotifierProvider<TableNotifier, List<RestaurantTable>>((ref) {
  return TableNotifier();
});

class TableNotifier extends StateNotifier<List<RestaurantTable>> {
  TableNotifier() : super(_sampleTables);

  static final _sampleTables = [
    RestaurantTable(id: 't1', name: 'T1', capacity: 2, section: 'indoor'),
    RestaurantTable(id: 't2', name: 'T2', capacity: 4, section: 'indoor'),
    RestaurantTable(id: 't3', name: 'T3', capacity: 4, section: 'indoor'),
    RestaurantTable(id: 't4', name: 'T4', capacity: 6, section: 'indoor'),
    RestaurantTable(id: 't5', name: 'T5', capacity: 2, section: 'outdoor'),
    RestaurantTable(id: 't6', name: 'T6', capacity: 4, section: 'outdoor'),
    RestaurantTable(id: 't7', name: 'T7', capacity: 8, section: 'terrace'),
    RestaurantTable(id: 't8', name: 'T8', capacity: 4, section: 'bar'),
  ];

  /// Occupy a table with an order.
  void occupyTable(String tableId, String orderId) {
    state = [
      for (final t in state)
        if (t.id == tableId)
          t.copyWith(
            status: TableStatus.occupied,
            currentOrderId: orderId,
            occupiedSince: DateTime.now(),
          )
        else t
    ];
  }

  /// Transfer order from one table to another.
  void transferOrder(String fromTableId, String toTableId) {
    final fromTable = state.firstWhere((t) => t.id == fromTableId);
    final orderId = fromTable.currentOrderId;
    final occupiedSince = fromTable.occupiedSince;

    if (orderId == null) return;

    state = [
      for (final t in state)
        if (t.id == fromTableId)
          t.copyWith(status: TableStatus.vacant, currentOrderId: null, occupiedSince: null)
        else if (t.id == toTableId)
          t.copyWith(status: TableStatus.occupied, currentOrderId: orderId, occupiedSince: occupiedSince)
        else t
    ];
    print('[TABLE] Transferred order $orderId from $fromTableId to $toTableId');
  }

  /// Mark table as billed.
  void markBilled(String tableId) {
    state = [
      for (final t in state)
        if (t.id == tableId) t.copyWith(status: TableStatus.billed) else t
    ];
  }

  /// Clear table (after payment).
  void clearTable(String tableId) {
    state = [
      for (final t in state)
        if (t.id == tableId)
          t.copyWith(status: TableStatus.vacant, currentOrderId: null, occupiedSince: null)
        else t
    ];
  }

  /// Merge tables (combine orders).
  void mergeTables(List<String> tableIds, String primaryTableId) {
    // In real app: Combine orders from all tables into primary
    print('[TABLE] Merging tables ${tableIds.join(', ')} into $primaryTableId');
    
    for (final id in tableIds) {
      if (id != primaryTableId) {
        state = [
          for (final t in state)
            if (t.id == id) t.copyWith(status: TableStatus.vacant, currentOrderId: null) else t
        ];
      }
    }
  }

  /// Get tables by section.
  List<RestaurantTable> getBySection(String section) {
    return state.where((t) => t.section == section).toList();
  }

  /// Get available sections.
  List<String> get sections => state.map((t) => t.section).toSet().toList();
}
