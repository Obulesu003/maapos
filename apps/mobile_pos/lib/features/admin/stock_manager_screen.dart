import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/providers/inventory_provider.dart';
import '../../core/models/ingredient.dart';

class StockManagerScreen extends ConsumerWidget {
  const StockManagerScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final inventory = ref.watch(inventoryProvider);
    final lowStockItems = inventory.where((i) => i.isLowStock).toList();

    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        title: Text('Stock Manager', style: GoogleFonts.outfit(color: Colors.white)),
        backgroundColor: const Color(0xFF1E293B),
        iconTheme: const IconThemeData(color: Colors.white),
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Low Stock Alert Banner
          if (lowStockItems.isNotEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              color: Colors.red.withOpacity(0.2),
              child: Row(
                children: [
                  const Icon(Icons.warning_amber, color: Colors.red),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      '⚠️ ${lowStockItems.length} items are running low!',
                      style: GoogleFonts.inter(color: Colors.red, fontWeight: FontWeight.bold),
                    ),
                  ),
                ],
              ),
            ),

          // Stock List
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: inventory.length,
              itemBuilder: (context, index) {
                final ing = inventory[index];
                return _StockCard(ingredient: ing, ref: ref);
              },
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        backgroundColor: const Color(0xFF6366F1),
        onPressed: () => _showAddStockDialog(context, ref),
        child: const Icon(Icons.add, color: Colors.white),
      ),
    );
  }

  void _showAddStockDialog(BuildContext context, WidgetRef ref) {
    final inventory = ref.read(inventoryProvider);
    String? selectedId;
    final qtyCtrl = TextEditingController();

    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: const Color(0xFF1E293B),
        title: const Text('Add Stock', style: TextStyle(color: Colors.white)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            DropdownButtonFormField<String>(
              dropdownColor: const Color(0xFF1E293B),
              style: const TextStyle(color: Colors.white),
              decoration: const InputDecoration(
                labelText: 'Select Ingredient',
                labelStyle: TextStyle(color: Colors.white54),
              ),
              items: inventory.map((i) => DropdownMenuItem(
                value: i.id,
                child: Text(i.name),
              )).toList(),
              onChanged: (val) => selectedId = val,
            ),
            const SizedBox(height: 16),
            TextField(
              controller: qtyCtrl,
              keyboardType: TextInputType.number,
              style: const TextStyle(color: Colors.white),
              decoration: const InputDecoration(
                labelText: 'Quantity to Add',
                labelStyle: TextStyle(color: Colors.white54),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () {
              if (selectedId != null && qtyCtrl.text.isNotEmpty) {
                ref.read(inventoryProvider.notifier).addStock(
                  selectedId!,
                  double.tryParse(qtyCtrl.text) ?? 0,
                );
                Navigator.pop(context);
              }
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }
}

class _StockCard extends StatelessWidget {
  final Ingredient ingredient;
  final WidgetRef ref;

  const _StockCard({required this.ingredient, required this.ref});

  @override
  Widget build(BuildContext context) {
    final isLow = ingredient.isLowStock;
    final percentage = (ingredient.currentStock / (ingredient.minStock * 5)).clamp(0.0, 1.0);

    return Card(
      color: const Color(0xFF1E293B),
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  ingredient.name,
                  style: GoogleFonts.outfit(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: isLow ? Colors.red.withOpacity(0.2) : Colors.green.withOpacity(0.2),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    isLow ? 'LOW' : 'OK',
                    style: TextStyle(
                      color: isLow ? Colors.red : Colors.green,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              '${ingredient.currentStock.toStringAsFixed(0)} ${ingredient.unit} (Min: ${ingredient.minStock.toStringAsFixed(0)})',
              style: const TextStyle(color: Colors.white54),
            ),
            const SizedBox(height: 12),
            // Progress Bar
            LinearProgressIndicator(
              value: percentage,
              backgroundColor: Colors.white10,
              color: isLow ? Colors.red : const Color(0xFF22C55E),
              minHeight: 8,
              borderRadius: BorderRadius.circular(4),
            ),
          ],
        ),
      ),
    );
  }
}
