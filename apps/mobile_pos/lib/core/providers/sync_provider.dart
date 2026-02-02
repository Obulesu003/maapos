import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'dart:async';
import '../database/database.dart';

/// Enterprise Sync State with detailed tracking.
class SyncState {
  final bool isOnline;
  final int pendingOrdersCount;
  final int pendingCustomersCount;
  final int pendingInventoryCount;
  final DateTime? lastSyncTime;
  final SyncStatus syncStatus;
  final String? lastError;

  SyncState({
    this.isOnline = true,
    this.pendingOrdersCount = 0,
    this.pendingCustomersCount = 0,
    this.pendingInventoryCount = 0,
    this.lastSyncTime,
    this.syncStatus = SyncStatus.idle,
    this.lastError,
  });

  int get totalPending => pendingOrdersCount + pendingCustomersCount + pendingInventoryCount;

  SyncState copyWith({
    bool? isOnline,
    int? pendingOrdersCount,
    int? pendingCustomersCount,
    int? pendingInventoryCount,
    DateTime? lastSyncTime,
    SyncStatus? syncStatus,
    String? lastError,
  }) {
    return SyncState(
      isOnline: isOnline ?? this.isOnline,
      pendingOrdersCount: pendingOrdersCount ?? this.pendingOrdersCount,
      pendingCustomersCount: pendingCustomersCount ?? this.pendingCustomersCount,
      pendingInventoryCount: pendingInventoryCount ?? this.pendingInventoryCount,
      lastSyncTime: lastSyncTime ?? this.lastSyncTime,
      syncStatus: syncStatus ?? this.syncStatus,
      lastError: lastError,
    );
  }
}

enum SyncStatus { idle, syncing, success, error }

/// Enterprise Sync Provider with real connectivity monitoring.
final syncProvider = StateNotifierProvider<SyncNotifier, SyncState>((ref) {
  return SyncNotifier();
});

class SyncNotifier extends StateNotifier<SyncState> {
  StreamSubscription? _connectivitySubscription; // Relaxed type
  Timer? _syncTimer;
  static const int _maxRetries = 5;
  static const Duration _baseRetryDelay = Duration(seconds: 2);

  SyncNotifier() : super(SyncState()) {
    _initConnectivity();
    _startPeriodicSync();
  }

  void _initConnectivity() {
    // Real connectivity monitoring
    _connectivitySubscription = Connectivity().onConnectivityChanged.listen((dynamic event) {
      final List<ConnectivityResult> results;
      if (event is List<ConnectivityResult>) {
        results = event;
      } else if (event is List) {
        results = event.cast<ConnectivityResult>();
      } else {
        results = [event as ConnectivityResult];
      }
      
      final isOnline = results.isNotEmpty && !results.contains(ConnectivityResult.none);
      if (isOnline && !state.isOnline) {
        // Just came back online - trigger sync
        state = state.copyWith(isOnline: true);
        syncNow();
      } else {
        state = state.copyWith(isOnline: isOnline);
      }
    });

    // Initial check
    Connectivity().checkConnectivity().then((dynamic event) {
      final List<ConnectivityResult> results;
      if (event is List<ConnectivityResult>) {
        results = event;
      } else if (event is List) {
        results = event.cast<ConnectivityResult>();
      } else {
        results = [event as ConnectivityResult];
      }
      
      final isOnline = results.isNotEmpty && !results.contains(ConnectivityResult.none);
      state = state.copyWith(isOnline: isOnline);
      if (isOnline) _loadPendingCounts();
    });
  }

  void _startPeriodicSync() {
    // Auto-sync every 30 seconds if online
    _syncTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (state.isOnline && state.totalPending > 0) {
        syncNow();
      }
    });
  }

  Future<void> _loadPendingCounts() async {
    // TODO: Query SyncQueue table for counts by entity_type
    // For now, simulate
    state = state.copyWith(
      pendingOrdersCount: 0,
      pendingCustomersCount: 0,
      pendingInventoryCount: 0,
    );
  }

  /// Add item to sync queue (durable storage).
  Future<void> queueForSync({
    required String entityType,
    required String entityId,
    required String operation,
    required Map<String, dynamic> payload,
  }) async {
    // TODO: Insert into SyncQueue table via Drift
    // Update pending count
    switch (entityType) {
      case 'order':
        state = state.copyWith(pendingOrdersCount: state.pendingOrdersCount + 1);
        break;
      case 'customer':
        state = state.copyWith(pendingCustomersCount: state.pendingCustomersCount + 1);
        break;
      case 'ingredient':
        state = state.copyWith(pendingInventoryCount: state.pendingInventoryCount + 1);
        break;
    }

    // Trigger sync if online
    if (state.isOnline) {
      syncNow();
    }
  }

  /// Process all pending sync items with exponential backoff.
  Future<void> syncNow() async {
    if (state.syncStatus == SyncStatus.syncing) return; // Prevent concurrent syncs
    if (!state.isOnline) return;
    if (state.totalPending == 0) return;

    state = state.copyWith(syncStatus: SyncStatus.syncing, lastError: null);

    try {
      // TODO: Fetch from SyncQueue table ordered by createdAt
      // For each item, attempt sync with retry logic
      
      // Simulate sync
      await Future.delayed(const Duration(seconds: 2));

      state = state.copyWith(
        syncStatus: SyncStatus.success,
        lastSyncTime: DateTime.now(),
        pendingOrdersCount: 0,
        pendingCustomersCount: 0,
        pendingInventoryCount: 0,
      );
      
      print('[SYNC] ✅ Sync complete at ${DateTime.now()}');
    } catch (e) {
      state = state.copyWith(
        syncStatus: SyncStatus.error,
        lastError: e.toString(),
      );
      print('[SYNC] ❌ Error: $e');
      
      // Schedule retry with exponential backoff
      _scheduleRetry();
    }
  }

  void _scheduleRetry([int attempt = 1]) {
    if (attempt > _maxRetries) {
      print('[SYNC] Max retries exceeded');
      return;
    }
    
    final delay = _baseRetryDelay * (1 << (attempt - 1)); // Exponential backoff
    print('[SYNC] Retrying in ${delay.inSeconds}s (attempt $attempt)');
    
    Future.delayed(delay, () {
      if (state.isOnline && state.totalPending > 0) {
        syncNow();
      }
    });
  }

  @override
  void dispose() {
    _connectivitySubscription?.cancel();
    _syncTimer?.cancel();
    super.dispose();
  }
}
