import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';

// --- Table Model ---
class RestaurantTable {
  final String id;
  final String name;
  final int capacity;
  double x; // Position on floor plan
  double y;
  TableStatus status;
  String? currentOrderId;

  RestaurantTable({
    required this.id,
    required this.name,
    required this.capacity,
    this.x = 0,
    this.y = 0,
    this.status = TableStatus.available,
    this.currentOrderId,
  });
}

enum TableStatus {
  available,
  occupied,
  reserved,
  cleaning,
}

// --- State ---
final floorPlanProvider = StateNotifierProvider<FloorPlanNotifier, List<RestaurantTable>>((ref) {
  return FloorPlanNotifier();
});

class FloorPlanNotifier extends StateNotifier<List<RestaurantTable>> {
  FloorPlanNotifier() : super(_initialTables);

  static final _initialTables = [
    RestaurantTable(id: 't1', name: 'T1', capacity: 2, x: 50, y: 50, status: TableStatus.available),
    RestaurantTable(id: 't2', name: 'T2', capacity: 4, x: 180, y: 50, status: TableStatus.occupied),
    RestaurantTable(id: 't3', name: 'T3', capacity: 4, x: 310, y: 50, status: TableStatus.available),
    RestaurantTable(id: 't4', name: 'T4', capacity: 6, x: 440, y: 50, status: TableStatus.reserved),
    RestaurantTable(id: 't5', name: 'T5', capacity: 2, x: 50, y: 180, status: TableStatus.occupied),
    RestaurantTable(id: 't6', name: 'T6', capacity: 4, x: 180, y: 180, status: TableStatus.available),
    RestaurantTable(id: 't7', name: 'T7', capacity: 4, x: 310, y: 180, status: TableStatus.cleaning),
    RestaurantTable(id: 't8', name: 'T8', capacity: 8, x: 440, y: 180, status: TableStatus.available),
    RestaurantTable(id: 't9', name: 'T9', capacity: 2, x: 50, y: 310, status: TableStatus.available),
    RestaurantTable(id: 't10', name: 'T10', capacity: 4, x: 180, y: 310, status: TableStatus.occupied),
  ];

  void updateTablePosition(String id, double x, double y) {
    state = [
      for (final t in state)
        if (t.id == id) RestaurantTable(
          id: t.id, name: t.name, capacity: t.capacity,
          x: x, y: y, status: t.status, currentOrderId: t.currentOrderId,
        ) else t
    ];
  }

  void updateTableStatus(String id, TableStatus status) {
    state = [
      for (final t in state)
        if (t.id == id) RestaurantTable(
          id: t.id, name: t.name, capacity: t.capacity,
          x: t.x, y: t.y, status: status, currentOrderId: t.currentOrderId,
        ) else t
    ];
  }
}

// --- UI ---
class FloorPlanScreen extends ConsumerWidget {
  const FloorPlanScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tables = ref.watch(floorPlanProvider);

    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        title: Text('Floor Plan', style: GoogleFonts.outfit(color: Colors.white)),
        backgroundColor: const Color(0xFF1E293B),
        iconTheme: const IconThemeData(color: Colors.white),
        actions: [
          _LegendBadge(TableStatus.available, 'Available'),
          _LegendBadge(TableStatus.occupied, 'Occupied'),
          _LegendBadge(TableStatus.reserved, 'Reserved'),
          _LegendBadge(TableStatus.cleaning, 'Cleaning'),
        ],
      ),
      body: InteractiveViewer(
        minScale: 0.5,
        maxScale: 2.0,
        child: Stack(
          children: [
            // Grid Background
            CustomPaint(
              size: const Size(800, 600),
              painter: _GridPainter(),
            ),
            // Tables
            ...tables.map((table) => Positioned(
              left: table.x,
              top: table.y,
              child: _TableWidget(table: table),
            )),
          ],
        ),
      ),
    );
  }
}

class _LegendBadge extends StatelessWidget {
  final TableStatus status;
  final String label;
  const _LegendBadge(this.status, this.label);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8),
      child: Row(
        children: [
          Container(
            width: 12, height: 12,
            decoration: BoxDecoration(
              color: _getStatusColor(status),
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 4),
          Text(label, style: const TextStyle(color: Colors.white54, fontSize: 12)),
        ],
      ),
    );
  }
}

class _TableWidget extends ConsumerWidget {
  final RestaurantTable table;
  const _TableWidget({required this.table});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return GestureDetector(
      onTap: () => _showTableActions(context, ref),
      child: Container(
        width: 100,
        height: 100,
        decoration: BoxDecoration(
          color: _getStatusColor(table.status).withOpacity(0.2),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: _getStatusColor(table.status), width: 2),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              table.name,
              style: GoogleFonts.outfit(
                color: Colors.white,
                fontSize: 24,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 4),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.person, color: Colors.white54, size: 16),
                const SizedBox(width: 4),
                Text('${table.capacity}', style: const TextStyle(color: Colors.white54)),
              ],
            ),
            const SizedBox(height: 4),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              decoration: BoxDecoration(
                color: _getStatusColor(table.status),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                table.status.name.toUpperCase(),
                style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showTableActions(BuildContext context, WidgetRef ref) {
    showModalBottomSheet(
      context: context,
      backgroundColor: const Color(0xFF1E293B),
      builder: (_) => Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('${table.name} Actions', style: GoogleFonts.outfit(color: Colors.white, fontSize: 20)),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: TableStatus.values.map((status) => 
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: _getStatusColor(status),
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  ),
                  onPressed: () {
                    ref.read(floorPlanProvider.notifier).updateTableStatus(table.id, status);
                    Navigator.pop(context);
                  },
                  child: Text(status.name, style: const TextStyle(color: Colors.white)),
                ),
              ).toList(),
            ),
          ],
        ),
      ),
    );
  }
}

Color _getStatusColor(TableStatus status) {
  switch (status) {
    case TableStatus.available: return Colors.green;
    case TableStatus.occupied: return Colors.red;
    case TableStatus.reserved: return Colors.orange;
    case TableStatus.cleaning: return Colors.blue;
  }
}

class _GridPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = Colors.white10
      ..strokeWidth = 1;

    // Draw grid lines
    for (double x = 0; x <= size.width; x += 50) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), paint);
    }
    for (double y = 0; y <= size.height; y += 50) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), paint);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
