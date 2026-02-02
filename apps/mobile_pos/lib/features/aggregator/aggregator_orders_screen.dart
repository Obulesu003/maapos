import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/services/aggregator_service.dart';

/// Screen for managing aggregator orders (Zomato/Swiggy).
class AggregatorOrdersScreen extends ConsumerWidget {
  const AggregatorOrdersScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final orders = ref.watch(aggregatorOrdersProvider);
    final pendingOrders = orders.where((o) => o.status == AggregatorOrderStatus.pending).toList();
    final activeOrders = orders.where((o) => 
      o.status != AggregatorOrderStatus.pending && 
      o.status != AggregatorOrderStatus.delivered &&
      o.status != AggregatorOrderStatus.cancelled
    ).toList();

    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        title: Text('Aggregator Orders', style: GoogleFonts.outfit(color: Colors.white)),
        backgroundColor: const Color(0xFF1E293B),
        iconTheme: const IconThemeData(color: Colors.white),
        actions: [
          _PlatformToggle(platform: AggregatorPlatform.zomato),
          const SizedBox(width: 8),
          _PlatformToggle(platform: AggregatorPlatform.swiggy),
          const SizedBox(width: 16),
        ],
      ),
      body: orders.isEmpty
          ? _EmptyState()
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Pending Orders (need action)
                  if (pendingOrders.isNotEmpty) ...[
                    _SectionHeader(
                      title: 'Pending Orders',
                      count: pendingOrders.length,
                      color: Colors.amber,
                    ),
                    ...pendingOrders.map((o) => _OrderCard(order: o, showActions: true)),
                    const SizedBox(height: 24),
                  ],

                  // Active Orders
                  if (activeOrders.isNotEmpty) ...[
                    _SectionHeader(
                      title: 'Active Orders',
                      count: activeOrders.length,
                      color: Colors.green,
                    ),
                    ...activeOrders.map((o) => _OrderCard(order: o, showActions: false)),
                  ],
                ],
              ),
            ),
    );
  }
}

