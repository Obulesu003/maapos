import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/models/wastage.dart';

class WastageScreen extends ConsumerWidget {
  const WastageScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final wastageList = ref.watch(wastageProvider);
    final todayCost = ref.read(wastageProvider.notifier).getTodayCost();

    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        title: Text('Wastage Tracking', style: GoogleFonts.outfit(color: Colors.white)),
        backgroundColor: const Color(0xFF1E293B),
        iconTheme: const IconThemeData(color: Colors.white),
        actions: [
          Container(
            margin: const EdgeInsets.only(right: 16),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: Colors.red.withOpacity(0.2),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(
              children: [
                const Icon(Icons.warning, color: Colors.red, size: 18),
                const SizedBox(width: 4),
                Text('Today: ₹${todayCost.toStringAsFixed(0)}', 
                  style: const TextStyle(color: Colors.red, fontWeight: FontWeight.bold)),
              ],
            ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: Colors.red,
        icon: const Icon(Icons.add),
        label: const Text('Record Wastage'),
        onPressed: () => _showRecordWastageDialog(context, ref),
      ),
      body: wastageList.isEmpty
          ? Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.eco, color: Colors.green, size: 64),
                  const SizedBox(height: 16),
                  Text('No wastage recorded', style: GoogleFonts.outfit(color: Colors.white30, fontSize: 18)),
                  const Text('Great job keeping waste low!', style: TextStyle(color: Colors.green)),
                ],
              ),
            )
          : ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: wastageList.length,
              itemBuilder: (context, index) {
                final entry = wastageList[index];
                return _WastageCard(entry: entry);
              },
            ),
    );
  }

  void _showRecordWastageDialog(BuildContext context, WidgetRef ref) {
    final ingredientController = TextEditingController();
    final quantityController = TextEditingController();
    WastageReason selectedReason = WastageReason.expired;

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1E293B),
        title: Text('Record Wastage', style: GoogleFonts.outfit(color: Colors.white)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: ingredientController,
              style: const TextStyle(color: Colors.white),
              decoration: const InputDecoration(
                labelText: 'Ingredient Name',
                labelStyle: TextStyle(color: Colors.white54),
              ),
            ),
            TextField(
              controller: quantityController,
              keyboardType: TextInputType.number,
              style: const TextStyle(color: Colors.white),
              decoration: const InputDecoration(
                labelText: 'Quantity (kg/L)',
                labelStyle: TextStyle(color: Colors.white54),
              ),
            ),
            const SizedBox(height: 16),
            DropdownButtonFormField<WastageReason>(
              value: selectedReason,
              dropdownColor: const Color(0xFF1E293B),
              style: const TextStyle(color: Colors.white),
              decoration: const InputDecoration(
                labelText: 'Reason',
                labelStyle: TextStyle(color: Colors.white54),
              ),
              items: WastageReason.values.map((r) => DropdownMenuItem(
                value: r,
                child: Text(r.name.replaceAllMapped(
                  RegExp(r'([A-Z])'), (m) => ' ${m.group(0)}'
                ).trim()),
              )).toList(),
              onChanged: (val) => selectedReason = val!,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel', style: TextStyle(color: Colors.white54)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            onPressed: () {
              final qty = double.tryParse(quantityController.text) ?? 0;
              final entry = WastageEntry(
                id: 'waste-${DateTime.now().millisecondsSinceEpoch}',
                ingredientId: 'ing-1',
                ingredientName: ingredientController.text,
                quantity: qty,
                unit: 'kg',
                reason: selectedReason,
                recordedBy: 'Current User',
                recordedAt: DateTime.now(),
                estimatedCost: qty * 50, // Assume ₹50/kg avg
              );
              ref.read(wastageProvider.notifier).recordWastage(entry);
              Navigator.pop(ctx);
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Wastage recorded')),
              );
            },
            child: const Text('Record'),
          ),
        ],
      ),
    );
  }
}

class _WastageCard extends StatelessWidget {
  final WastageEntry entry;
  const _WastageCard({required this.entry});

  @override
  Widget build(BuildContext context) {
    return Card(
      color: const Color(0xFF1E293B),
      margin: const EdgeInsets.only(bottom: 12),
      child: ListTile(
        leading: CircleAvatar(
          backgroundColor: Colors.red.withOpacity(0.2),
          child: const Icon(Icons.delete_outline, color: Colors.red),
        ),
        title: Text(entry.ingredientName, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('${entry.quantity} ${entry.unit} • ${entry.reason.name}', 
              style: const TextStyle(color: Colors.white54)),
            Text('by ${entry.recordedBy}', style: const TextStyle(color: Colors.white38, fontSize: 12)),
          ],
        ),
        trailing: Text('-₹${entry.estimatedCost.toStringAsFixed(0)}', 
          style: const TextStyle(color: Colors.red, fontWeight: FontWeight.bold, fontSize: 16)),
      ),
    );
  }
}
