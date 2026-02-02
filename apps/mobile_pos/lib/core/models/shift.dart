import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Shift model for staff scheduling and tracking.
class Shift {
  final String id;
  final String staffId;
  final String staffName;
  final DateTime clockIn;
  final DateTime? clockOut;
  final String outletId;
  final double? cashBalance; // Cash handed over at end
  final ShiftStatus status;

  Shift({
    required this.id,
    required this.staffId,
    required this.staffName,
    required this.clockIn,
    this.clockOut,
    required this.outletId,
    this.cashBalance,
    this.status = ShiftStatus.active,
  });

  Duration get duration {
    final end = clockOut ?? DateTime.now();
    return end.difference(clockIn);
  }

  String get formattedDuration {
    final d = duration;
    return '${d.inHours}h ${d.inMinutes % 60}m';
  }

  Shift copyWith({DateTime? clockOut, double? cashBalance, ShiftStatus? status}) {
    return Shift(
      id: id,
      staffId: staffId,
      staffName: staffName,
      clockIn: clockIn,
      clockOut: clockOut ?? this.clockOut,
      outletId: outletId,
      cashBalance: cashBalance ?? this.cashBalance,
      status: status ?? this.status,
    );
  }
}

enum ShiftStatus {
  active,
  completed,
  cancelled,
}

/// Provider for shift management.
final shiftProvider = StateNotifierProvider<ShiftNotifier, List<Shift>>((ref) {
  return ShiftNotifier();
});

class ShiftNotifier extends StateNotifier<List<Shift>> {
  ShiftNotifier() : super([]);

  /// Start a new shift.
  void clockIn(String staffId, String staffName, String outletId) {
    final shift = Shift(
      id: 'shift-${DateTime.now().millisecondsSinceEpoch}',
      staffId: staffId,
      staffName: staffName,
      clockIn: DateTime.now(),
      outletId: outletId,
    );
    state = [shift, ...state];
    print('[SHIFT] ${staffName} clocked in');
  }

  /// End current shift.
  void clockOut(String staffId, {double? cashBalance}) {
    state = [
      for (final s in state)
        if (s.staffId == staffId && s.status == ShiftStatus.active)
          s.copyWith(
            clockOut: DateTime.now(),
            cashBalance: cashBalance,
            status: ShiftStatus.completed,
          )
        else s
    ];
    print('[SHIFT] Staff $staffId clocked out');
  }

  /// Get active shift for staff.
  Shift? getActiveShift(String staffId) {
    try {
      return state.firstWhere((s) => s.staffId == staffId && s.status == ShiftStatus.active);
    } catch (_) {
      return null;
    }
  }

  /// Get shifts for today.
  List<Shift> getTodayShifts() {
    final today = DateTime.now();
    return state.where((s) =>
      s.clockIn.year == today.year &&
      s.clockIn.month == today.month &&
      s.clockIn.day == today.day
    ).toList();
  }

  /// Get total hours worked today by all staff.
  double getTotalHoursToday() {
    return getTodayShifts().fold(0.0, (sum, s) => sum + s.duration.inMinutes / 60);
  }
}

/// Current shift provider.
final currentShiftProvider = Provider<Shift?>((ref) {
  final shifts = ref.watch(shiftProvider);
  // In real app: Get current logged-in staff ID
  try {
    return shifts.firstWhere((s) => s.status == ShiftStatus.active);
  } catch (_) {
    return null;
  }
});
