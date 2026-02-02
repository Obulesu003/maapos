import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/providers/customer_provider.dart';
import '../../core/models/customer.dart';

/// Dialog to capture customer phone before payment for CRM.
class CustomerPhoneDialog extends ConsumerStatefulWidget {
  final double orderAmount;

  const CustomerPhoneDialog({
    super.key,
    required this.orderAmount,
  });

  /// Show dialog and return Customer (existing or new).
  static Future<Customer?> show(BuildContext context, double orderAmount) {
    return showDialog<Customer>(
      context: context,
      builder: (_) => CustomerPhoneDialog(orderAmount: orderAmount),
    );
  }

  @override
  ConsumerState<CustomerPhoneDialog> createState() => _CustomerPhoneDialogState();
}

class _CustomerPhoneDialogState extends ConsumerState<CustomerPhoneDialog> {
  final _phoneController = TextEditingController();
  final _nameController = TextEditingController();
  Customer? _foundCustomer;
  bool _isNewCustomer = false;

  void _lookupCustomer(String phone) {
    if (phone.length == 10) {
      final customer = ref.read(customerProvider.notifier).findByPhone(phone);
      setState(() {
        _foundCustomer = customer;
        _isNewCustomer = customer == null;
      });
    } else {
      setState(() {
        _foundCustomer = null;
        _isNewCustomer = false;
      });
    }
  }

  void _proceed() {
    final phone = _phoneController.text;
    if (phone.length != 10) return;

    Customer customer;
    if (_foundCustomer != null) {
      customer = _foundCustomer!;
    } else {
      customer = ref.read(customerProvider.notifier).getOrCreate(
        phone,
        name: _nameController.text.isNotEmpty ? _nameController.text : 'Guest',
      );
    }

    // Award points for this order
    ref.read(customerProvider.notifier).awardPoints(customer.id, widget.orderAmount);

    Navigator.pop(context, customer);
  }

  @override
  Widget build(BuildContext context) {
    final pointsToEarn = (widget.orderAmount / 100).floor();

    return AlertDialog(
      backgroundColor: const Color(0xFF1E293B),
      title: Row(
        children: [
          const Icon(Icons.person_add, color: Colors.blue),
          const SizedBox(width: 12),
          Text('Customer Details', style: GoogleFonts.outfit(color: Colors.white)),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Phone Input
          TextField(
            controller: _phoneController,
            keyboardType: TextInputType.phone,
            maxLength: 10,
            style: const TextStyle(color: Colors.white, fontSize: 20),
            decoration: InputDecoration(
              labelText: 'Phone Number',
              labelStyle: const TextStyle(color: Colors.white54),
              prefixIcon: const Icon(Icons.phone, color: Colors.white54),
              prefixText: '+91 ',
              prefixStyle: const TextStyle(color: Colors.white54),
              counterText: '',
              filled: true,
              fillColor: Colors.white.withOpacity(0.1),
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
            ),
            onChanged: _lookupCustomer,
          ),
          const SizedBox(height: 16),

          // Found Customer Banner
          if (_foundCustomer != null) ...[
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.green.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.green),
              ),
              child: Row(
                children: [
                  CircleAvatar(
                    backgroundColor: Colors.green,
                    child: Text(_foundCustomer!.name[0], style: const TextStyle(color: Colors.white)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Welcome Back!', style: const TextStyle(color: Colors.green, fontWeight: FontWeight.bold)),
                        Text(_foundCustomer!.name, style: GoogleFonts.outfit(color: Colors.white, fontSize: 18)),
                        Text('${_foundCustomer!.tier} • ${_foundCustomer!.loyaltyPoints} pts', style: const TextStyle(color: Colors.white54)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],

          // New Customer Name Input
          if (_isNewCustomer) ...[
            const SizedBox(height: 12),
            TextField(
              controller: _nameController,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                labelText: 'Customer Name (Optional)',
                labelStyle: const TextStyle(color: Colors.white54),
                prefixIcon: const Icon(Icons.badge, color: Colors.white54),
                filled: true,
                fillColor: Colors.white.withOpacity(0.1),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
              ),
            ),
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.blue.withOpacity(0.1),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Row(
                children: [
                  Icon(Icons.info_outline, color: Colors.blue, size: 18),
                  SizedBox(width: 8),
                  Text('New customer will be created', style: TextStyle(color: Colors.blue)),
                ],
              ),
            ),
          ],

          const SizedBox(height: 16),
          // Points Preview
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.amber.withOpacity(0.1),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.star, color: Colors.amber),
                const SizedBox(width: 8),
                Text('+$pointsToEarn points on this order!', style: const TextStyle(color: Colors.amber, fontWeight: FontWeight.bold)),
              ],
            ),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Skip', style: TextStyle(color: Colors.white54)),
        ),
        ElevatedButton(
          style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
          onPressed: _phoneController.text.length == 10 ? _proceed : null,
          child: const Text('Continue'),
        ),
      ],
    );
  }
}
