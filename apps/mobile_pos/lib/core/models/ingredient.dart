import 'package:flutter/material.dart';

/// Represents a raw material used in recipes.
/// Example: "Burger Bun", "Cheese Slice", "Patty (100g)"
class Ingredient {
  final String id;
  final String name;
  final String unit; // 'pieces', 'grams', 'ml'
  double currentStock;
  final double minStock; // Alert threshold

  Ingredient({
    required this.id,
    required this.name,
    required this.unit,
    required this.currentStock,
    this.minStock = 10,
  });

  bool get isLowStock => currentStock <= minStock;

  Ingredient copyWith({double? currentStock}) {
    return Ingredient(
      id: id,
      name: name,
      unit: unit,
      currentStock: currentStock ?? this.currentStock,
      minStock: minStock,
    );
  }

  factory Ingredient.fromJson(Map<String, dynamic> json) {
    return Ingredient(
      id: json['id'] as String,
      name: json['name'] as String,
      unit: json['unit'] as String? ?? 'units',
      currentStock: (json['currentStock'] as num?)?.toDouble() ?? 0.0,
      minStock: (json['minStock'] as num?)?.toDouble() ?? 10.0,
    );
  }
}
