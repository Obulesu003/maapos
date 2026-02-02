import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import '../models/ingredient.dart';
import '../models/recipe.dart';
import '../services/auth_service.dart';

/// Provider for managing raw material inventory.
final inventoryProvider = StateNotifierProvider<InventoryNotifier, List<Ingredient>>((ref) {
  return InventoryNotifier();
});

/// Provider for recipes (Product -> Ingredients mapping).
final recipeProvider = StateNotifierProvider<RecipeNotifier, List<Recipe>>((ref) {
  return RecipeNotifier();
});

class InventoryNotifier extends StateNotifier<List<Ingredient>> {
  InventoryNotifier() : super([]) {
    fetchInventory();
  }

  Future<void> fetchInventory() async {
    try {
      final headers = await AuthService.getAuthHeaders();
      final url = Uri.parse('https://maapos.azurewebsites.net/api/getIngredients'); 
      final response = await http.get(url, headers: headers);
      
      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        state = data.map((e) => Ingredient.fromJson(e)).toList();
      }
    } catch (e) {
      print('Error fetching inventory: $e');
    }
  }

  void deductStock(String ingredientId, double quantity) {
    state = [
      for (final ing in state)
        if (ing.id == ingredientId)
          ing.copyWith(currentStock: (ing.currentStock - quantity).clamp(0, double.infinity))
        else
          ing
    ];
  }

  void addStock(String ingredientId, double quantity) {
    state = [
      for (final ing in state)
        if (ing.id == ingredientId)
          ing.copyWith(currentStock: ing.currentStock + quantity)
        else
          ing
    ];
  }

  List<Ingredient> getLowStockItems() {
    return state.where((ing) => ing.isLowStock).toList();
  }
}

class RecipeNotifier extends StateNotifier<List<Recipe>> {
  RecipeNotifier() : super([]) {
    fetchRecipes();
  }

  Future<void> fetchRecipes() async {
    try {
      final headers = await AuthService.getAuthHeaders();
      final url = Uri.parse('https://maapos.azurewebsites.net/api/getRecipes'); 
      final response = await http.get(url, headers: headers);
      
      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        state = data.map((e) => Recipe.fromJson(e)).toList();
      }
    } catch (e) {
      print('Error fetching recipes: $e');
    }
  }

  Recipe? getRecipeForProduct(String productId) {
    try {
      return state.firstWhere((r) => r.productId == productId);
    } catch (_) {
      return null;
    }
  }

  void addRecipe(Recipe recipe) {
    state = [...state, recipe];
  }

  void updateRecipe(String productId, List<RecipeItem> items) {
    state = [
      for (final r in state)
        if (r.productId == productId) Recipe(productId: productId, items: items) else r
    ];
  }
}
