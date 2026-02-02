import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Combo deal model for "Buy 2 Get 1" type offers.
class ComboDeal {
  final String id;
  final String name;
  final ComboType type;
  final List<String> eligibleProducts; // Product IDs
  final double price; // Fixed combo price (if type is fixedPrice)
  final double discountPercent; // Discount (if type is percentOff)
  final int buyQty; // For buy X get Y deals
  final int getQty;
  final double getDiscountPercent; // 100 = free
  final bool isActive;
  final DateTime? validFrom;
  final DateTime? validTo;
  final List<String>? limitToOutlets;

  ComboDeal({
    required this.id,
    required this.name,
    required this.type,
    this.eligibleProducts = const [],
    this.price = 0,
    this.discountPercent = 0,
    this.buyQty = 0,
    this.getQty = 0,
    this.getDiscountPercent = 100, // Default: 100% = free
    this.isActive = true,
    this.validFrom,
    this.validTo,
    this.limitToOutlets,
  });

  bool get isValid {
    if (!isActive) return false;
    final now = DateTime.now();
    if (validFrom != null && now.isBefore(validFrom!)) return false;
    if (validTo != null && now.isAfter(validTo!)) return false;
    return true;
  }
}

enum ComboType {
  fixedPrice,   // e.g., "Burger + Fries + Drink = ₹399"
  percentOff,   // e.g., "20% off on combos"
  buyXGetY,     // e.g., "Buy 2 Get 1 Free"
  bundleDiscount, // e.g., "10% off when buying 3+ items"
}

/// Combo item in cart.
class ComboCartItem {
  final ComboDeal combo;
  final List<CartProductSelection> products;
  final double totalPrice;

  ComboCartItem({
    required this.combo,
    required this.products,
    required this.totalPrice,
  });
}

class CartProductSelection {
  final String productId;
  final String productName;
  final double originalPrice;
  final int quantity;

  CartProductSelection({
    required this.productId,
    required this.productName,
    required this.originalPrice,
    required this.quantity,
  });
}

/// Provider for combo deals.
final comboDealProvider = StateNotifierProvider<ComboDealNotifier, List<ComboDeal>>((ref) {
  return ComboDealNotifier();
});

class ComboDealNotifier extends StateNotifier<List<ComboDeal>> {
  ComboDealNotifier() : super(_sampleCombos);

  static final _sampleCombos = [
    ComboDeal(
      id: 'combo-1',
      name: 'Family Feast',
      type: ComboType.fixedPrice,
      eligibleProducts: ['m4', 'm5', 'm7', 'm7'], // Butter Chicken + Dal + 2 Drinks
      price: 699,
    ),
    ComboDeal(
      id: 'combo-2',
      name: 'Pizza Party',
      type: ComboType.fixedPrice,
      eligibleProducts: ['m6', 'm6', 'm8', 'm8'], // 2 Pizzas + 2 Cold Coffees
      price: 899,
    ),
    ComboDeal(
      id: 'combo-3',
      name: 'Buy 2 Get 1 Free',
      type: ComboType.buyXGetY,
      buyQty: 2,
      getQty: 1,
      getDiscountPercent: 100, // Free
      eligibleProducts: ['m3', 'm7', 'm8'], // Salads and drinks
    ),
    ComboDeal(
      id: 'combo-4',
      name: 'Happy Hour - 20% Off',
      type: ComboType.percentOff,
      discountPercent: 20,
      eligibleProducts: ['m7', 'm8'], // All beverages
      validFrom: DateTime(2026, 1, 1, 15, 0), // 3 PM
      validTo: DateTime(2026, 12, 31, 18, 0), // 6 PM
    ),
  ];

  /// Check if cart qualifies for any combo.
  ComboDeal? checkForEligibleCombo(List<CartProductSelection> cartItems) {
    for (final combo in state) {
      if (!combo.isValid) continue;

      switch (combo.type) {
        case ComboType.buyXGetY:
          final eligibleInCart = cartItems.where((item) => 
            combo.eligibleProducts.contains(item.productId)
          ).fold(0, (sum, item) => sum + item.quantity);
          
          if (eligibleInCart >= combo.buyQty + combo.getQty) {
            return combo;
          }
          break;

        case ComboType.fixedPrice:
          // Check if all required products are in cart
          final inCart = cartItems.map((i) => i.productId).toSet();
          final hasAll = combo.eligibleProducts.every((p) => inCart.contains(p));
          if (hasAll) return combo;
          break;

        default:
          break;
      }
    }
    return null;
  }

  /// Calculate combo discount for cart.
  double calculateComboDiscount(ComboDeal combo, List<CartProductSelection> items) {
    switch (combo.type) {
      case ComboType.fixedPrice:
        final originalTotal = items
            .where((i) => combo.eligibleProducts.contains(i.productId))
            .fold(0.0, (sum, i) => sum + (i.originalPrice * i.quantity));
        return originalTotal - combo.price;

      case ComboType.buyXGetY:
        final eligibleItems = items
            .where((i) => combo.eligibleProducts.contains(i.productId))
            .toList()
          ..sort((a, b) => a.originalPrice.compareTo(b.originalPrice));
        
        // Free item is the cheapest one
        if (eligibleItems.isNotEmpty) {
          return eligibleItems.first.originalPrice * (combo.getDiscountPercent / 100);
        }
        return 0;

      case ComboType.percentOff:
        final eligibleTotal = items
            .where((i) => combo.eligibleProducts.contains(i.productId))
            .fold(0.0, (sum, i) => sum + (i.originalPrice * i.quantity));
        return eligibleTotal * (combo.discountPercent / 100);

      case ComboType.bundleDiscount:
        final totalQty = items.fold(0, (sum, i) => sum + i.quantity);
        if (totalQty >= 3) {
          final total = items.fold(0.0, (sum, i) => sum + (i.originalPrice * i.quantity));
          return total * 0.1; // 10% bundle discount
        }
        return 0;
    }
  }

  /// Get active combos.
  List<ComboDeal> getActiveCombos() {
    return state.where((c) => c.isValid).toList();
  }
}
