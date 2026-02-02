import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import '../models/discount.dart';
import '../services/auth_service.dart';

/// Provider for available discounts.
final discountProvider = StateNotifierProvider<DiscountNotifier, List<Discount>>((ref) {
  return DiscountNotifier();
});

class DiscountNotifier extends StateNotifier<List<Discount>> {
  DiscountNotifier() : super([]) {
    fetchDiscounts();
  }

  Future<void> fetchDiscounts() async {
    try {
      final headers = await AuthService.getAuthHeaders();
      // TODO: Move base URL to config
      final url = Uri.parse('https://maapos.azurewebsites.net/api/getDiscounts'); 
      final response = await http.get(url, headers: headers);
      
      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        state = data.map((e) => Discount.fromJson(e)).toList();
      } else {
        print('Failed to fetch discounts: ${response.statusCode}');
      }
    } catch (e) {
      print('Error fetching discounts: $e');
    }
  }

  void addDiscount(Discount discount) {
    state = [...state, discount];
  }

  void toggleActive(String discountId) {
    // Optimistic update not safe without ID from backend, ignoring for now or implement API call
  }
}
