import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppTheme {
  // Private Constructor
  AppTheme._();

  // --- Colors (Matches Tailwind Semantic Palette) ---
  static const Color kPrimary = Color(0xFF6366F1); // Indigo 500
  static const Color kPrimaryDark = Color(0xFF4F46E5); // Indigo 600
  
  static const Color kBackground = Color(0xFF020617); // Slate 950
  static const Color kSurface = Color(0xFF0F172A); // Slate 900
  static const Color kSurfaceHighlight = Color(0xFF1E293B); // Slate 800
  
  static const Color kSuccess = Color(0xFF10B981); // Emerald 500
  static const Color kWarning = Color(0xFFF59E0B); // Amber 500
  static const Color kError = Color(0xFFF43F5E); // Rose 500
  
  static const Color kTextPrimary = Colors.white;
  static const Color kTextSecondary = Color(0xFF94A3B8); // Slate 400

  // --- Theme Data ---
  static ThemeData get darkTheme {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: kBackground,
      primaryColor: kPrimary,
      
      // Color Scheme
      colorScheme: ColorScheme.dark(
        primary: kPrimary,
        secondary: kPrimary,
        surface: kSurface,
        background: kBackground,
        error: kError,
        onPrimary: Colors.white,
        onSurface: Colors.white,
        onBackground: Colors.white,
      ),

      // Typography
      fontFamily: GoogleFonts.inter().fontFamily,
      textTheme: GoogleFonts.interTextTheme(ThemeData.dark().textTheme).apply(
        bodyColor: kTextPrimary,
        displayColor: kTextPrimary,
      ),

      // Component Themes
      appBarTheme: const AppBarTheme(
        backgroundColor: kSurface,
        elevation: 0,
        centerTitle: false,
        iconTheme: IconThemeData(color: Colors.white),
      ),
      
      cardTheme: CardThemeData(
        color: kSurface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: const BorderSide(color: Colors.white10),
        ),
      ),

      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: kPrimary,
          foregroundColor: Colors.white,
          minimumSize: const Size(double.infinity, 48), // Touch target
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          elevation: 0,
          textStyle: GoogleFonts.inter(
             fontSize: 16,
             fontWeight: FontWeight.w600,
          ),
        ),
      ),
      
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: kSurfaceHighlight,
        contentPadding: const EdgeInsets.all(16),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide.none,
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: Colors.white10),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: kPrimary, width: 1.5),
        ),
        labelStyle: const TextStyle(color: kTextSecondary),
        hintStyle: const TextStyle(color: Colors.white24),
      ),
      
      snackBarTheme: const SnackBarThemeData(
        backgroundColor: kSurfaceHighlight,
        contentTextStyle: TextStyle(color: Colors.white),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(8)),
        ),
      ),
      
      iconTheme: const IconThemeData(
        color: Colors.white70,
        size: 24,
      ),

      dividerTheme: const DividerThemeData(
        color: Colors.white10,
        thickness: 1,
      ),
    );
  }
}
