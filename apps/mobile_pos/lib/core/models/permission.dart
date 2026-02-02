/// Defines permissions for different roles.
/// Used to control access to sensitive operations.
enum Permission {
  viewOrders,
  createOrder,
  voidItem,
  voidOrder,
  applyDiscount,
  processRefund,
  viewReports,
  editMenu,
  editInventory,
  manageStaff,
}

/// Role definitions with their allowed permissions.
class Role {
  final String id;
  final String name;
  final List<Permission> permissions;

  const Role({required this.id, required this.name, required this.permissions});

  bool hasPermission(Permission p) => permissions.contains(p);
}

/// Pre-defined roles for the restaurant.
class Roles {
  static const waiter = Role(
    id: 'waiter',
    name: 'Waiter',
    permissions: [
      Permission.viewOrders,
      Permission.createOrder,
    ],
  );

  static const captain = Role(
    id: 'captain',
    name: 'Captain',
    permissions: [
      Permission.viewOrders,
      Permission.createOrder,
      Permission.voidItem,
      Permission.applyDiscount,
    ],
  );

  static const manager = Role(
    id: 'manager',
    name: 'Manager',
    permissions: [
      Permission.viewOrders,
      Permission.createOrder,
      Permission.voidItem,
      Permission.voidOrder,
      Permission.applyDiscount,
      Permission.processRefund,
      Permission.viewReports,
    ],
  );

  static const admin = Role(
    id: 'admin',
    name: 'Admin',
    permissions: Permission.values, // All permissions
  );

  static Role fromId(String id) {
    switch (id) {
      case 'waiter': return waiter;
      case 'captain': return captain;
      case 'manager': return manager;
      case 'admin': return admin;
      default: return waiter;
    }
  }
}
