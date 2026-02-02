import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/models/table.dart';

/// Dialog to merge multiple tables into one for large parties.
class TableMergeDialog extends ConsumerStatefulWidget {
  const TableMergeDialog({super.key});

  static Future<bool> show(BuildContext context) async {
    final result = await showDialog<bool>(
      context: context,
      builder: (_) => const TableMergeDialog(),
    );
    return result ?? false;
  }

  @override
  ConsumerState<TableMergeDialog> createState() => _TableMergeDialogState();
}

class _TableMergeDialogState extends ConsumerState<TableMergeDialog> {
  final Set<String> selectedTableIds = {};

  @override
  Widget build(BuildContext context) {
    final tables = ref.watch(tableProvider);
    // Show only occupied tables for merging
    final occupiedTables = tables.where((t) => t.status == TableStatus.occupied).toList();

    return AlertDialog(
      backgroundColor: const Color(0xFF1E293B),
      title: Row(
        children: [
          const Icon(Icons.merge, color: Colors.purple),
          const SizedBox(width: 12),
          Text('Merge Tables', style: GoogleFonts.outfit(color: Colors.white)),
        ],
      ),
      content: SizedBox(
        width: 400,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Select tables to merge (2 or more):',
              style: TextStyle(color: Colors.white54),
            ),
            const SizedBox(height: 16),
            
            if (occupiedTables.length < 2)
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.amber.withOpacity(0.2),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.info_outline, color: Colors.amber),
                    SizedBox(width: 8),
                    Text('Need at least 2 occupied tables to merge', 
                      style: TextStyle(color: Colors.amber)),
                  ],
                ),
              )
            else
              Wrap(
                spacing: 12,
                runSpacing: 12,
                children: occupiedTables.map((table) {
                  final isSelected = selectedTableIds.contains(table.id);
                  return GestureDetector(
                    onTap: () {
                      setState(() {
                        if (isSelected) {
                          selectedTableIds.remove(table.id);
                        } else {
                          selectedTableIds.add(table.id);
                        }
                      });
                    },
                    child: Container(
                      width: 80,
                      height: 80,
                      decoration: BoxDecoration(
                        color: isSelected ? Colors.purple : Colors.orange.withOpacity(0.2),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: isSelected ? Colors.purple : Colors.orange,
                          width: 2,
                        ),
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          if (isSelected)
                            const Icon(Icons.check_circle, color: Colors.white, size: 20),
                          Text(table.name, style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 20,
                          )),
                          Text('${table.capacity} pax', style: TextStyle(
                            color: Colors.white70,
                            fontSize: 10,
                          )),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),

            if (selectedTableIds.length >= 2) ...[
              const SizedBox(height: 24),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.green.withOpacity(0.2),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.group, color: Colors.green),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Combined capacity: ${_getTotalCapacity(tables)} pax',
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                          Text('Orders will be consolidated to primary table',
                            style: TextStyle(color: Colors.white54, fontSize: 12)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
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
            backgroundColor: selectedTableIds.length >= 2 ? Colors.purple : Colors.grey,
          ),
          onPressed: selectedTableIds.length >= 2 ? () {
            final primaryTableId = selectedTableIds.first;
            ref.read(tableProvider.notifier).mergeTables(
              selectedTableIds.toList(),
              primaryTableId,
            );
            Navigator.pop(context, true);
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('${selectedTableIds.length} tables merged!')),
            );
          } : null,
          child: const Text('Merge Tables'),
        ),
      ],
    );
  }

  int _getTotalCapacity(List<RestaurantTable> tables) {
    return tables
        .where((t) => selectedTableIds.contains(t.id))
        .fold(0, (sum, t) => sum + t.capacity);
  }
}
