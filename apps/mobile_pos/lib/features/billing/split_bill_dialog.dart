import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'billing_screen.dart'; // to access cartProvider
import 'split_bill_by_item_view.dart';
import '../../core/providers/inventory_provider.dart';

class SplitBillDialog extends ConsumerStatefulWidget {
  final double totalAmount;
  final List<CartItem> cartItems;

  const SplitBillDialog({
    super.key,
    required this.totalAmount,
    required this.cartItems,
  });

  @override
  ConsumerState<SplitBillDialog> createState() => _SplitBillDialogState();
}

class _SplitBillDialogState extends ConsumerState<SplitBillDialog> {
  int splitCount = 2;
  String mode = 'Equal';
  bool _isLoading = false;
  bool _isListening = true;
  int _pollAttempts = 0;

  @override
  void initState() {
    super.initState();
    // In a real app with PG integration, start polling here.
    // For now, we rely on manual confirmation or webhook events.
  }

  @override
  void dispose() {
    _isListening = false;
    super.dispose();
  }

  void _processCashPayment() {
    _isListening = false;
    _processSuccess("✅ Cash Collected Manually");
  }

  void _processSuccess(String message) {
    if (!mounted) return;
    setState(() => _isLoading = true);

    // 1. Deduct inventory for each cart item
    for (final cartItem in widget.cartItems) {
      final recipe = ref.read(recipeProvider.notifier).getRecipeForProduct(cartItem.product.id);
      if (recipe != null) {
        for (final item in recipe.items) {
          ref.read(inventoryProvider.notifier).deductStock(
            item.ingredientId,
            item.quantity * cartItem.quantity,
          );
        }
      }
    }

    // 2. Check for low stock alerts
    final lowStockItems = ref.read(inventoryProvider.notifier).getLowStockItems();

    // 3. Clear Cart
    ref.read(cartProvider.notifier).state = [];

    Future.delayed(const Duration(milliseconds: 500), () {
      if (mounted) {
        Navigator.pop(context);
        
        // Show success message
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(message), backgroundColor: Colors.green),
        );

        // Show low stock alert if needed
        if (lowStockItems.isNotEmpty) {
          Future.delayed(const Duration(seconds: 1), () {
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('⚠️ Low Stock: ${lowStockItems.map((i) => i.name).join(", ")}'),
                  backgroundColor: Colors.orange,
                  duration: const Duration(seconds: 4),
                ),
              );
            }
          });
        }
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    double perPerson = widget.totalAmount / splitCount;
    // UPI String for Paytm Soundbox
    // REPLACE 'merchant.id@paytm' with your actual Soundbox VPA
    String upiData = "upi://pay?pa=merchant.id@paytm&pn=MaaRestaurant&am=${perPerson.toStringAsFixed(2)}&tn=BillPayment";

    return Container(
      padding: const EdgeInsets.all(24),
      decoration: const BoxDecoration(
        color: Color(0xFF1E293B),
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text('Split Bill', style: GoogleFonts.outfit(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold)),
          const SizedBox(height: 24),

          // QR Code Display
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12)),
            child: QrImageView(
              data: upiData,
              version: QrVersions.auto,
              size: 180.0,
              backgroundColor: Colors.white,
            ),
          ),
          const SizedBox(height: 16),
          Text('Scan to Pay: ₹${perPerson.toStringAsFixed(2)}', style: GoogleFonts.inter(color: Colors.white70, fontSize: 16)),
          const SizedBox(height: 24),

          // Mode Selector
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              _ModeChip('Equal Split', mode == 'Equal', () => setState(() => mode = 'Equal')),
              const SizedBox(width: 12),
              _ModeChip('By Item', mode == 'Custom', () => setState(() => mode = 'Custom')),
            ],
          ),
          if (mode == 'Equal')
            // Result
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white.withOpacity(0.05),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.white10),
              ),
              child: Column(
                children: [
                  const Text('Each Person Pays', style: TextStyle(color: Colors.white54)),
                  const SizedBox(height: 8),
                  Text('₹${perPerson.toStringAsFixed(2)}', style: GoogleFonts.outfit(color: const Color(0xFF22C55E), fontSize: 32, fontWeight: FontWeight.bold)),
                ],
              ),
            )
          else
            SplitBillByItemView(
              items: widget.cartItems,
              onSplitConfirmed: (splits) {
                // TODO: Handle printing 2 bills
              },
            ),

          const SizedBox(height: 32),

          Row(
            children: [
              Expanded(
                child: TextButton(
                  onPressed: () {
                    _isListening = false;
                    Navigator.pop(context);
                  },
                  child: const Text('Cancel', style: TextStyle(color: Colors.white54)),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                flex: 2,
                child: SizedBox(
                  height: 56,
                  child: ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF22C55E),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    onPressed: _isLoading ? null : _processCashPayment,
                    child: _isLoading
                        ? const CircularProgressIndicator(color: Colors.white)
                        : const Text('CASH COLLECTED', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ModeChip extends StatelessWidget {
  final String label;
  final bool isActive;
  final VoidCallback onTap;
  const _ModeChip(this.label, this.isActive, this.onTap);

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
        decoration: BoxDecoration(
          color: isActive ? Colors.white : Colors.transparent,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: Colors.white),
        ),
        child: Text(label, style: TextStyle(color: isActive ? Colors.black : Colors.white, fontWeight: FontWeight.bold)),
      ),
    );
  }
}
