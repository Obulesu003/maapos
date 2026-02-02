import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Purchase Order model for inventory management.
class PurchaseOrder {
  final String id;
  final String supplierId;
  final String supplierName;
  final List<POItem> items;
  final POStatus status;
  final DateTime createdAt;
  final DateTime? receivedAt;
  final String? notes;
  final double totalAmount;

  PurchaseOrder({
    required this.id,
    required this.supplierId,
    required this.supplierName,
    required this.items,
    this.status = POStatus.draft,
    required this.createdAt,
    this.receivedAt,
    this.notes,
  }) : totalAmount = items.fold(0, (sum, item) => sum + item.total);

  PurchaseOrder copyWith({POStatus? status, DateTime? receivedAt}) {
    return PurchaseOrder(
      id: id,
      supplierId: supplierId,
      supplierName: supplierName,
      items: items,
      status: status ?? this.status,
      createdAt: createdAt,
      receivedAt: receivedAt ?? this.receivedAt,
      notes: notes,
    );
  }
}

class POItem {
  final String ingredientId;
  final String ingredientName;
  final double quantity;
  final String unit;
  final double unitPrice;

  POItem({
    required this.ingredientId,
    required this.ingredientName,
    required this.quantity,
    required this.unit,
    required this.unitPrice,
  });

  double get total => quantity * unitPrice;
}

enum POStatus {
  draft,
  sent,
  confirmed,
  received,
  cancelled,
}

/// Supplier model.
class Supplier {
  final String id;
  final String name;
  final String phone;
  final String? email;
  final String? address;
  final bool isActive;

  Supplier({
    required this.id,
    required this.name,
    required this.phone,
    this.email,
    this.address,
    this.isActive = true,
  });
}

/// Provider for suppliers.
final supplierProvider = StateNotifierProvider<SupplierNotifier, List<Supplier>>((ref) {
  return SupplierNotifier();
});

class SupplierNotifier extends StateNotifier<List<Supplier>> {
  SupplierNotifier() : super(_sampleSuppliers);

  static final _sampleSuppliers = [
    Supplier(id: 'sup-1', name: 'Metro Cash & Carry', phone: '9988776655'),
    Supplier(id: 'sup-2', name: 'D-Mart Wholesale', phone: '9988776656'),
    Supplier(id: 'sup-3', name: 'Local Sabzi Mandi', phone: '9988776657'),
  ];

  void addSupplier(Supplier supplier) {
    state = [...state, supplier];
  }
}

/// Provider for purchase orders.
final purchaseOrderProvider = StateNotifierProvider<PONotifier, List<PurchaseOrder>>((ref) {
  return PONotifier();
});

class PONotifier extends StateNotifier<List<PurchaseOrder>> {
  PONotifier() : super([]);

  /// Create new PO.
  void createPO(PurchaseOrder po) {
    state = [po, ...state];
  }

  /// Update PO status.
  void updateStatus(String poId, POStatus status) {
    state = [
      for (final po in state)
        if (po.id == poId) po.copyWith(
          status: status,
          receivedAt: status == POStatus.received ? DateTime.now() : null,
        ) else po
    ];
  }

  /// Get pending POs.
  List<PurchaseOrder> getPending() {
    return state.where((po) => po.status == POStatus.sent || po.status == POStatus.confirmed).toList();
  }
}
