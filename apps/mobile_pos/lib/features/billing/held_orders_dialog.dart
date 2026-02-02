import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/models/held_order.dart';
import '../../core/models/local_order.dart';
import 'billing_screen.dart';

/// Dialog showing all held orders that can be recalled.
class HeldOrdersDialog extends ConsumerWidget {
  const HeldOrdersDialog({super.key});

  static Future<HeldOrder?> show(BuildContext context) {
    return showDialog<HeldOrder>(
      context: context,
      builder: (_) => const HeldOrdersDialog(),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final heldOrders = ref.watch(heldOrdersProvider);

    return AlertDialog(
      backgroundColor: const Color(0xFF1E293B),
      title: Row(
        children: [
          const Icon(Icons.pause_circle, color: Colors.orange),
          const SizedBox(width: 12),
          Text('Held Orders', style: GoogleFonts.outfit(color: Colors.white)),
          const Spacer(),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: Colors.orange.withOpacity(0.2),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text('${heldOrders.length}', style: const TextStyle(color: Colors.orange, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
      content: SizedBox(
        width: 400,
        height: 300,
        child: heldOrders.isEmpty
            ? Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Icon(Icons.inbox, color: Colors.white24, size: 48),
                    const SizedBox(height: 8),
                    Text('No held orders', style: TextStyle(color: Colors.white38)),
                  ],
                ),
              )
            : ListView.builder(
                itemCount: heldOrders.length,
                itemBuilder: (context, index) {
                  final order = heldOrders[index];
                  final minutesAgo = DateTime.now().difference(order.heldAt).inMinutes;
                  
                  return Card(
                    color: Colors.white.withOpacity(0.05),
                    margin: const EdgeInsets.only(bottom: 8),
                    child: ListTile(
                      leading: CircleAvatar(
                        backgroundColor: Colors.orange.withOpacity(0.2),
                        child: Text(order.tableName[0], style: const TextStyle(color: Colors.orange)),
                      ),
                      title: Text(order.tableName, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                      subtitle: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('${order.items.length} items • ₹${order.total.toStringAsFixed(0)}', 
                            style: const TextStyle(color: Colors.white54)),
                          Text('${minutesAgo}m ago', style: TextStyle(color: minutesAgo > 30 ? Colors.red : Colors.white38, fontSize: 12)),
                        ],
                      ),
                      trailing: ElevatedButton(
                        style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
                        onPressed: () {
                          final recalled = ref.read(heldOrdersProvider.notifier).recallOrder(order.id);
                          Navigator.pop(context, recalled);
                        },
                        child: const Text('Recall'),
                      ),
                    ),
                  );
                },
              ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Close', style: TextStyle(color: Colors.white54)),
        ),
      ],
    );
  }
}
