import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Audit log entry for tracking sensitive operations.
class AuditEntry {
  final String id;
  final DateTime timestamp;
  final String userId;
  final String userName;
  final AuditAction action;
  final String details;
  final String? reason;
  final double? amount;

  AuditEntry({
    required this.id,
    required this.timestamp,
    required this.userId,
    required this.userName,
    required this.action,
    required this.details,
    this.reason,
    this.amount,
  });
}

enum AuditAction {
  voidItem,
  voidOrder,
  applyDiscount,
  processRefund,
  managerOverride,
  priceChange,
  openCashDrawer,
  noSale,
}

/// Provider for audit trail.
final auditProvider = StateNotifierProvider<AuditNotifier, List<AuditEntry>>((ref) {
  return AuditNotifier();
});

class AuditNotifier extends StateNotifier<List<AuditEntry>> {
  AuditNotifier() : super([]);

  /// Log a new audit entry.
  void log({
    required String userId,
    required String userName,
    required AuditAction action,
    required String details,
    String? reason,
    double? amount,
  }) {
    final entry = AuditEntry(
      id: 'audit_${DateTime.now().millisecondsSinceEpoch}',
      timestamp: DateTime.now(),
      userId: userId,
      userName: userName,
      action: action,
      details: details,
      reason: reason,
      amount: amount,
    );
    
    state = [entry, ...state]; // Newest first
    
    // In real app: Send to backend
    print('[AUDIT] ${action.name}: $details${reason != null ? ' (Reason: $reason)' : ''}');
  }

  /// Get entries for a specific action type.
  List<AuditEntry> getByAction(AuditAction action) {
    return state.where((e) => e.action == action).toList();
  }

  /// Get entries for today.
  List<AuditEntry> getToday() {
    final today = DateTime.now();
    return state.where((e) =>
      e.timestamp.year == today.year &&
      e.timestamp.month == today.month &&
      e.timestamp.day == today.day
    ).toList();
  }
}
