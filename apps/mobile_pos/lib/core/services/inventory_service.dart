import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers/inventory_provider.dart';
import '../models/ingredient.dart';

/// Service to handle inventory operations when orders are placed.
class InventoryService {
  final WidgetRef ref;

  InventoryService(this.ref);

  /// Called when a product is sold. Deducts all required ingredients.
  /// Returns list of ingredients that are now low on stock.
  List<Ingredient> deductForProduct(String productId, {int quantity = 1}) {
    final recipe = ref.read(recipeProvider.notifier).getRecipeForProduct(productId);
    
    if (recipe == null) {
      print('No recipe found for product $productId - no stock deducted');
      return [];
    }

    // Deduct each ingredient
    for (final item in recipe.items) {
      ref.read(inventoryProvider.notifier).deductStock(
        item.ingredientId,
        item.quantity * quantity,
      );
    }

    // Check for low stock alerts
    return ref.read(inventoryProvider.notifier).getLowStockItems();
  }

  /// Returns all ingredients below their minimum threshold.
  List<Ingredient> checkLowStock() {
    return ref.read(inventoryProvider.notifier).getLowStockItems();
  }
}
