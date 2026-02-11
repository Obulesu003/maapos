import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Auth Service - Handles login, token storage, and session management
class AuthService {
  static const _storage = FlutterSecureStorage();
  static const _tokenKey = 'auth_token';
  static const _userKey = 'auth_user';
  
  // API Base URL - Configure per environment
  static const String _baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:7071/api',  // Change to your Vercel URL when deployed
  );

  /// Login with phone and PIN
  static Future<AuthResult> login({
    required String phone,
    required String pin,
    required String outletId,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$_baseUrl/login'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'phone': phone,
          'pin': pin,
          'outletId': outletId,
        }),
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        
        // Store token securely
        await _storage.write(key: _tokenKey, value: data['token']);
        await _storage.write(key: _userKey, value: jsonEncode(data['user']));
        
        return AuthResult(
          success: true,
          user: User.fromJson(data['user']),
          token: data['token'],
        );
      } else if (response.statusCode == 401) {
        return AuthResult(success: false, error: 'Invalid PIN');
      } else if (response.statusCode == 403) {
        return AuthResult(success: false, error: 'Account deactivated');
      } else {
        return AuthResult(success: false, error: 'Login failed');
      }
    } catch (e) {
      // Offline mode - try cached credentials (if implemented)
      return AuthResult(success: false, error: 'Network error: $e');
    }
  }

  /// Get stored token
  static Future<String?> getToken() async {
    return await _storage.read(key: _tokenKey);
  }

  /// Get current user
  static Future<User?> getCurrentUser() async {
    final userJson = await _storage.read(key: _userKey);
    if (userJson == null) return null;
    return User.fromJson(jsonDecode(userJson));
  }

  /// Check if logged in
  static Future<bool> isLoggedIn() async {
    final token = await getToken();
    if (token == null) return false;
    
    // Check token expiry
    try {
      final parts = token.split('.');
      if (parts.length != 3) return false;
      
      final payload = jsonDecode(
        utf8.decode(base64Url.decode(base64Url.normalize(parts[1])))
      );
      
      final exp = payload['exp'] as int;
      return DateTime.now().millisecondsSinceEpoch / 1000 < exp;
    } catch (e) {
      return false;
    }
  }

  /// Logout - Clear stored credentials
  static Future<void> logout() async {
    await _storage.delete(key: _tokenKey);
    await _storage.delete(key: _userKey);
  }

  /// Get auth headers for API requests
  static Future<Map<String, String>> getAuthHeaders() async {
    final token = await getToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }
}

/// Auth Result from login attempt
class AuthResult {
  final bool success;
  final User? user;
  final String? token;
  final String? error;

  AuthResult({required this.success, this.user, this.token, this.error});
}

/// User model
class User {
  final String id;
  final String name;
  final String role;

  User({required this.id, required this.name, required this.role});

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: json['id'] as String,
      name: json['name'] as String,
      role: json['role'] as String,
    );
  }

  bool get isAdmin => role == 'admin';
  bool get isManager => role == 'manager' || isAdmin;
  bool get isCaptain => role == 'captain' || isManager;
}
