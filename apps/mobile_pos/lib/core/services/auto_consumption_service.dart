import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/ingredient.dart';
import '../models/recipe.dart';

/// Service for automatic stock consumption when orders are completed.
class AutoConsumptionService {
  /// Calculate ingredient consumption for a product.
  static Map<String, double> calculateConsumption(Recipe recipe, int quantity) {
    final consumption = <String, double>{};
    for (final component in recipe.components) {
      consumption[component.ingredientId] = component.quantity * quantity;
    }
    return consumption;
  }

  /// Deduct ingredients from stock based on order items.
  static Future<ConsumptionResult> processOrderConsumption(
    List<OrderItemForConsumption> items,
    Map<String, Recipe> recipeMap,
    Map<String, Ingredient> stockMap,
  ) async {
    final deductions = <IngredientDeduction>[];
    final warnings = <String>[];

    for (final item in items) {
      final recipe = recipeMap[item.productId];
      if (recipe == null) {
        warnings.add('No recipe found for ${item.productName}');
        continue;
      }

      final consumption = calculateConsumption(recipe, item.quantity);
      
      for (final entry in consumption.entries) {
        final ingredient = stockMap[entry.key];
        if (ingredient == null) continue;

        final newStock = ingredient.currentStock - entry.value;
        
        if (newStock < 0) {
          warnings.add('Insufficient stock: ${ingredient.name} (need ${entry.value}, have ${ingredient.currentStock})');
        }
        
        if (newStock < ingredient.minStock) {
          warnings.add('Low stock alert: ${ingredient.name}');
        }

        deductions.add(IngredientDeduction(
          ingredientId: entry.key,
          ingredientName: ingredient.name,
          quantity: entry.value,
          unit: ingredient.unit,
          previousStock: ingredient.currentStock,
          newStock: newStock,
        ));
      }
    }

    print('[AUTO-CONSUMPTION] Processed ${items.length} items, ${deductions.length} deductions');
    return ConsumptionResult(deductions: deductions, warnings: warnings);
  }
}

class OrderItemForConsumption {
  final String productId;
  final String productName;
  final int quantity;

  OrderItemForConsumption({
    required this.productId,
    required this.productName,
    required this.quantity,
  });
}

class IngredientDeduction {
  final String ingredientId;
  final String ingredientName;
  final double quantity;
  final String unit;
  final double previousStock;
  final double newStock;

  IngredientDeduction({
    required this.ingredientId,
    required this.ingredientName,
    required this.quantity,
    required this.unit,
    required this.previousStock,
    required this.newStock,
  });

  bool get isLowStock => newStock < 0;
}

class ConsumptionResult {
  final List<IngredientDeduction> deductions;
  final List<String> warnings;

  ConsumptionResult({
    required this.deductions,
    required this.warnings,
  });

  bool get hasWarnings => warnings.isNotEmpty;
  bool get hasLowStock => deductions.any((d) => d.isLowStock);
}

/// Provider for consumption processing.
final consumptionProvider = Provider<AutoConsumptionService>((ref) {
  return AutoConsumptionService();
});

/// Example usage in billing flow:
/// 
/// ```dart
/// // When order is completed/paid:
/// final items = cart.map((c) => OrderItemForConsumption(
///   productId: c.product.id,
///   productName: c.product.name,
///   quantity: c.quantity,
/// )).toList();
/// 
/// final result = await AutoConsumptionService.processOrderConsumption(
///   items,
///   ref.read(recipeProvider),
///   ref.read(ingredientProvider),
/// );
/// 
/// if (result.hasWarnings) {
///   // Show low stock notification
/// }
/// ```
