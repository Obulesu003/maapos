import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'dart:async';

/// Kitchen station types for routing.
enum KitchenStation {
  hot,    // Main kitchen (curries, grills)
  cold,   // Salads, desserts
  bar,    // Drinks, cocktails
  prep,   // Preparation station
}

/// KDS Order with station routing.
class KdsOrder {
  final String id;
  final String tableName;
  final List<KdsItem> items;
  final DateTime placedAt;
  final String status; // new, preparing, ready

  KdsOrder({
    required this.id,
    required this.tableName,
    required this.items,
    required this.placedAt,
    this.status = 'new',
  });

  /// Filter items by station.
  List<KdsItem> getItemsForStation(KitchenStation station) {
    return items.where((item) => item.station == station).toList();
  }

  int get ageMinutes => DateTime.now().difference(placedAt).inMinutes;
}

/// KDS Item with station assignment.
class KdsItem {
  final String name;
  final int quantity;
  final KitchenStation station;
  final List<String> modifiers;
  bool isDone;

  KdsItem({
    required this.name,
    required this.quantity,
    required this.station,
    this.modifiers = const [],
    this.isDone = false,
  });
}

/// Provider for multi-station KDS.
final kdsStationProvider = StateNotifierProvider<KdsStationNotifier, List<KdsOrder>>((ref) {
  return KdsStationNotifier();
});

class KdsStationNotifier extends StateNotifier<List<KdsOrder>> {
  KdsStationNotifier() : super(_sampleOrders);

  static final _sampleOrders = [
    KdsOrder(
      id: 'KOT-1001',
      tableName: 'T3',
      placedAt: DateTime.now().subtract(const Duration(minutes: 8)),
      items: [
        KdsItem(name: 'Veg Burger', quantity: 2, station: KitchenStation.hot),
        KdsItem(name: 'Caesar Salad', quantity: 1, station: KitchenStation.cold),
        KdsItem(name: 'Mango Shake', quantity: 2, station: KitchenStation.bar),
      ],
    ),
    KdsOrder(
      id: 'KOT-1002',
      tableName: 'T7',
      placedAt: DateTime.now().subtract(const Duration(minutes: 4)),
      items: [
        KdsItem(name: 'Paneer Tikka', quantity: 1, station: KitchenStation.hot),
        KdsItem(name: 'Butter Naan', quantity: 4, station: KitchenStation.hot),
        KdsItem(name: 'Gulab Jamun', quantity: 2, station: KitchenStation.cold),
      ],
    ),
    KdsOrder(
      id: 'KOT-1003',
      tableName: 'T1',
      placedAt: DateTime.now().subtract(const Duration(minutes: 15)),
      items: [
        KdsItem(name: 'Pizza Margherita', quantity: 1, station: KitchenStation.hot),
        KdsItem(name: 'Coke', quantity: 2, station: KitchenStation.bar),
      ],
    ),
  ];

  /// Bump individual item.
  void bumpItem(String orderId, String itemName) {
    state = [
      for (final order in state)
        if (order.id == orderId)
          KdsOrder(
            id: order.id,
            tableName: order.tableName,
            placedAt: order.placedAt,
            status: order.status,
            items: [
              for (final item in order.items)
                if (item.name == itemName)
                  KdsItem(name: item.name, quantity: item.quantity, station: item.station, modifiers: item.modifiers, isDone: true)
                else item
            ],
          )
        else order
    ];
  }

  /// Bump entire order from a station.
  void bumpOrderForStation(String orderId, KitchenStation station) {
    state = [
      for (final order in state)
        if (order.id == orderId)
          KdsOrder(
            id: order.id,
            tableName: order.tableName,
            placedAt: order.placedAt,
            status: order.status,
            items: [
              for (final item in order.items)
                if (item.station == station)
                  KdsItem(name: item.name, quantity: item.quantity, station: item.station, modifiers: item.modifiers, isDone: true)
                else item
            ],
          )
        else order
    ];
  }

  /// Check if order is fully done.
  bool isOrderComplete(String orderId) {
    final order = state.firstWhere((o) => o.id == orderId);
    return order.items.every((item) => item.isDone);
  }

