import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Represents a restaurant outlet/branch.
class Outlet {
  final String id;
  final String name;
  final String code; // Short code like "MUM-01"
  final String address;
  final String city;
  final String phone;
  final bool isActive;
  final OutletSettings settings;

  Outlet({
    required this.id,
    required this.name,
    required this.code,
    required this.address,
    required this.city,
    required this.phone,
    this.isActive = true,
    required this.settings,
  });
}

/// Outlet-specific settings.
class OutletSettings {
  final double taxRate; // GST percentage
  final bool acceptsOnlineOrders;
  final bool acceptsCash;
  final bool acceptsUPI;
  final bool acceptsCard;
  final int maxTables;
  final String timeZone;

  OutletSettings({
    this.taxRate = 5.0,
    this.acceptsOnlineOrders = true,
    this.acceptsCash = true,
    this.acceptsUPI = true,
    this.acceptsCard = false,
    this.maxTables = 20,
    this.timeZone = 'Asia/Kolkata',
  });
}

/// Provider for outlet management.
final outletProvider = StateNotifierProvider<OutletNotifier, OutletState>((ref) {
  return OutletNotifier();
});

class OutletState {
  final List<Outlet> outlets;
  final Outlet? currentOutlet;

  OutletState({this.outlets = const [], this.currentOutlet});
}

class OutletNotifier extends StateNotifier<OutletState> {
  OutletNotifier() : super(OutletState(outlets: _sampleOutlets));

  static final _sampleOutlets = [
    Outlet(
      id: 'outlet-1',
      name: 'Maa Restaurant - Andheri',
      code: 'MUM-01',
      address: '123 Link Road, Andheri West',
      city: 'Mumbai',
      phone: '+91 98765 43210',
      settings: OutletSettings(taxRate: 5.0, maxTables: 15),
    ),
    Outlet(
      id: 'outlet-2',
      name: 'Maa Restaurant - Bandra',
      code: 'MUM-02',
      address: '45 Hill Road, Bandra West',
      city: 'Mumbai',
      phone: '+91 98765 43211',
      settings: OutletSettings(taxRate: 5.0, maxTables: 20),
    ),
    Outlet(
      id: 'outlet-3',
      name: 'Maa Restaurant - Pune',
      code: 'PUN-01',
      address: '78 FC Road, Shivajinagar',
      city: 'Pune',
      phone: '+91 98765 43212',
      settings: OutletSettings(taxRate: 5.0, maxTables: 12, acceptsCard: true),
    ),
  ];

  /// Set current outlet (on login).
  void selectOutlet(String outletId) {
    final outlet = state.outlets.firstWhere((o) => o.id == outletId);
    state = OutletState(outlets: state.outlets, currentOutlet: outlet);
    print('[OUTLET] Selected: ${outlet.name}');
  }

  /// Get outlets for a specific city.
  List<Outlet> getByCity(String city) {
    return state.outlets.where((o) => o.city == city).toList();
  }

  /// Check if user has access to outlet.
  bool hasAccess(String userId, String outletId) {
    // In real app: Check user-outlet mapping
    return true;
  }
}
