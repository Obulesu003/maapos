import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/models/combo_deal.dart';

/// Dialog to select and apply combo deals.
class ComboSelectionDialog extends ConsumerWidget {
  final double cartTotal;
  final List<CartProductSelection> cartItems;

  const ComboSelectionDialog({
    super.key,
    required this.cartTotal,
    required this.cartItems,
  });

  static Future<ComboDeal?> show(
    BuildContext context, 
    double cartTotal,
    List<CartProductSelection> cartItems,
  ) {
    return showDialog<ComboDeal>(
      context: context,
      builder: (_) => ComboSelectionDialog(
        cartTotal: cartTotal,
        cartItems: cartItems,
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final combos = ref.watch(comboDealProvider.notifier).getActiveCombos();
    final eligibleCombo = ref.read(comboDealProvider.notifier).checkForEligibleCombo(cartItems);

    return AlertDialog(
      backgroundColor: const Color(0xFF1E293B),
      title: Row(
        children: [
          const Icon(Icons.local_offer, color: Colors.amber),
          const SizedBox(width: 12),
          Text('Combo Deals', style: GoogleFonts.outfit(color: Colors.white)),
        ],
      ),
      content: SizedBox(
        width: 400,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Eligible Combo Banner
            if (eligibleCombo != null)
              Container(
                padding: const EdgeInsets.all(12),
                margin: const EdgeInsets.only(bottom: 16),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [Colors.green.withOpacity(0.3), Colors.green.withOpacity(0.1)],
                  ),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: Colors.green),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.check_circle, color: Colors.green),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Eligible for ${eligibleCombo.name}!', 
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                          Text('Save ₹${ref.read(comboDealProvider.notifier).calculateComboDiscount(eligibleCombo, cartItems).toStringAsFixed(0)}',
                            style: const TextStyle(color: Colors.green)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

            // Available Combos
            Text('Available Combos:', style: TextStyle(color: Colors.white54, fontSize: 12)),
            const SizedBox(height: 8),
            ...combos.map((combo) => _ComboCard(
              combo: combo,
              isEligible: combo == eligibleCombo,
              discount: ref.read(comboDealProvider.notifier).calculateComboDiscount(combo, cartItems),
              onSelect: () => Navigator.pop(context, combo),
            )),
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

class _ComboCard extends StatelessWidget {
  final ComboDeal combo;
  final bool isEligible;
  final double discount;
  final VoidCallback onSelect;

  const _ComboCard({
    required this.combo,
    required this.isEligible,
    required this.discount,
    required this.onSelect,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      color: isEligible ? Colors.green.withOpacity(0.2) : Colors.white.withOpacity(0.05),
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: _getComboColor(combo.type),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Icon(_getComboIcon(combo.type), color: Colors.white, size: 20),
        ),
        title: Text(combo.name, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
        subtitle: Text(_getComboDescription(combo), style: const TextStyle(color: Colors.white54, fontSize: 12)),
        trailing: isEligible
            ? ElevatedButton(
                style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
                onPressed: onSelect,
                child: const Text('Apply'),
              )
            : Text(
                discount > 0 ? '-₹${discount.toStringAsFixed(0)}' : 'N/A',
                style: TextStyle(color: discount > 0 ? Colors.amber : Colors.white38),
              ),
      ),
    );
  }

  Color _getComboColor(ComboType type) {
    switch (type) {
      case ComboType.fixedPrice: return Colors.purple;
      case ComboType.percentOff: return Colors.orange;
      case ComboType.buyXGetY: return Colors.blue;
      case ComboType.bundleDiscount: return Colors.teal;
    }
  }

  IconData _getComboIcon(ComboType type) {
    switch (type) {
      case ComboType.fixedPrice: return Icons.fastfood;
      case ComboType.percentOff: return Icons.percent;
      case ComboType.buyXGetY: return Icons.redeem;
      case ComboType.bundleDiscount: return Icons.inventory_2;
    }
  }

  String _getComboDescription(ComboDeal combo) {
    switch (combo.type) {
      case ComboType.fixedPrice: return 'Complete meal at ₹${combo.price.toStringAsFixed(0)}';
      case ComboType.percentOff: return '${combo.discountPercent.toStringAsFixed(0)}% off on eligible items';
      case ComboType.buyXGetY: return 'Buy ${combo.buyQty} Get ${combo.getQty} Free';
      case ComboType.bundleDiscount: return 'Buy 3+ items for extra discount';
    }
  }
}
