import 'package:flutter/services.dart';

/// Service for thermal printing using ESC/POS commands.
/// In real app: Use esc_pos_printer or similar package.
class PrintService {
  /// Generate bill receipt content.
  static String generateBillReceipt({
    required String orderNumber,
    required String tableName,
    required String waiterName,
    required List<PrintItem> items,
    required double subtotal,
    double? discount,
    double? tax,
    required double total,
    String? customerName,
    int? loyaltyPoints,
    String? paymentMethod,
  }) {
    final buffer = StringBuffer();
    final now = DateTime.now();
    
    // Header
    buffer.writeln(_center('MAA RESTAURANT', 32));
    buffer.writeln(_center('Delicious Food, Happy People', 32));
    buffer.writeln(_center('123 Food Street, Mumbai', 32));
    buffer.writeln(_center('Ph: +91 98765 43210', 32));
    buffer.writeln(_line());
    
    // Order Info
    buffer.writeln('Order: $orderNumber');
    buffer.writeln('Table: $tableName | Waiter: $waiterName');
    buffer.writeln('Date: ${_formatDate(now)} ${_formatTime(now)}');
    if (customerName != null) {
      buffer.writeln('Customer: $customerName');
    }
    buffer.writeln(_line());
    
    // Items
    buffer.writeln(_padBetween('ITEM', 'QTY', 'AMT', 32));
    buffer.writeln(_line());
    
    for (final item in items) {
      buffer.writeln(_padBetween(
        _truncate(item.name, 18),
        '${item.quantity}',
        '₹${item.total.toStringAsFixed(0)}',
        32,
      ));
      if (item.modifiers != null && item.modifiers!.isNotEmpty) {
        buffer.writeln('  + ${item.modifiers!.join(', ')}');
      }
    }
    
    buffer.writeln(_line());
    
    // Totals
    buffer.writeln(_padBetween('Subtotal:', '', '₹${subtotal.toStringAsFixed(2)}', 32));
    if (discount != null && discount > 0) {
      buffer.writeln(_padBetween('Discount:', '', '-₹${discount.toStringAsFixed(2)}', 32));
    }
    if (tax != null && tax > 0) {
      buffer.writeln(_padBetween('GST (5%):', '', '₹${tax.toStringAsFixed(2)}', 32));
    }
    buffer.writeln(_line());
    buffer.writeln(_padBetween('TOTAL:', '', '₹${total.toStringAsFixed(2)}', 32));
    buffer.writeln(_line());
    
    // Payment
    if (paymentMethod != null) {
      buffer.writeln('Payment: $paymentMethod');
    }
    
    // Loyalty
    if (loyaltyPoints != null && loyaltyPoints > 0) {
      buffer.writeln('Points Earned: +$loyaltyPoints pts');
    }
    
    buffer.writeln('');
    buffer.writeln(_center('Thank You! Visit Again!', 32));
    buffer.writeln(_center('www.maarestaurant.com', 32));
    buffer.writeln('');
    buffer.writeln(''); // Extra lines for cutting
    
    return buffer.toString();
  }

  /// Generate KOT (Kitchen Order Ticket) content.
  static String generateKOT({
    required String orderNumber,
    required String tableName,
    required String waiterName,
    required List<PrintItem> items,
    String? specialInstructions,
  }) {
    final buffer = StringBuffer();
    final now = DateTime.now();
    
    // Header
    buffer.writeln(_center('*** KOT ***', 32));
    buffer.writeln(_line());
    buffer.writeln('Order: $orderNumber');
    buffer.writeln('Table: $tableName');
    buffer.writeln('Waiter: $waiterName');
    buffer.writeln('Time: ${_formatTime(now)}');
    buffer.writeln(_line());
    
    // Items (larger qty for kitchen visibility)
    for (final item in items) {
      buffer.writeln('');
      buffer.writeln('${item.quantity}x  ${item.name.toUpperCase()}');
      if (item.modifiers != null && item.modifiers!.isNotEmpty) {
        buffer.writeln('    >> ${item.modifiers!.join(', ')}');
      }
    }
    
    buffer.writeln(_line());
    
    if (specialInstructions != null && specialInstructions.isNotEmpty) {
      buffer.writeln('NOTES: $specialInstructions');
      buffer.writeln(_line());
    }
    
    buffer.writeln('');
    buffer.writeln(''); // Extra lines
    
    return buffer.toString();
  }

  /// Print to thermal printer (placeholder).
  static Future<bool> printToPrinter(String content, {required String printerType}) async {
    // In real app: Use bluetooth or network printer
    print('[PRINT] Sending to $printerType printer:');
    print(content);
    
    // Haptic feedback to indicate print
    HapticFeedback.mediumImpact();
    
    return true;
  }

  // Helper functions
  static String _center(String text, int width) {
    final padding = (width - text.length) ~/ 2;
    return ' ' * padding + text;
  }

  static String _line() => '-' * 32;

  static String _padBetween(String left, String middle, String right, int width) {
    final totalLen = left.length + middle.length + right.length;
    final spaces = width - totalLen;
    return '$left${' ' * (spaces ~/ 2)}$middle${' ' * (spaces - spaces ~/ 2)}$right';
  }

  static String _truncate(String text, int maxLen) {
    return text.length > maxLen ? '${text.substring(0, maxLen - 2)}..' : text;
  }

  static String _formatDate(DateTime dt) => '${dt.day}/${dt.month}/${dt.year}';
  static String _formatTime(DateTime dt) => '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
}

class PrintItem {
  final String name;
  final int quantity;
  final double price;
  final List<String>? modifiers;

  PrintItem({
    required this.name,
    required this.quantity,
    required this.price,
    this.modifiers,
  });

  double get total => price * quantity;
}
