import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/providers/discount_provider.dart';
import '../../core/models/discount.dart';

/// Dialog to apply a discount to the current order.
class ApplyDiscountDialog extends ConsumerWidget {
  final double cartTotal;
  final Function(Discount) onApply;

  const ApplyDiscountDialog({
    super.key,
    required this.cartTotal,
    required this.onApply,
  });

  /// Show dialog and return selected discount.
  static Future<Discount?> show(BuildContext context, double cartTotal) {
    Discount? selected;
    return showDialog<Discount>(
      context: context,
      builder: (ctx) => Consumer(
        builder: (_, ref, __) {
          final discounts = ref.watch(discountProvider);
          return ApplyDiscountDialog(
            cartTotal: cartTotal,
            onApply: (d) {
              selected = d;
              Navigator.pop(ctx, d);
            },
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final discounts = ref.watch(discountProvider);
    final activeDiscounts = discounts.where((d) => d.isActive).toList();

    return AlertDialog(
      backgroundColor: const Color(0xFF1E293B),
      title: Row(
        children: [
          const Icon(Icons.local_offer, color: Colors.green),
          const SizedBox(width: 12),
          Text('Apply Discount', style: GoogleFonts.outfit(color: Colors.white)),
        ],
      ),
      content: SizedBox(
        width: 300,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (activeDiscounts.isEmpty)
              const Padding(
                padding: EdgeInsets.all(16),
                child: Text('No discounts available', style: TextStyle(color: Colors.white54)),
              )
            else
              ...activeDiscounts.map((d) {
                final discountAmount = d.calculateDiscount(cartTotal);
                final isApplicable = discountAmount > 0;
                
                return Card(
                  color: isApplicable ? Colors.green.withOpacity(0.1) : Colors.white.withOpacity(0.05),
                  child: ListTile(
                    leading: Icon(
                      d.type == DiscountType.percentage ? Icons.percent : Icons.money_off,
                      color: isApplicable ? Colors.green : Colors.white30,
                    ),
                    title: Text(d.name, style: TextStyle(color: isApplicable ? Colors.white : Colors.white38)),
                    subtitle: Text(
                      d.type == DiscountType.percentage
                          ? '${d.value.toStringAsFixed(0)}% off'
                          : '₹${d.value.toStringAsFixed(0)} off',
                      style: const TextStyle(color: Colors.white54),
                    ),
                    trailing: isApplicable
                        ? Text('-₹${discountAmount.toStringAsFixed(0)}', style: const TextStyle(color: Colors.green, fontWeight: FontWeight.bold))
                        : const Text('N/A', style: TextStyle(color: Colors.white38)),
                    onTap: isApplicable ? () => onApply(d) : null,
                  ),
                );
              }),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Cancel', style: TextStyle(color: Colors.white54)),
        ),
      ],
    );
  }
}
