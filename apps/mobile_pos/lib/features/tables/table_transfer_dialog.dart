import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/models/table.dart';

/// Dialog to transfer an order from one table to another.
class TableTransferDialog extends ConsumerStatefulWidget {
  final String fromTableId;
  final String fromTableName;

  const TableTransferDialog({
    super.key,
    required this.fromTableId,
    required this.fromTableName,
  });

  static Future<bool> show(BuildContext context, String tableId, String tableName) async {
    final result = await showDialog<bool>(
      context: context,
      builder: (_) => TableTransferDialog(fromTableId: tableId, fromTableName: tableName),
    );
    return result ?? false;
  }

  @override
  ConsumerState<TableTransferDialog> createState() => _TableTransferDialogState();
}

class _TableTransferDialogState extends ConsumerState<TableTransferDialog> {
  String? selectedTableId;

  @override
  Widget build(BuildContext context) {
    final tables = ref.watch(tableProvider);
    final vacantTables = tables.where((t) => t.status == TableStatus.vacant && t.id != widget.fromTableId).toList();

    return AlertDialog(
      backgroundColor: const Color(0xFF1E293B),
      title: Row(
        children: [
          const Icon(Icons.swap_horiz, color: Colors.amber),
          const SizedBox(width: 12),
          Text('Transfer Order', style: GoogleFonts.outfit(color: Colors.white)),
        ],
      ),
      content: SizedBox(
        width: 350,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // From Table
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.orange.withOpacity(0.2),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  const Icon(Icons.table_bar, color: Colors.orange),
                  const SizedBox(width: 12),
                  Text('From: ${widget.fromTableName}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                ],
              ),
            ),
            const SizedBox(height: 16),
            const Icon(Icons.arrow_downward, color: Colors.white38),
            const SizedBox(height: 16),

            // Select Destination
            Text('Select destination table:', style: TextStyle(color: Colors.white54)),
            const SizedBox(height: 12),

            if (vacantTables.isEmpty)
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.red.withOpacity(0.2),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.warning, color: Colors.red),
                    SizedBox(width: 8),
                    Text('No vacant tables available', style: TextStyle(color: Colors.red)),
                  ],
                ),
              )
            else
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: vacantTables.map((table) {
                  final isSelected = selectedTableId == table.id;
                  return GestureDetector(
                    onTap: () => setState(() => selectedTableId = table.id),
                    child: Container(
                      width: 70,
                      height: 70,
                      decoration: BoxDecoration(
                        color: isSelected ? Colors.green : Colors.white.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: isSelected ? Colors.green : Colors.white24,
                          width: 2,
                        ),
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(table.name, style: TextStyle(
                            color: isSelected ? Colors.white : Colors.white70,
                            fontWeight: FontWeight.bold,
                            fontSize: 18,
                          )),
                          Text('${table.capacity} pax', style: TextStyle(
                            color: isSelected ? Colors.white70 : Colors.white38,
                            fontSize: 10,
                          )),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context, false),
          child: const Text('Cancel', style: TextStyle(color: Colors.white54)),
        ),
        ElevatedButton(
          style: ElevatedButton.styleFrom(
            backgroundColor: selectedTableId != null ? Colors.green : Colors.grey,
          ),
          onPressed: selectedTableId != null ? () {
            ref.read(tableProvider.notifier).transferOrder(widget.fromTableId, selectedTableId!);
            Navigator.pop(context, true);
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('Order transferred to Table ${tables.firstWhere((t) => t.id == selectedTableId).name}')),
            );
          } : null,
          child: const Text('Transfer'),
        ),
      ],
    );
  }
}
