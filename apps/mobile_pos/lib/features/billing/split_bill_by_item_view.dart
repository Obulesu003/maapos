import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme/app_theme.dart';
import 'billing_screen.dart'; // for CartItem

class SplitBillByItemView extends StatefulWidget {
  final List<CartItem> items;
  final Function(List<List<CartItem>>) onSplitConfirmed;

  const SplitBillByItemView({super.key, required this.items, required this.onSplitConfirmed});

  @override
  State<SplitBillByItemView> createState() => _SplitBillByItemViewState();
}

class _SplitBillByItemViewState extends State<SplitBillByItemView> {
  // Simple Logic: 2 Bills (Bill A and Bill B) for now
  late List<CartItem> billA;
  late List<CartItem> billB;

  @override
  void initState() {
    super.initState();
    billA = List.from(widget.items);
    billB = [];
  }

  void _moveToB(CartItem item) {
    setState(() {
      billA.remove(item);
      billB.add(item);
    });
  }

  void _moveToA(CartItem item) {
    setState(() {
      billB.remove(item);
      billA.add(item);
    });
  }

  double _total(List<CartItem> items) => items.fold(0, (sum, i) => sum + i.total);

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SizedBox(
          height: 300,
          child: Row(
            children: [
              // BILL A
              Expanded(child: _buildBillColumn('Bill #1', billA, Colors.blue, _moveToB)),
              const VerticalDivider(width: 32, color: Colors.white10),
              // BILL B
              Expanded(child: _buildBillColumn('Bill #2', billB, Colors.purple, _moveToA)),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.amber.withOpacity(0.1),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: Colors.amber.withOpacity(0.3)),
          ),
          child: const Text(
            'Tap items to move them between bills',
            style: TextStyle(color: Colors.amber, fontSize: 12),
          ),
        ),
      ],
    );
  }

  Widget _buildBillColumn(String title, List<CartItem> items, Color color, Function(CartItem) onItemTap) {
    return Container(
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withOpacity(0.3)),
      ),
      child: Column(
        children: [
          // Header
          Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(title, style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                Text('₹${_total(items).toStringAsFixed(0)}', style: TextStyle(color: color, fontWeight: FontWeight.bold)),
              ],
            ),
          ),
          const Divider(height: 1, color: Colors.white10),
          
          // List
          Expanded(
            child: items.isEmpty 
              ? Center(child: Text('Empty', style: TextStyle(color: Colors.white24)))
              : ListView.builder(
                  padding: const EdgeInsets.all(8),
                  itemCount: items.length,
                  itemBuilder: (context, index) {
                    final item = items[index];
                    return GestureDetector(
                      onTap: () => onItemTap(item),
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 8),
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: AppTheme.kSurface,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                              decoration: BoxDecoration(color: Colors.white10, borderRadius: BorderRadius.circular(4)),
                              child: Text('${item.quantity}x', style: TextStyle(color: Colors.white70, fontSize: 10)),
                            ),
                            const SizedBox(width: 8),
                            Expanded(child: Text(item.product.name, style: TextStyle(color: Colors.white, fontSize: 12))),
                            Text('₹${item.total.toStringAsFixed(0)}', style: TextStyle(color: Colors.white70, fontSize: 12)),
                          ],
                        ),
                      ),
                    );
                  },
                ),
          ),
        ],
      ),
    );
  }
}
