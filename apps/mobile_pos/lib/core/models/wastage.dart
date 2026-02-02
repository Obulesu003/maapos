import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Wastage entry for inventory tracking.
class WastageEntry {
  final String id;
  final String ingredientId;
  final String ingredientName;
  final double quantity;
  final String unit;
  final WastageReason reason;
  final String? notes;
  final String recordedBy;
  final DateTime recordedAt;
  final double estimatedCost;

  WastageEntry({
    required this.id,
    required this.ingredientId,
    required this.ingredientName,
    required this.quantity,
    required this.unit,
    required this.reason,
    this.notes,
    required this.recordedBy,
    required this.recordedAt,
    required this.estimatedCost,
  });
}

enum WastageReason {
  expired,
  damaged,
  spillage,
  overcooked,
  customerReturn,
  qualityIssue,
  other,
}

/// Provider for wastage tracking.
final wastageProvider = StateNotifierProvider<WastageNotifier, List<WastageEntry>>((ref) {
  return WastageNotifier();
});

class WastageNotifier extends StateNotifier<List<WastageEntry>> {
  WastageNotifier() : super([]);

  /// Record a wastage entry.
  void recordWastage(WastageEntry entry) {
    state = [entry, ...state];
    print('[WASTAGE] ${entry.quantity} ${entry.unit} of ${entry.ingredientName} - ${entry.reason.name}');
  }

  /// Get total wastage cost for today.
  double getTodayCost() {
    final today = DateTime.now();
    return state
        .where((e) =>
            e.recordedAt.year == today.year &&
            e.recordedAt.month == today.month &&
            e.recordedAt.day == today.day)
        .fold(0.0, (sum, e) => sum + e.estimatedCost);
  }

  /// Get wastage by reason.
  Map<WastageReason, double> getByReason() {
    final result = <WastageReason, double>{};
    for (final entry in state) {
      result[entry.reason] = (result[entry.reason] ?? 0) + entry.estimatedCost;
    }
    return result;
  }

  /// Get wastage for date range.
  List<WastageEntry> getForDateRange(DateTime start, DateTime end) {
    return state.where((e) => 
      e.recordedAt.isAfter(start) && e.recordedAt.isBefore(end)
    ).toList();
  }
}
