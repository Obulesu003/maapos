import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/maa_button.dart';
import '../../core/widgets/maa_card.dart';
import '../billing/billing_screen.dart';
import '../admin/admin_dashboard.dart';
import '../tables/tables_screen.dart';
import '../../core/services/auth_service.dart';

import '../../core/widgets/maa_toast.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}



class _LoginScreenState extends State<LoginScreen> {
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _isLoading = false;
  bool _isPasswordVisible = false;
  final String _outletId = '11111111-1111-1111-1111-111111111111'; // Match Seed UUID

  @override
  void dispose() {
    _phoneController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _login() async {
    final phone = _phoneController.text.trim();
    final password = _passwordController.text.trim();

    if (phone.isEmpty || password.isEmpty) {
      MaaToast.show(context, 'Please enter username and password', isError: true);
      return;
    }
    
    setState(() => _isLoading = true);
    
    // Call API
    final result = await AuthService.login(
      phone: phone,
      pin: password, // Sending password as 'pin' to match backend API
      outletId: _outletId,
    );

    if (!mounted) return;
    setState(() => _isLoading = false);

    if (result.success && result.user != null) {
      // Navigate based on role
      if (result.user!.isAdmin) {
        Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const AdminDashboard()));
      } else {
        Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const TablesScreen()));
      }
    } else {
      MaaToast.show(context, result.error ?? 'Login failed', isError: true);
      HapticFeedback.heavyImpact();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.kBackground,
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 400),
              child: MaaCard(
                padding: const EdgeInsets.all(32),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Image.asset(
                      'assets/images/logo.png',
                      height: 150,
                      fit: BoxFit.contain,
                    ),
                    const SizedBox(height: 24),
                    Text(
                      'Welcome to Maa',
                      style: GoogleFonts.inter(
                        color: Colors.white, 
                        fontSize: 28, 
                        fontWeight: FontWeight.bold
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Sign in to continue', 
                      style: GoogleFonts.inter(color: AppTheme.kTextSecondary, fontSize: 16)
                    ),
                    const SizedBox(height: 32),
                    
                    // Username Input
                    TextFormField(
                      controller: _phoneController,
                      keyboardType: TextInputType.text,
                      style: GoogleFonts.inter(color: Colors.white),
                      decoration: InputDecoration(
                        labelText: 'Username',
                        labelStyle: TextStyle(color: AppTheme.kTextSecondary),
                        prefixIcon: Icon(Icons.person, color: AppTheme.kTextSecondary),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide(color: Colors.white24),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide(color: AppTheme.kPrimary),
                        ),
                        filled: true,
                        fillColor: AppTheme.kSurfaceHighlight,
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Password Input
                    TextFormField(
                      controller: _passwordController,
                      obscureText: !_isPasswordVisible,
                      keyboardType: TextInputType.text,
                      style: GoogleFonts.inter(color: Colors.white),
                      decoration: InputDecoration(
                        labelText: 'Password',
                        labelStyle: TextStyle(color: AppTheme.kTextSecondary),
                        prefixIcon: Icon(Icons.lock, color: AppTheme.kTextSecondary),
                        suffixIcon: IconButton(
                          icon: Icon(
                            _isPasswordVisible ? Icons.visibility : Icons.visibility_off,
                            color: AppTheme.kTextSecondary,
                          ),
                          onPressed: () => setState(() => _isPasswordVisible = !_isPasswordVisible),
                        ),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide(color: Colors.white24),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide(color: AppTheme.kPrimary),
                        ),
                        filled: true,
                        fillColor: AppTheme.kSurfaceHighlight,
                      ),
                      onFieldSubmitted: (_) => _login(),
                    ),
                    const SizedBox(height: 32),
                    
                    MaaButton(
                      text: 'LOGIN',
                      onPressed: _login,
                      isLoading: _isLoading,
                      icon: Icons.login,
                      fullWidth: true,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
