import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import '../models/product.dart';
import '../services/auth_service.dart';

final menuProvider = StateNotifierProvider<MenuNotifier, List<Product>>((ref) {
  return MenuNotifier();
});

class MenuNotifier extends StateNotifier<List<Product>> {
  MenuNotifier() : super([]) {
    fetchProducts();
  }

  Future<void> fetchProducts() async {
    try {
      final headers = await AuthService.getAuthHeaders();
      // TODO: Move base URL to config
      final url = Uri.parse('https://maapos.azurewebsites.net/api/getProducts'); 
      final response = await http.get(url, headers: headers);
      
      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        state = data.map((e) => Product.fromJson(e)).toList();
      } else {
        debugPrint('Failed to fetch products: ${response.statusCode}');
      }
    } catch (e) {
      debugPrint('Error fetching products: $e');
    }
  }

  void addProduct(String name, double price) {
    // Optimistic update not safe without ID from backend
  }

  void updatePrice(String id, double newPrice) {
    // ...
  }

  void deleteProduct(String id) {
    // ...
  }
}
