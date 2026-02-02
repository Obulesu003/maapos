import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import '../models/customer.dart';
import '../services/auth_service.dart';

/// Provider for managing customer data and loyalty.
final customerProvider = StateNotifierProvider<CustomerNotifier, List<Customer>>((ref) {
  return CustomerNotifier();
});

class CustomerNotifier extends StateNotifier<List<Customer>> {
  CustomerNotifier() : super([]) {
    fetchCustomers();
  }

  Future<void> fetchCustomers() async {
    try {
      final headers = await AuthService.getAuthHeaders();
      final url = Uri.parse('https://maapos.azurewebsites.net/api/getCustomers');
      final response = await http.get(url, headers: headers); // Waiter/Captain usually has access

      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        state = data.map((e) => Customer.fromJson(e)).toList();
      }
    } catch (e) {
      print('Error fetching customers: $e');
    }
  }

  /// Find customer by phone. Returns null if not found.
  Customer? findByPhone(String phone) {
    try {
      return state.firstWhere((c) => c.phone == phone);
    } catch (_) {
      return null;
    }
  }

  /// Get or create a customer. If phone exists, return existing. Otherwise create new via API.
  Future<Customer> getOrCreate(String phone, {String? name}) async {
    final existing = findByPhone(phone);
    if (existing != null) return existing;

    try {
      final headers = await AuthService.getAuthHeaders();
      final url = Uri.parse('https://maapos.azurewebsites.net/api/saveCustomer');
      
      final response = await http.post(
        url, 
        headers: headers,
        body: jsonEncode({'phone': phone, 'name': name}),
      );

      if (response.statusCode == 201 || response.statusCode == 200) {
        final newCustomer = Customer.fromJson(jsonDecode(response.body));
        state = [...state, newCustomer];
        return newCustomer;
      }
    } catch (e) {
      print('Error saving customer: $e');
    }
    
    // Fallback if API fails (e.g. offline) - temporary object
    return Customer(id: 'temp_${DateTime.now().millisecondsSinceEpoch}', phone: phone, name: name ?? 'Guest');
  }

  /// Award points based on spend (₹100 = 1 Point).
  void awardPoints(String customerId, double spendAmount) {
    // Ideally call API to update spend/points
    // For now optimistic update
  }

  double redeemPoints(String customerId, int pointsToRedeem) {
     // Ideally call API to redeem
    return pointsToRedeem.toDouble(); 
  }
}
