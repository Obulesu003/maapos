import 'dart:async';
import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:dio/dio.dart';
import '../models/local_order.dart';

/// Aggregator platforms supported.
enum AggregatorPlatform {
  zomato,
  swiggy,
}

/// Aggregator order status.
enum AggregatorOrderStatus {
  pending,
  accepted,
  preparing,
  ready,
  pickedUp,
  delivered,
  cancelled,
}

/// Model for aggregator order.
class AggregatorOrder {
  final String id;
  final String externalId;
  final AggregatorPlatform platform;
  final String customerName;
  final String? customerPhone;
  final String deliveryAddress;
  final List<AggregatorOrderItem> items;
  final double subtotal;
  final double tax;
  final double total;
  final String paymentMethod;
  final bool isPrepaid;
  final DateTime placedAt;
  final DateTime? promisedTime;
  final AggregatorOrderStatus status;
  final RiderInfo? rider;

  AggregatorOrder({
    required this.id,
    required this.externalId,
    required this.platform,
    required this.customerName,
    this.customerPhone,
    required this.deliveryAddress,
    required this.items,
    required this.subtotal,
    required this.tax,
    required this.total,
    required this.paymentMethod,
    required this.isPrepaid,
    required this.placedAt,
    this.promisedTime,
    this.status = AggregatorOrderStatus.pending,
    this.rider,
  });

  int get ageMinutes => DateTime.now().difference(placedAt).inMinutes;
  
  String get platformDisplayName {
    switch (platform) {
      case AggregatorPlatform.zomato: return 'Zomato';
      case AggregatorPlatform.swiggy: return 'Swiggy';
    }
  }
}

class AggregatorOrderItem {
  final String id;
  final String name;
  final int quantity;
  final double price;
  final List<String> modifiers;
  final String? specialInstructions;

  AggregatorOrderItem({
    required this.id,
    required this.name,
    required this.quantity,
    required this.price,
    this.modifiers = const [],
    this.specialInstructions,
  });
}

class RiderInfo {
  final String name;
  final String phone;
  final String? photoUrl;
  final String? vehicleNumber;
  final int? etaMinutes;

  RiderInfo({
    required this.name,
    required this.phone,
    this.photoUrl,
    this.vehicleNumber,
    this.etaMinutes,
  });
}

/// Service for aggregator integration.
class AggregatorService {
  final Dio _dio;
  final String _baseUrl;

  AggregatorService({required String baseUrl}) 
    : _baseUrl = baseUrl,
      _dio = Dio(BaseOptions(
        baseUrl: baseUrl,
        connectTimeout: const Duration(seconds: 10),
        receiveTimeout: const Duration(seconds: 10),
      ));

  // ============================================
  // ORDER OPERATIONS
  // ============================================

  /// Accept an aggregator order.
  Future<void> acceptOrder(AggregatorPlatform platform, String orderId, {int prepTime = 20}) async {
    await _dio.post('/aggregator/${platform.name}/orders/$orderId/accept', data: {
      'preparation_time': prepTime,
    });
    print('[AGGREGATOR] Accepted ${platform.name} order: $orderId');
  }

  /// Reject an aggregator order.
  Future<void> rejectOrder(AggregatorPlatform platform, String orderId, String reason) async {
    await _dio.post('/aggregator/${platform.name}/orders/$orderId/reject', data: {
      'reason': reason,
    });
    print('[AGGREGATOR] Rejected ${platform.name} order: $orderId');
  }

  /// Mark order as ready for pickup.
  Future<void> markOrderReady(AggregatorPlatform platform, String orderId) async {
    await _dio.post('/aggregator/${platform.name}/orders/$orderId/ready');
    print('[AGGREGATOR] Marked ready: ${platform.name} order $orderId');
  }

  /// Mark order as picked up.
  Future<void> markOrderPickedUp(AggregatorPlatform platform, String orderId) async {
    await _dio.post('/aggregator/${platform.name}/orders/$orderId/picked-up');
    print('[AGGREGATOR] Marked picked up: ${platform.name} order $orderId');
  }

  /// Get rider location for order.
  Future<RiderInfo?> getRiderInfo(AggregatorPlatform platform, String orderId) async {
    final response = await _dio.get('/aggregator/${platform.name}/orders/$orderId/rider');
    if (response.data != null) {
      return RiderInfo(
        name: response.data['name'],
        phone: response.data['phone'],
        photoUrl: response.data['photo_url'],
        vehicleNumber: response.data['vehicle_number'],
        etaMinutes: response.data['eta_minutes'],
      );
    }
    return null;
  }

