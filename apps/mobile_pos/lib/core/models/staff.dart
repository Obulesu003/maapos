import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'permission.dart';

/// Staff member model.
class Staff {
  final String id;
  final String name;
  final String phone;
  final String pin; // 4-digit PIN
  final String roleId;
  final String? email;
  final bool isActive;
  final DateTime createdAt;
  final List<String> assignedOutlets;

  Staff({
    required this.id,
    required this.name,
    required this.phone,
    required this.pin,
    required this.roleId,
    this.email,
    this.isActive = true,
    required this.createdAt,
    this.assignedOutlets = const [],
  });

  Role get role => Roles.fromId(roleId);

  Staff copyWith({
    String? name,
    String? phone,
    String? pin,
    String? roleId,
    String? email,
    bool? isActive,
    List<String>? assignedOutlets,
  }) {
    return Staff(
      id: id,
      name: name ?? this.name,
      phone: phone ?? this.phone,
      pin: pin ?? this.pin,
      roleId: roleId ?? this.roleId,
      email: email ?? this.email,
      isActive: isActive ?? this.isActive,
      createdAt: createdAt,
      assignedOutlets: assignedOutlets ?? this.assignedOutlets,
    );
  }
}

/// Provider for staff management.
final staffProvider = StateNotifierProvider<StaffNotifier, List<Staff>>((ref) {
  return StaffNotifier();
});

class StaffNotifier extends StateNotifier<List<Staff>> {
  StaffNotifier() : super(_sampleStaff);

  static final _sampleStaff = [
    Staff(
      id: 'staff-1',
      name: 'Rahul Kumar',
      phone: '9876543210',
      pin: '1234',
      roleId: 'waiter',
      createdAt: DateTime.now().subtract(const Duration(days: 30)),
      assignedOutlets: ['outlet-1'],
    ),
    Staff(
      id: 'staff-2',
      name: 'Priya Sharma',
      phone: '9876543211',
      pin: '2345',
      roleId: 'captain',
      createdAt: DateTime.now().subtract(const Duration(days: 60)),
      assignedOutlets: ['outlet-1', 'outlet-2'],
    ),
    Staff(
      id: 'staff-3',
      name: 'Amit Patel',
      phone: '9876543212',
      pin: '3456',
      roleId: 'manager',
      createdAt: DateTime.now().subtract(const Duration(days: 90)),
      assignedOutlets: ['outlet-1'],
    ),
    Staff(
      id: 'staff-4',
      name: 'Admin User',
      phone: '9876543200',
      pin: '0000',
      roleId: 'admin',
      createdAt: DateTime.now().subtract(const Duration(days: 365)),
      assignedOutlets: ['outlet-1', 'outlet-2', 'outlet-3'],
    ),
  ];

  /// Authenticate by PIN.
  Staff? authenticateByPin(String pin) {
    try {
      return state.firstWhere((s) => s.pin == pin && s.isActive);
    } catch (_) {
      return null;
    }
  }

  /// Add new staff.
  void addStaff(Staff staff) {
    state = [...state, staff];
  }

  /// Update staff.
  void updateStaff(String id, Staff updated) {
    state = [for (final s in state) if (s.id == id) updated else s];
  }

  /// Toggle staff active status.
  void toggleActive(String id) {
    state = [
      for (final s in state)
        if (s.id == id) s.copyWith(isActive: !s.isActive) else s
    ];
  }

  /// Delete staff (soft delete by deactivating).
  void deleteStaff(String id) {
    toggleActive(id);
  }

  /// Get staff by role.
  List<Staff> getByRole(String roleId) {
    return state.where((s) => s.roleId == roleId && s.isActive).toList();
  }
}
