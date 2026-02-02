import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// WebSocket service for real-time order updates to KDS.
/// In real app: Use web_socket_channel package with Azure SignalR.
class WebSocketService {
  final List<void Function(Map<String, dynamic>)> _listeners = [];
  Timer? _heartbeatTimer;
  bool _isConnected = false;

  String get connectionState => _isConnected ? 'Connected' : 'Disconnected';

  /// Connect to WebSocket server.
  Future<void> connect(String endpoint) async {
    // In real app:
    // _channel = WebSocketChannel.connect(Uri.parse(endpoint));
    // _channel.stream.listen(_onMessage, onError: _onError, onDone: _onDone);

    print('[WS] Connecting to $endpoint...');
    await Future.delayed(const Duration(milliseconds: 500));
    _isConnected = true;
    print('[WS] Connected!');

    // Start heartbeat
    _heartbeatTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      _sendPing();
    });

    // Simulate receiving orders for demo
    _simulateIncomingOrders();
  }

  /// Disconnect from WebSocket.
  void disconnect() {
    _heartbeatTimer?.cancel();
    _isConnected = false;
    print('[WS] Disconnected');
  }

  /// Add listener for incoming messages.
  void addListener(void Function(Map<String, dynamic>) listener) {
    _listeners.add(listener);
  }

  /// Remove listener.
  void removeListener(void Function(Map<String, dynamic>) listener) {
    _listeners.remove(listener);
  }

  /// Send message through WebSocket.
  void send(Map<String, dynamic> message) {
    if (!_isConnected) {
      print('[WS] Not connected, cannot send');
      return;
    }
    // In real app: _channel.sink.add(jsonEncode(message));
    print('[WS] Sending: $message');
  }

  /// Notify KDS of order status change.
  void notifyOrderStatusChange(String orderId, String status) {
    send({
      'type': 'ORDER_STATUS_CHANGE',
      'orderId': orderId,
      'status': status,
      'timestamp': DateTime.now().toIso8601String(),
    });
  }

  /// Request latest orders.
  void requestOrders() {
    send({'type': 'REQUEST_ORDERS'});
  }

  void _sendPing() {
    send({'type': 'PING'});
  }

  void _notifyListeners(Map<String, dynamic> message) {
    for (final listener in _listeners) {
      listener(message);
    }
  }

  /// Simulate incoming orders for demo purposes.
  void _simulateIncomingOrders() {
    Timer.periodic(const Duration(seconds: 15), (timer) {
      if (!_isConnected) {
        timer.cancel();
        return;
      }

      final fakeOrder = {
        'type': 'NEW_ORDER',
        'order': {
          'id': 'ORD-${DateTime.now().millisecondsSinceEpoch}',
          'table': 'T${(DateTime.now().second % 10) + 1}',
          'items': [
            {'name': 'Veg Burger', 'qty': 2},
            {'name': 'Cheese Fries', 'qty': 1},
          ],
          'placedAt': DateTime.now().toIso8601String(),
        },
      };

      print('[WS] Received: $fakeOrder');
      _notifyListeners(fakeOrder);
    });
  }
}

/// Provider for WebSocket service.
final webSocketProvider = Provider<WebSocketService>((ref) {
  final service = WebSocketService();
  ref.onDispose(() => service.disconnect());
  return service;
});

/// Provider for real-time connection state.
final wsConnectionStateProvider = StateProvider<bool>((ref) => false);
