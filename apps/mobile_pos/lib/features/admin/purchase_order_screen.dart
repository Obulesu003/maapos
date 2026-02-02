import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/models/purchase_order.dart';

class PurchaseOrderScreen extends ConsumerWidget {
  const PurchaseOrderScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final orders = ref.watch(purchaseOrderProvider);
    final suppliers = ref.watch(supplierProvider);

    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        title: Text('Purchase Orders', style: GoogleFonts.outfit(color: Colors.white)),
        backgroundColor: const Color(0xFF1E293B),
        iconTheme: const IconThemeData(color: Colors.white),
        actions: [
          IconButton(
            icon: const Icon(Icons.add),
            onPressed: () => _showCreatePODialog(context, ref, suppliers),
          ),
        ],
      ),
      body: orders.isEmpty
          ? Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.receipt_long, color: Colors.white24, size: 64),
                  const SizedBox(height: 16),
                  Text('No Purchase Orders', style: GoogleFonts.outfit(color: Colors.white30, fontSize: 18)),
                  const SizedBox(height: 8),
                  ElevatedButton.icon(
                    icon: const Icon(Icons.add),
                    label: const Text('Create First PO'),
                    style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
                    onPressed: () => _showCreatePODialog(context, ref, suppliers),
                  ),
                ],
              ),
            )
          : ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: orders.length,
              itemBuilder: (context, index) => _POCard(order: orders[index]),
            ),
    );
  }

  void _showCreatePODialog(BuildContext context, WidgetRef ref, List<Supplier> suppliers) {
    Supplier? selectedSupplier;
    final itemsController = TextEditingController(text: 'Tomatoes 10kg, Onions 5kg');

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1E293B),
        title: Text('Create Purchase Order', style: GoogleFonts.outfit(color: Colors.white)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            DropdownButtonFormField<Supplier>(
              dropdownColor: const Color(0xFF1E293B),
              style: const TextStyle(color: Colors.white),
              decoration: const InputDecoration(
                labelText: 'Supplier',
                labelStyle: TextStyle(color: Colors.white54),
              ),
              items: suppliers.map((s) => DropdownMenuItem(
                value: s,
                child: Text(s.name),
              )).toList(),
              onChanged: (val) => selectedSupplier = val,
            ),
            const SizedBox(height: 16),
            TextField(
              controller: itemsController,
              maxLines: 3,
              style: const TextStyle(color: Colors.white),
              decoration: const InputDecoration(
                labelText: 'Items (one per line)',
                labelStyle: TextStyle(color: Colors.white54),
                hintText: 'Tomatoes 10kg\nOnions 5kg',
                hintStyle: TextStyle(color: Colors.white24),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel', style: TextStyle(color: Colors.white54)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
            onPressed: () {
              if (selectedSupplier != null) {
                final po = PurchaseOrder(
                  id: 'PO-${DateTime.now().millisecondsSinceEpoch}',
                  supplierId: selectedSupplier!.id,
                  supplierName: selectedSupplier!.name,
                  items: [
                    POItem(ingredientId: 'ing-1', ingredientName: 'Tomatoes', quantity: 10, unit: 'kg', unitPrice: 40),
                    POItem(ingredientId: 'ing-2', ingredientName: 'Onions', quantity: 5, unit: 'kg', unitPrice: 30),
                  ],
                  status: POStatus.draft,
                  createdAt: DateTime.now(),
                );
                ref.read(purchaseOrderProvider.notifier).createPO(po);
                Navigator.pop(ctx);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Purchase Order created!')),
                );
              }
            },
            child: const Text('Create'),
          ),
        ],
      ),
    );
  }
}

class _POCard extends ConsumerWidget {
  final PurchaseOrder order;
  const _POCard({required this.order});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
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
                Text(order.id, style: GoogleFonts.outfit(color: Colors.white, fontWeight: FontWeight.bold)),
                _StatusBadge(order.status),
              ],
            ),
            const SizedBox(height: 8),
            Text(order.supplierName, style: const TextStyle(color: Colors.white70)),
            const SizedBox(height: 8),
            Text('${order.items.length} items • ₹${order.totalAmount.toStringAsFixed(0)}', 
              style: const TextStyle(color: Colors.white54)),
            const SizedBox(height: 12),
            Row(
              children: [
                if (order.status == POStatus.draft)
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(backgroundColor: Colors.blue),
                    onPressed: () => ref.read(purchaseOrderProvider.notifier).updateStatus(order.id, POStatus.sent),
                    child: const Text('Send to Supplier'),
                  ),
                if (order.status == POStatus.sent)
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(backgroundColor: Colors.orange),
                    onPressed: () => ref.read(purchaseOrderProvider.notifier).updateStatus(order.id, POStatus.confirmed),
                    child: const Text('Mark Confirmed'),
                  ),
                if (order.status == POStatus.confirmed)
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
                    onPressed: () => ref.read(purchaseOrderProvider.notifier).updateStatus(order.id, POStatus.received),
                    child: const Text('Mark Received'),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  final POStatus status;
  const _StatusBadge(this.status);

  @override
  Widget build(BuildContext context) {
    Color color;
    switch (status) {
      case POStatus.draft: color = Colors.grey;
      case POStatus.sent: color = Colors.blue;
      case POStatus.confirmed: color = Colors.orange;
      case POStatus.received: color = Colors.green;
      case POStatus.cancelled: color = Colors.red;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withOpacity(0.2),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        status.name.toUpperCase(),
        style: TextStyle(color: color, fontSize: 10, fontWeight: FontWeight.bold),
      ),
    );
  }
}
