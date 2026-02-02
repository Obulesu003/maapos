import 'package:flutter/material.dart';

class Product {
  final String id;
  final String name;
  final String categoryId;
  final double price; // Calculated Price (Base + Surge)
  final Color color;
  
  // INVENTORY & SURGE FIELDS
  final bool isCompoundItem; // e.g. Pack
  final String? parentProductId; // ID of Single Piece
  final int conversionFactor; // Pieces per Pack
  final bool enableNightSurge;
  final double basePrice;

  Product({
    required this.id,
    required this.name,
    required this.categoryId,
    required this.price,
    this.color = Colors.blue,
    this.isCompoundItem = false,
    this.parentProductId,
    this.conversionFactor = 1,
    this.enableNightSurge = false,
    this.basePrice = 0.0,
  });

  factory Product.fromJson(Map<String, dynamic> json) {
    return Product(
      id: json['id'] as String,
      name: json['name'] as String,
      categoryId: json['categoryId'] as String? ?? 'general',
      price: (json['price'] as num).toDouble(),
      color: Colors.blue, // Default color, ideally mapped from category
      isCompoundItem: json['isCompoundItem'] as bool? ?? false,
      parentProductId: json['parentProductId'] as String?,
      conversionFactor: json['conversionFactor'] as int? ?? 1,
      enableNightSurge: json['enableNightSurge'] as bool? ?? false,
      basePrice: json['price'] != null ? (json['price'] as num).toDouble() : 0.0,
    );
  }
}