  // ============================================
  // MENU SYNC
  // ============================================

  /// Sync menu to aggregator.
  Future<void> syncMenu(AggregatorPlatform platform, Map<String, dynamic> menu) async {
    await _dio.put('/aggregator/${platform.name}/menu', data: menu);
    print('[AGGREGATOR] Menu synced to ${platform.name}');
  }

  /// Toggle item availability on aggregator.
  Future<void> toggleItemAvailability(AggregatorPlatform platform, String itemId, bool available) async {
    await _dio.patch('/aggregator/${platform.name}/menu/items/$itemId', data: {
      'available': available,
    });
    print('[AGGREGATOR] Item $itemId availability: $available on ${platform.name}');
  }

  /// Bulk update item availability (for low stock).
  Future<void> bulkToggleItems(AggregatorPlatform platform, Map<String, bool> items) async {
    await _dio.post('/aggregator/${platform.name}/menu/bulk-toggle', data: {
      'items': items,
    });
    print('[AGGREGATOR] Bulk toggle ${items.length} items on ${platform.name}');
  }

  // ============================================
  // RESTAURANT STATUS
  // ============================================

  /// Set restaurant online/offline status.
  Future<void> setOnlineStatus(AggregatorPlatform platform, bool online, {String? reason}) async {
    await _dio.patch('/aggregator/${platform.name}/restaurant/status', data: {
      'online': online,
      'offline_reason': reason,
    });
    print('[AGGREGATOR] ${platform.name} status: ${online ? 'ONLINE' : 'OFFLINE'}');
  }

  /// Get aggregator dashboard stats.
  Future<Map<String, dynamic>> getStats(AggregatorPlatform platform) async {
    final response = await _dio.get('/aggregator/${platform.name}/stats');
    return response.data;
  }
}

/// Provider for aggregator service.
final aggregatorServiceProvider = Provider<AggregatorService>((ref) {
  // Use environment variable or config for base URL
  return AggregatorService(baseUrl: 'https://maapos.azurewebsites.net/api');
});

/// Provider for aggregator orders.
final aggregatorOrdersProvider = StateNotifierProvider<AggregatorOrdersNotifier, List<AggregatorOrder>>((ref) {
  return AggregatorOrdersNotifier();
});

class AggregatorOrdersNotifier extends StateNotifier<List<AggregatorOrder>> {
  AggregatorOrdersNotifier() : super([]);

  /// Add new order from webhook.
  void addOrder(AggregatorOrder order) {
    state = [order, ...state];
    print('[AGGREGATOR] New order added: ${order.platform.name} - ${order.id}');
  }

  /// Update order status.
  void updateOrderStatus(String orderId, AggregatorOrderStatus status) {
    state = [
      for (final o in state)
        if (o.id == orderId)
          AggregatorOrder(
            id: o.id,
            externalId: o.externalId,
            platform: o.platform,
            customerName: o.customerName,
            customerPhone: o.customerPhone,
            deliveryAddress: o.deliveryAddress,
            items: o.items,
            subtotal: o.subtotal,
            tax: o.tax,
            total: o.total,
            paymentMethod: o.paymentMethod,
            isPrepaid: o.isPrepaid,
            placedAt: o.placedAt,
            promisedTime: o.promisedTime,
            status: status,
            rider: o.rider,
          )
        else o
    ];
  }

  /// Update rider info.
  void updateRiderInfo(String orderId, RiderInfo rider) {
    state = [
      for (final o in state)
        if (o.id == orderId)
          AggregatorOrder(
            id: o.id,
            externalId: o.externalId,
            platform: o.platform,
            customerName: o.customerName,
            customerPhone: o.customerPhone,
            deliveryAddress: o.deliveryAddress,
            items: o.items,
            subtotal: o.subtotal,
            tax: o.tax,
            total: o.total,
            paymentMethod: o.paymentMethod,
            isPrepaid: o.isPrepaid,
            placedAt: o.placedAt,
            promisedTime: o.promisedTime,
            status: o.status,
            rider: rider,
          )
        else o
    ];
  }

  /// Remove order (after completion).
  void removeOrder(String orderId) {
    state = state.where((o) => o.id != orderId).toList();
  }

  /// Get pending orders.
  List<AggregatorOrder> get pendingOrders =>
      state.where((o) => o.status == AggregatorOrderStatus.pending).toList();

  /// Get orders by platform.
  List<AggregatorOrder> getByPlatform(AggregatorPlatform platform) =>
      state.where((o) => o.platform == platform).toList();
}
