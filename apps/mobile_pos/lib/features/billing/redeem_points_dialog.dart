import 'package:flutter/material.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/maa_button.dart';

class RedeemPointsDialog extends StatefulWidget {
  final int availablePoints;
  final double currentBillTotal;

  const RedeemPointsDialog({
    super.key, 
    required this.availablePoints,
    required this.currentBillTotal,
  });

  @override
  State<RedeemPointsDialog> createState() => _RedeemPointsDialogState();
}

class _RedeemPointsDialogState extends State<RedeemPointsDialog> {
  // Logic: 10 Points = 1 Rupee
  static const int kPointsPerRupee = 10;
  
  late int _pointsToRedeem;
  late double _discountValue;

  @override
  void initState() {
    super.initState();
    // Default to max redeemable (capped by bill total)
    double maxDiscountByPoints = widget.availablePoints / kPointsPerRupee;
    double maxDiscount = maxDiscountByPoints > widget.currentBillTotal 
        ? widget.currentBillTotal 
        : maxDiscountByPoints;
        
    _discountValue = maxDiscount;
    _pointsToRedeem = (_discountValue * kPointsPerRupee).toInt();
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: AppTheme.kSurface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Container(
        width: 350,
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.loyalty, size: 48, color: Colors.amber),
            const SizedBox(height: 16),
            const Text(
              'Redeem Loyalty Points',
              style: TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Text(
              'Available Balance: ${widget.availablePoints} Pts',
              style: const TextStyle(color: Colors.white54),
            ),
            const SizedBox(height: 24),

            // Calculation
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppTheme.kSurfaceHighlight,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Column(
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Redeeming', style: TextStyle(color: Colors.white70)),
                      Text(
                        '$_pointsToRedeem Pts', 
                        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)
                      ),
                    ],
                  ),
                  const Divider(color: Colors.white10, height: 24),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Discount Value', style: TextStyle(color: Colors.white70)),
                      Text(
                        '₹${_discountValue.toStringAsFixed(0)}', 
                        style: const TextStyle(color: AppTheme.kSuccess, fontWeight: FontWeight.bold, fontSize: 18)
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            const Text(
              'Conversion: 10 Points = ₹1',
              style: TextStyle(color: Colors.white24, fontSize: 12),
            ),

            const SizedBox(height: 24),
            Row(
              children: [
                Expanded(
                  child: TextButton(
                    onPressed: () => Navigator.pop(context),
                    child: const Text('Cancel', style: TextStyle(color: Colors.white54)),
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: MaaButton(
                    text: 'Apply Discount',
                    onPressed: () => Navigator.pop(context, _discountValue),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
