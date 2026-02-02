import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Dialog to capture reason when voiding an item or order.
class VoidReasonDialog extends StatefulWidget {
  final String itemName;
  final bool isFullOrder;

  const VoidReasonDialog({
    super.key,
    required this.itemName,
    this.isFullOrder = false,
  });

  /// Show dialog and return the reason, or null if cancelled.
  static Future<String?> show(BuildContext context, String itemName, {bool isFullOrder = false}) {
    return showDialog<String>(
      context: context,
      builder: (_) => VoidReasonDialog(itemName: itemName, isFullOrder: isFullOrder),
    );
  }

  @override
  State<VoidReasonDialog> createState() => _VoidReasonDialogState();
}

class _VoidReasonDialogState extends State<VoidReasonDialog> {
  String? _selectedReason;
  final _customReasonController = TextEditingController();

  final _reasons = [
    'Customer changed mind',
    'Wrong order',
    'Item not available',
    'Poor quality/returns',
    'Duplicate entry',
    'Other',
  ];

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: const Color(0xFF1E293B),
      title: Row(
        children: [
          const Icon(Icons.cancel, color: Colors.red),
          const SizedBox(width: 12),
          Text(
            widget.isFullOrder ? 'Void Order' : 'Void Item',
            style: GoogleFonts.outfit(color: Colors.white),
          ),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Item: ${widget.itemName}',
            style: const TextStyle(color: Colors.white70),
          ),
          const SizedBox(height: 16),
          const Text('Select Reason:', style: TextStyle(color: Colors.white)),
          const SizedBox(height: 8),
          ..._reasons.map((reason) => RadioListTile<String>(
            title: Text(reason, style: const TextStyle(color: Colors.white)),
            value: reason,
            groupValue: _selectedReason,
            onChanged: (val) => setState(() => _selectedReason = val),
            activeColor: Colors.orange,
            dense: true,
          )),
          if (_selectedReason == 'Other') ...[
            const SizedBox(height: 8),
            TextField(
              controller: _customReasonController,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                hintText: 'Enter custom reason',
                hintStyle: const TextStyle(color: Colors.white30),
                filled: true,
                fillColor: Colors.white.withOpacity(0.1),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
              ),
            ),
          ],
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Cancel', style: TextStyle(color: Colors.white54)),
        ),
        ElevatedButton(
          style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
          onPressed: _selectedReason == null
              ? null
              : () {
                  final reason = _selectedReason == 'Other'
                      ? _customReasonController.text
                      : _selectedReason!;
                  Navigator.pop(context, reason);
                },
          child: const Text('Void Item'),
        ),
      ],
    );
  }
}