  /// Remove completed order.
  void removeOrder(String orderId) {
    state = state.where((o) => o.id != orderId).toList();
  }

  /// Get orders for specific station.
  List<KdsOrder> getOrdersForStation(KitchenStation station) {
    return state.where((order) => 
      order.items.any((item) => item.station == station && !item.isDone)
    ).toList();
  }
}

/// Multi-station KDS screen with tabs.
class MultiStationKdsScreen extends ConsumerStatefulWidget {
  const MultiStationKdsScreen({super.key});

  @override
  ConsumerState<MultiStationKdsScreen> createState() => _MultiStationKdsScreenState();
}

class _MultiStationKdsScreenState extends ConsumerState<MultiStationKdsScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        title: Text('Kitchen Display', style: GoogleFonts.outfit(color: Colors.white)),
        backgroundColor: const Color(0xFF1E293B),
        iconTheme: const IconThemeData(color: Colors.white),
        bottom: TabBar(
          controller: _tabController,
          indicatorColor: Colors.orange,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white54,
          tabs: const [
            Tab(icon: Icon(Icons.local_fire_department), text: 'HOT'),
            Tab(icon: Icon(Icons.ac_unit), text: 'COLD'),
            Tab(icon: Icon(Icons.local_bar), text: 'BAR'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _StationView(station: KitchenStation.hot),
          _StationView(station: KitchenStation.cold),
          _StationView(station: KitchenStation.bar),
        ],
      ),
    );
  }
}

class _StationView extends ConsumerWidget {
  final KitchenStation station;
  const _StationView({required this.station});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final allOrders = ref.watch(kdsStationProvider);
    final stationOrders = ref.read(kdsStationProvider.notifier).getOrdersForStation(station);

    if (stationOrders.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(_getStationIcon(station), color: Colors.green, size: 64),
            const SizedBox(height: 16),
            Text('All caught up!', style: GoogleFonts.outfit(color: Colors.green, fontSize: 24)),
            const Text('No pending orders', style: TextStyle(color: Colors.white38)),
          ],
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: stationOrders.length,
      itemBuilder: (context, index) {
        final order = stationOrders[index];
        final stationItems = order.getItemsForStation(station).where((i) => !i.isDone).toList();
        final color = _getAgeColor(order.ageMinutes);

        return Card(
          color: const Color(0xFF1E293B),
          margin: const EdgeInsets.only(bottom: 16),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: color.withOpacity(0.2),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(order.tableName, style: TextStyle(color: color, fontWeight: FontWeight.bold, fontSize: 18)),
                    ),
                    const SizedBox(width: 12),
                    Text(order.id, style: const TextStyle(color: Colors.white54)),
                    const Spacer(),
                    Text('${order.ageMinutes}m', style: TextStyle(color: color, fontWeight: FontWeight.bold, fontSize: 20)),
                  ],
                ),
                const Divider(color: Colors.white10),
                ...stationItems.map((item) => Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(
                    children: [
                      Text('${item.quantity}x', style: const TextStyle(color: Colors.amber, fontWeight: FontWeight.bold)),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(item.name, style: const TextStyle(color: Colors.white, fontSize: 16)),
                            if (item.modifiers.isNotEmpty)
                              Text(item.modifiers.join(', '), style: const TextStyle(color: Colors.orange, fontSize: 12)),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.check_circle_outline, color: Colors.green),
                        onPressed: () => ref.read(kdsStationProvider.notifier).bumpItem(order.id, item.name),
                      ),
                    ],
                  ),
                )),
                const SizedBox(height: 8),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
                    onPressed: () => ref.read(kdsStationProvider.notifier).bumpOrderForStation(order.id, station),
                    child: const Text('BUMP ALL'),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Color _getAgeColor(int minutes) {
    if (minutes < 5) return Colors.green;
    if (minutes < 10) return Colors.yellow;
    return Colors.red;
  }

  IconData _getStationIcon(KitchenStation station) {
    switch (station) {
      case KitchenStation.hot: return Icons.local_fire_department;
      case KitchenStation.cold: return Icons.ac_unit;
      case KitchenStation.bar: return Icons.local_bar;
      case KitchenStation.prep: return Icons.content_cut;
    }
  }
}
