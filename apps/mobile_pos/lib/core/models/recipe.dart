/// A single ingredient requirement for a product.
/// Example: "Veg Burger needs 1 piece of Bun"
class RecipeItem {
  final String ingredientId;
  final double quantity;

  RecipeItem({
    required this.ingredientId,
    required this.quantity,
  });

  factory RecipeItem.fromJson(Map<String, dynamic> json) {
    return RecipeItem(
      ingredientId: json['ingredientId'] as String,
      quantity: (json['quantity'] as num).toDouble(),
    );
  }
}

/// Maps a Product to its required ingredients.
/// Example: "Veg Burger" -> [1x Bun, 1x Patty, 50g Cheese]
class Recipe {
  final String productId;
  final List<RecipeItem> items;

  Recipe({
    required this.productId,
    required this.items,
  });

  factory Recipe.fromJson(Map<String, dynamic> json) {
    return Recipe(
      productId: json['productId'] as String? ?? (json['product_id'] as String), 
      items: (json['items'] as List<dynamic>?)
              ?.map((e) => RecipeItem.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
    );
  }
}
