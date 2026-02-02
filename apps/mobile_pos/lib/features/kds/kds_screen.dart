import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'dart:async';
import 'dart:convert';
import '../../core/services/auth_service.dart';

// --- Theme Constants (from MASTER.md) ---
const kBgDark900 = Color(0xFF0F172A);
const kBgDark800 = Color(0xFF1E293B);
const kTextWhite = Colors.white;

// --- Models ---
class KdsTicket {
  final String id;
  final String tableId; // For now ID, TODO: join to name
  final DateTime placedAt;
  final String items; // Simplified for MVP display
  final String status;

  KdsTicket(this.id, this.tableId, this.placedAt, this.items, this.status);

  factory KdsTicket.fromJson(Map<String, dynamic> json) {
    return KdsTicket(
      json['id'] as String,
      json['tableId'] as String? ?? 'Takeaway',
      DateTime.parse(json['placedAt'] as String),
      '${json['itemName']} x${json['quantity']}', // MVP: Single item per ticket for this endpoint
      json['kotStatus'] as String,
    );
  }
}

// --- State ---
final kdsTicketsProvider = StateNotifierProvider<KdsTicketNotifier, List<KdsTicket>>((ref) {
  return KdsTicketNotifier();
});

class KdsTicketNotifier extends StateNotifier<List<KdsTicket>> {
  KdsTicketNotifier() : super([]);

  Timer? _pollingTimer;

  void startPolling() {
    fetchTickets();
    _pollingTimer = Timer.periodic(const Duration(seconds: 10), (_) => fetchTickets());
  }

  void stopPolling() {
    _pollingTimer?.cancel();
  }

  Future<void> fetchTickets() async {
    try {
      final headers = await AuthService.getAuthHeaders();
      final url = Uri.parse('https://maapos.azurewebsites.net/api/getKdsOrders?station=hot'); 
      final response = await http.get(url, headers: headers);
      
      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        state = data.map((e) => KdsTicket.fromJson(e)).toList();
      }
    } catch (e) {
      print('Error fetching KDS tickets: $e');
    }
  }

  void bumpTicket(String ticketId) {
    // Optimistic update
    state = state.where((t) => t.id != ticketId).toList();
    // TODO: Call API to update status
  }
}

class KdsScreen extends ConsumerStatefulWidget {
  const KdsScreen({super.key});

  @override
  ConsumerState<KdsScreen> createState() => _KdsScreenState();
}

class _KdsScreenState extends ConsumerState<KdsScreen> {
  Timer? _timer;
  int _ticketCount = 0;

  @override
  void initState() {
    super.initState();
    ref.read(kdsTicketsProvider.notifier).startPolling();
    
    // Update UI every 30 seconds to refresh time colors
    _timer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    ref.read(kdsTicketsProvider.notifier).stopPolling();
    _timer?.cancel();
    super.dispose();
  }

  void _playAlertSound() {
    HapticFeedback.heavyImpact();
  }

  @override
  Widget build(BuildContext context) {
    final tickets = ref.watch(kdsTicketsProvider);
    
    // Check for new tickets
    if (tickets.length > _ticketCount) {
      _playAlertSound();
    }
    _ticketCount = tickets.length;

    final avgTime = tickets.isNotEmpty 
        ? tickets.map((t) => DateTime.now().difference(t.placedAt).inMinutes).reduce((a, b) => a + b) ~/ tickets.length
        : 0;

    return Scaffold(
      backgroundColor: kBgDark900,
      appBar: AppBar(
        title: Text('Kitchen Display System', style: GoogleFonts.outfit(color: kTextWhite)),
        backgroundColor: kBgDark800,
        actions: [
          _StatBadge('Orders', tickets.length.toString(), Colors.blue),
          _StatBadge('Avg Time', '${avgTime}m', avgTime > 10 ? Colors.red : Colors.greenAccent),
        ],
      ),
      body: tickets.isEmpty 
        ? Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.check_circle, color: Colors.green, size: 64),
                const SizedBox(height: 16),
                Text('All Orders Complete!', style: GoogleFonts.outfit(color: Colors.white30, fontSize: 24)),
              ],
            ),
          )
        : ListView.builder(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.all(16),
            itemCount: tickets.length,
            itemBuilder: (context, index) {
              return _KdsTicketCard(tickets[index], onBump: () {
                ref.read(kdsTicketsProvider.notifier).bumpTicket(tickets[index].id);
              });
            },
          ),
    );
  }
}

class _StatBadge extends StatelessWidget {
  final String label;
  final String value;
  final Color color;
  const _StatBadge(this.label, this.value, this.color);

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(right: 16),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      decoration: BoxDecoration(
        color: color.withOpacity(0.2),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          Text('$label: ', style: const TextStyle(color: Colors.white54)),
          Text(value, style: TextStyle(color: color, fontWeight: FontWeight.bold)),
        ],
      ),
    );
  }
}

class _KdsTicketCard extends StatelessWidget {
  final KdsTicket ticket;
  final VoidCallback onBump;
  const _KdsTicketCard(this.ticket, {required this.onBump});

  @override
  Widget build(BuildContext context) {
    final diff = DateTime.now().difference(ticket.placedAt).inMinutes;
    Color headerColor;
    if (diff > 20) {
      headerColor = Colors.red;
    } else if (diff > 10) {
      headerColor = Colors.orange;
    } else {
      headerColor = Colors.blue; // Fresh
    }

    return Container(
      width: 300,
      margin: const EdgeInsets.only(right: 16),
      decoration: BoxDecoration(
        color: kBgDark800,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.white10),
      ),
      child: Column(
        children: [
          // Header
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: headerColor,
              borderRadius: const BorderRadius.vertical(top: Radius.circular(8)),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('T${ticket.tableId.substring(0,4)}...', style: GoogleFonts.outfit(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold)),
                Text('${diff}m', style: GoogleFonts.inter(color: Colors.white, fontWeight: FontWeight.bold)),
              ],
            ),
          ),
          
          // Meta
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            child: Row(
              children: [
                const Icon(Icons.person, size: 16, color: Colors.white54),
                const SizedBox(width: 4),
                Text('Waiter', style: const TextStyle(color: Colors.white54)),
              ],
            ),
          ),
          const Divider(color: Colors.white10, height: 1),

          // Items
          Expanded(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Text(
                ticket.items, 
                style: GoogleFonts.inter(color: kTextWhite, fontSize: 18, fontWeight: FontWeight.w500)
              ),
            ),
          ),

          // Bump Button
          InkWell(
            onTap: onBump,
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 16),
              decoration: BoxDecoration(
                color: Colors.white.withOpacity(0.1),
                borderRadius: const BorderRadius.vertical(bottom: Radius.circular(8)),
              ),
              child: Center(
                child: Text('BUMP / DONE', style: GoogleFonts.outfit(color: Colors.greenAccent, fontWeight: FontWeight.bold)),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
