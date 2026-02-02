import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/permission.dart';

/// Provider for current user's role.
final currentUserRoleProvider = StateProvider<Role>((ref) => Roles.waiter);

/// Provider to check if current user has a specific permission.
final permissionProvider = Provider.family<bool, Permission>((ref, permission) {
  final role = ref.watch(currentUserRoleProvider);
  return role.hasPermission(permission);
});

/// Check if an action requires manager override.
bool requiresManagerOverride(Permission permission, Role currentRole) {
  return !currentRole.hasPermission(permission);
}
