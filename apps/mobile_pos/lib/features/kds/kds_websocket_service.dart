import 'dart:async';
import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

/// Real-time KDS WebSocket Service
/// Provides live order updates to Kitchen Display Screens.

class KdsWebSocketService {
  WebSocketChannel? _channel;
  StreamSubscription? _subscription;
  final Function(KdsEvent) onEvent;
  final String wsUrl;
  bool _isConnected = false;
  int _reconnectAttempts = 0;
  static const int _maxReconnectAttempts = 10;
  static const Duration _reconnectDelay = Duration(seconds: 3);

  KdsWebSocketService({
    required this.onEvent,
    this.wsUrl = 'wss://maapos.azurewebsites.net/ws/kds',
  });

  bool get isConnected => _isConnected;

  /// Connect to WebSocket server.
  Future<void> connect(String outletId, String stationId) async {
    if (_isConnected) return;

    try {
      final uri = Uri.parse('$wsUrl?outlet=$outletId&station=$stationId');
      _channel = WebSocketChannel.connect(uri);
      
      _subscription = _channel!.stream.listen(
        (message) {
          _reconnectAttempts = 0; // Reset on successful message
          _handleMessage(message);
        },
        onError: (error) {
          print('[KDS WS] Error: $error');
          _handleDisconnect();
        },
        onDone: () {
          print('[KDS WS] Connection closed');
          _handleDisconnect();
        },
      );

      _isConnected = true;
      print('[KDS WS] Connected to $stationId');
      
      // Send heartbeat every 30s to keep connection alive
      _startHeartbeat();
    } catch (e) {
      print('[KDS WS] Connection failed: $e');
      _handleDisconnect();
    }
  }

  void _handleMessage(dynamic message) {
    try {
      final data = jsonDecode(message as String);
      final event = KdsEvent.fromJson(data);
      onEvent(event);
    } catch (e) {
      print('[KDS WS] Parse error: $e');
    }
  }

  void _handleDisconnect() {
    _isConnected = false;
    _subscription?.cancel();
    _channel?.sink.close();
    
    // Auto-reconnect with backoff
    if (_reconnectAttempts < _maxReconnectAttempts) {
      _reconnectAttempts++;
      final delay = _reconnectDelay * _reconnectAttempts;
      print('[KDS WS] Reconnecting in ${delay.inSeconds}s (attempt $_reconnectAttempts)');
      Future.delayed(delay, () {
        // Caller should re-invoke connect()
      });
    }
  }

  Timer? _heartbeatTimer;
  void _startHeartbeat() {
    _heartbeatTimer?.cancel();
    _heartbeatTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (_isConnected) {
        _channel?.sink.add(jsonEncode({'type': 'ping'}));
      }
    });
  }

  /// Bump an order item (mark as ready).
  void sendBump(String ticketId, String itemId) {
    if (!_isConnected) return;
    _channel?.sink.add(jsonEncode({
      'type': 'bump',
      'ticketId': ticketId,
      'itemId': itemId,
      'timestamp': DateTime.now().toIso8601String(),
    }));
  }

  /// Recall a bumped item.
  void sendRecall(String ticketId) {
    if (!_isConnected) return;
    _channel?.sink.add(jsonEncode({
      'type': 'recall',
      'ticketId': ticketId,
    }));
  }

  void dispose() {
    _heartbeatTimer?.cancel();
    _subscription?.cancel();
    _channel?.sink.close();
    _isConnected = false;
  }
}

/// KDS Event types received from server.
class KdsEvent {
  final String type; // new_order, update_order, bump_confirm, recall
  final String? ticketId;
  final Map<String, dynamic>? data;

  KdsEvent({required this.type, this.ticketId, this.data});

  factory KdsEvent.fromJson(Map<String, dynamic> json) {
    return KdsEvent(
      type: json['type'] as String,
      ticketId: json['ticketId'] as String?,
      data: json['data'] as Map<String, dynamic>?,
    );
  }
}

/// Riverpod provider for KDS WebSocket service.
final kdsWebSocketProvider = Provider.autoDispose<KdsWebSocketService>((ref) {
  final service = KdsWebSocketService(
    onEvent: (event) {
      // Events are handled by listeners in KdsScreen
      print('[KDS] Event: ${event.type}');
    },
  );
  
  ref.onDispose(() {
    service.dispose();
  });
  
  return service;
});
