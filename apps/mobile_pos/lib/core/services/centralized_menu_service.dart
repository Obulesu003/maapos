import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/outlet.dart';

/// Centralized menu that syncs across all outlets.
class CentralizedMenu {
  final String id;
  final String name;
  final List<MenuCategory> categories;
  final DateTime lastUpdated;

  CentralizedMenu({
    required this.id,
    required this.name,
    required this.categories,
    required this.lastUpdated,
  });
}

class MenuCategory {
  final String id;
  final String name;
  final int position;
  final List<MenuItem> items;
  final bool isActive;

  MenuCategory({
    required this.id,
    required this.name,
    required this.position,
    required this.items,
    this.isActive = true,
  });
}

class MenuItem {
  final String id;
  final String name;
  final String? description;
  final double basePrice;
  final String categoryId;
  final String kitchenStation; // hot, cold, bar
  final bool isAvailable;
  final bool isVeg;
  final List<String> allergens;
  final Map<String, OutletOverride> outletOverrides; // Per-outlet price/availability

  MenuItem({
    required this.id,
    required this.name,
    this.description,
    required this.basePrice,
    required this.categoryId,
    required this.kitchenStation,
    this.isAvailable = true,
    this.isVeg = false,
    this.allergens = const [],
    this.outletOverrides = const {},
  });

  /// Get price for specific outlet.
  double getPriceForOutlet(String outletId) {
    return outletOverrides[outletId]?.price ?? basePrice;
  }

  /// Check availability for outlet.
  bool isAvailableForOutlet(String outletId) {
    return outletOverrides[outletId]?.isAvailable ?? isAvailable;
  }
}

class OutletOverride {
  final double? price;
  final bool? isAvailable;
  final bool? isHidden;

  OutletOverride({this.price, this.isAvailable, this.isHidden});
}

/// Provider for centralized menu.
final centralMenuProvider = StateNotifierProvider<CentralMenuNotifier, CentralizedMenu>((ref) {
  return CentralMenuNotifier();
});

class CentralMenuNotifier extends StateNotifier<CentralizedMenu> {
  CentralMenuNotifier() : super(_sampleMenu);

  static final _sampleMenu = CentralizedMenu(
    id: 'menu-main',
    name: 'Maa Restaurant Menu',
    lastUpdated: DateTime.now(),
    categories: [
      MenuCategory(
        id: 'cat-starters',
        name: 'Starters',
        position: 1,
        items: [
          MenuItem(id: 'm1', name: 'Paneer Tikka', basePrice: 290, categoryId: 'cat-starters', kitchenStation: 'hot', isVeg: true),
          MenuItem(id: 'm2', name: 'Chicken 65', basePrice: 320, categoryId: 'cat-starters', kitchenStation: 'hot'),
          MenuItem(id: 'm3', name: 'Caesar Salad', basePrice: 220, categoryId: 'cat-starters', kitchenStation: 'cold', isVeg: true),
        ],
      ),
      MenuCategory(
        id: 'cat-mains',
        name: 'Main Course',
        position: 2,
        items: [
          MenuItem(id: 'm4', name: 'Butter Chicken', basePrice: 380, categoryId: 'cat-mains', kitchenStation: 'hot'),
          MenuItem(id: 'm5', name: 'Dal Makhani', basePrice: 280, categoryId: 'cat-mains', kitchenStation: 'hot', isVeg: true),
          MenuItem(id: 'm6', name: 'Pizza Margherita', basePrice: 350, categoryId: 'cat-mains', kitchenStation: 'hot', isVeg: true),
        ],
      ),
      MenuCategory(
        id: 'cat-beverages',
        name: 'Beverages',
        position: 3,
        items: [
          MenuItem(id: 'm7', name: 'Mango Shake', basePrice: 150, categoryId: 'cat-beverages', kitchenStation: 'bar', isVeg: true),
          MenuItem(id: 'm8', name: 'Cold Coffee', basePrice: 180, categoryId: 'cat-beverages', kitchenStation: 'bar', isVeg: true),
        ],
      ),
    ],
  );

  /// Add new menu item.
  void addItem(String categoryId, MenuItem item) {
    final categories = state.categories.map((cat) {
      if (cat.id == categoryId) {
        return MenuCategory(
          id: cat.id,
          name: cat.name,
          position: cat.position,
          items: [...cat.items, item],
          isActive: cat.isActive,
        );
      }
      return cat;
    }).toList();

    state = CentralizedMenu(
      id: state.id,
      name: state.name,
      categories: categories,
      lastUpdated: DateTime.now(),
    );
  }

  /// Update item price.
  void updateItemPrice(String itemId, double newPrice) {
    _updateItem(itemId, (item) => MenuItem(
      id: item.id,
      name: item.name,
      description: item.description,
      basePrice: newPrice,
      categoryId: item.categoryId,
      kitchenStation: item.kitchenStation,
      isAvailable: item.isAvailable,
      isVeg: item.isVeg,
      outletOverrides: item.outletOverrides,
    ));
  }

  /// Toggle item availability.
  void toggleAvailability(String itemId) {
    _updateItem(itemId, (item) => MenuItem(
      id: item.id,
      name: item.name,
      description: item.description,
      basePrice: item.basePrice,
      categoryId: item.categoryId,
      kitchenStation: item.kitchenStation,
      isAvailable: !item.isAvailable,
      isVeg: item.isVeg,
      outletOverrides: item.outletOverrides,
    ));
  }

  /// Set outlet-specific override.
  void setOutletOverride(String itemId, String outletId, OutletOverride override) {
    _updateItem(itemId, (item) => MenuItem(
      id: item.id,
      name: item.name,
      description: item.description,
      basePrice: item.basePrice,
      categoryId: item.categoryId,
      kitchenStation: item.kitchenStation,
      isAvailable: item.isAvailable,
      isVeg: item.isVeg,
      outletOverrides: {...item.outletOverrides, outletId: override},
    ));
  }

  void _updateItem(String itemId, MenuItem Function(MenuItem) updater) {
    final categories = state.categories.map((cat) {
      return MenuCategory(
        id: cat.id,
        name: cat.name,
        position: cat.position,
        items: cat.items.map((item) {
          if (item.id == itemId) {
            return updater(item);
          }
          return item;
        }).toList(),
        isActive: cat.isActive,
      );
    }).toList();

    state = CentralizedMenu(
      id: state.id,
      name: state.name,
      categories: categories,
      lastUpdated: DateTime.now(),
    );
  }

  /// Get all items for an outlet.
  List<MenuItem> getItemsForOutlet(String outletId) {
    return state.categories
        .expand((cat) => cat.items)
        .where((item) => item.isAvailableForOutlet(outletId))
        .toList();
  }

  /// Sync menu to all outlets (simulate push notification).
  Future<void> syncToAllOutlets() async {
    print('[MENU SYNC] Pushing menu update to all outlets...');
    await Future.delayed(const Duration(seconds: 1));
    print('[MENU SYNC] All outlets updated!');
  }
}
