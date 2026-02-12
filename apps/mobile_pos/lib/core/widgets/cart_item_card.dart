import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme/app_theme.dart';
import '../../core/models/product.dart';
import '../../features/billing/billing_screen.dart'; // import CartItem

class CartItemCard extends StatelessWidget {
  final CartItem item;
  final VoidCallback onTap;

  const CartItemCard({super.key, required this.item, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppTheme.kSurfaceHighlight,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.white10),
      ),
      child: Row(
        children: [
          // Quantity Badge
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: AppTheme.kPrimary.withOpacity(0.2),
              borderRadius: BorderRadius.circular(4),
              border: Border.all(color: AppTheme.kPrimary.withOpacity(0.3)),
            ),
            child: Text(
              '${item.quantity}x',
            style: GoogleFonts.robotoMono(
                color: AppTheme.kPrimary,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
          const SizedBox(width: 12),
          
          // Name & Price
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.product.name,
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w500,
                    fontSize: 15,
                  ),
                ),
                if (item.notes != null && item.notes!.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      '📝 ${item.notes}',
                      style: const TextStyle(color: Colors.amber, fontSize: 12),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                Row(
                  children: [
                    Text(
                      '@ ₹${item.unitPrice.toStringAsFixed(0)}',
                      style: const TextStyle(color: Colors.white38, fontSize: 12),
                    ),
                    if (item.unitPrice > item.product.basePrice && item.product.enableNightSurge)
                      Padding(
                        padding: const EdgeInsets.only(left: 6),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                          decoration: BoxDecoration(color: Colors.indigo, borderRadius: BorderRadius.circular(4)),
                          child: const Text('🌙 SURGE', style: TextStyle(color: Colors.white, fontSize: 8, fontWeight: FontWeight.bold)),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
          
          // Total
          Text(
            '₹${item.total.toStringAsFixed(0)}',
            style: GoogleFonts.robotoMono(
              color: Colors.white,
              fontWeight: FontWeight.bold,
              fontSize: 16,
            ),
          ),
        ],
      ),
    );
  }
}