class _PlatformToggle extends ConsumerWidget {
  final AggregatorPlatform platform;
  const _PlatformToggle({required this.platform});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isZomato = platform == AggregatorPlatform.zomato;
    final color = isZomato ? Colors.red : Colors.orange;
    final icon = isZomato ? '🍽️' : '🧡';

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: color.withOpacity(0.2),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(icon),
          const SizedBox(width: 4),
          Text(
            platform.name.toUpperCase(),
            style: TextStyle(color: color, fontWeight: FontWeight.bold, fontSize: 12),
          ),
          const SizedBox(width: 4),
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(
              color: Colors.green,
              shape: BoxShape.circle,
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  final String title;
  final int count;
  final Color color;

  const _SectionHeader({required this.title, required this.count, required this.color});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          Text(title, style: GoogleFonts.outfit(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
            decoration: BoxDecoration(
              color: color.withOpacity(0.2),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text('$count', style: TextStyle(color: color, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
  }
}

class _OrderCard extends ConsumerWidget {
  final AggregatorOrder order;
  final bool showActions;

  const _OrderCard({required this.order, required this.showActions});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isZomato = order.platform == AggregatorPlatform.zomato;
    final platformColor = isZomato ? Colors.red : Colors.orange;
    final ageColor = order.ageMinutes < 3 ? Colors.green : order.ageMinutes < 8 ? Colors.amber : Colors.red;

    return Card(
      color: const Color(0xFF1E293B),
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: platformColor.withOpacity(0.2),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    order.platformDisplayName,
                    style: TextStyle(color: platformColor, fontWeight: FontWeight.bold, fontSize: 12),
                  ),
                ),
                const SizedBox(width: 8),
                Text('#${order.externalId}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                const Spacer(),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: ageColor.withOpacity(0.2),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text('${order.ageMinutes}m', style: TextStyle(color: ageColor, fontWeight: FontWeight.bold)),
                ),
              ],
            ),
            const Divider(color: Colors.white10, height: 24),

            // Items
            ...order.items.map((item) => Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Row(
                children: [
                  Text('${item.quantity}x', style: const TextStyle(color: Colors.amber, fontWeight: FontWeight.bold)),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(item.name, style: const TextStyle(color: Colors.white)),
                        if (item.modifiers.isNotEmpty)
                          Text(item.modifiers.join(', '), style: const TextStyle(color: Colors.white54, fontSize: 12)),
                      ],
                    ),
                  ),
                  Text('₹${item.price.toStringAsFixed(0)}', style: const TextStyle(color: Colors.white54)),
                ],
              ),
            )),

            const Divider(color: Colors.white10, height: 24),

            // Total & Customer
            Row(
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Total: ₹${order.total.toStringAsFixed(0)}', 
                      style: const TextStyle(color: Colors.green, fontWeight: FontWeight.bold, fontSize: 16)),
                    Text(order.isPrepaid ? 'Prepaid' : 'COD', 
                      style: TextStyle(color: order.isPrepaid ? Colors.green : Colors.amber, fontSize: 12)),
                  ],
                ),
                const Spacer(),
                if (order.rider != null)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.blue.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.delivery_dining, color: Colors.blue, size: 16),
                        const SizedBox(width: 4),
                        Text('${order.rider!.name} • ${order.rider!.etaMinutes}m', 
                          style: const TextStyle(color: Colors.blue, fontSize: 12)),
                      ],
                    ),
                  ),
              ],
            ),

            // Actions
            if (showActions) ...[
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
                      onPressed: () => _showRejectDialog(context, ref, order),
                      child: const Text('Reject'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    flex: 2,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
                      onPressed: () => _acceptOrder(ref, order),
                      child: const Text('Accept Order'),
                    ),
                  ),
                ],
              ),
            ] else ...[
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(backgroundColor: Colors.indigo),
                  onPressed: order.status == AggregatorOrderStatus.preparing
                      ? () => _markReady(ref, order)
                      : order.status == AggregatorOrderStatus.ready
                          ? () => _markPickedUp(ref, order)
                          : null,
                  child: Text(
                    order.status == AggregatorOrderStatus.preparing ? 'Mark Ready for Pickup' :
                    order.status == AggregatorOrderStatus.ready ? 'Mark Picked Up' : 
                    order.status.name.toUpperCase(),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  void _acceptOrder(WidgetRef ref, AggregatorOrder order) async {
    try {
      await ref.read(aggregatorServiceProvider).acceptOrder(order.platform, order.id);
      ref.read(aggregatorOrdersProvider.notifier).updateOrderStatus(order.id, AggregatorOrderStatus.accepted);
    } catch (e) {
      print('Error accepting order: $e');
    }
  }

  void _markReady(WidgetRef ref, AggregatorOrder order) async {
    try {
      await ref.read(aggregatorServiceProvider).markOrderReady(order.platform, order.id);
      ref.read(aggregatorOrdersProvider.notifier).updateOrderStatus(order.id, AggregatorOrderStatus.ready);
    } catch (e) {
      print('Error marking ready: $e');
    }
  }

  void _markPickedUp(WidgetRef ref, AggregatorOrder order) async {
    try {
      await ref.read(aggregatorServiceProvider).markOrderPickedUp(order.platform, order.id);
      ref.read(aggregatorOrdersProvider.notifier).updateOrderStatus(order.id, AggregatorOrderStatus.pickedUp);
    } catch (e) {
      print('Error marking picked up: $e');
    }
  }

  void _showRejectDialog(BuildContext context, WidgetRef ref, AggregatorOrder order) {
    final reasons = [
      'Item out of stock',
      'Restaurant busy',
      'Closing soon',
      'Kitchen closed',
      'Other',
    ];

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1E293B),
        title: const Text('Reject Order', style: TextStyle(color: Colors.white)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: reasons.map((reason) => ListTile(
            title: Text(reason, style: const TextStyle(color: Colors.white)),
            onTap: () async {
              Navigator.pop(ctx);
              await ref.read(aggregatorServiceProvider).rejectOrder(order.platform, order.id, reason);
              ref.read(aggregatorOrdersProvider.notifier).updateOrderStatus(order.id, AggregatorOrderStatus.cancelled);
            },
          )).toList(),
        ),
      ),
    );
  }
}

class _EmptyState extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Text('🍽️', style: TextStyle(fontSize: 64)),
          const SizedBox(height: 16),
          Text('No Aggregator Orders', style: GoogleFonts.outfit(color: Colors.white, fontSize: 20)),
          const SizedBox(height: 8),
          const Text('Orders from Zomato & Swiggy will appear here', style: TextStyle(color: Colors.white54)),
        ],
      ),
    );
  }
}
