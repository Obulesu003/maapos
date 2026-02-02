import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import '../../core/services/auth_service.dart';
import '../billing/billing_screen.dart';

// --- Theme Constants (from MASTER.md) ---
const kPrimaryColor = Color(0xFF6366F1);
const kBgDark900 = Color(0xFF0F172A);
const kBgDark800 = Color(0xFF1E293B);
const kTextWhite = Colors.white;

// --- Models ---
enum TableStatus { vacant, occupied, billed }

class RestaurantTable {
  final String id;
  final String label;
  final int capacity;
  final TableStatus status;
  final String? waiterName;
  final Duration? activeDuration;

  RestaurantTable(this.id, this.label, this.capacity, this.status, {this.waiterName, this.activeDuration});

  factory RestaurantTable.fromJson(Map<String, dynamic> json) {
    // Map backend status string to Enum
    TableStatus status = TableStatus.vacant;
    if (json['status'] == 'occupied') status = TableStatus.occupied;
    if (json['status'] == 'bill_printed') status = TableStatus.billed;

    return RestaurantTable(
      json['id'] as String,
      json['name'] as String,
      json['capacity'] as int? ?? 4,
      status,
      waiterName: null, // Need join to get this
      activeDuration: null, // Need order join
    );
  }
}

class TablesScreen extends StatefulWidget {
  const TablesScreen({super.key});

  @override
  State<TablesScreen> createState() => _TablesScreenState();
}

class _TablesScreenState extends State<TablesScreen> {
  List<RestaurantTable> _tables = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _fetchTables();
  }

  Future<void> _fetchTables() async {
    try {
      final headers = await AuthService.getAuthHeaders();
      final url = Uri.parse('https://maapos.azurewebsites.net/api/getTables');
      final response = await http.get(url, headers: headers);

      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        setState(() {
          _tables = data.map((e) => RestaurantTable.fromJson(e)).toList();
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _isLoading = false);
      print('Error fetching tables: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: kBgDark900,
      appBar: AppBar(
        title: Text('Table Management', style: GoogleFonts.outfit(color: kTextWhite)),
        backgroundColor: kBgDark800,
        actions: [
          IconButton(
            onPressed: _fetchTables, 
            icon: const Icon(Icons.refresh, color: Colors.white)
          ),
          IconButton(onPressed: () {}, icon: const Icon(Icons.settings, color: Colors.white)),
        ],
      ),
      body: _isLoading 
        ? const Center(child: CircularProgressIndicator()) 
        : Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          children: [
            // Status Legend
            Row(
              children: [
                _StatusChip(TableStatus.vacant, 'Vacant'),
                _StatusChip(TableStatus.occupied, 'Occupied'),
                _StatusChip(TableStatus.billed, 'Billed'),
              ],
            ),
            const SizedBox(height: 16),
            
            // Grid
            Expanded(
              child: GridView.builder(
                gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                  maxCrossAxisExtent: 200,
                  mainAxisSpacing: 16,
                  crossAxisSpacing: 16,
                  childAspectRatio: 1.2,
                ),
                itemCount: _tables.length,
                itemBuilder: (context, index) {
                  return _TableCard(_tables[index]);
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  final TableStatus status;
  final String label;
  const _StatusChip(this.status, this.label);

  Color get color {
    switch (status) {
      case TableStatus.vacant: return Colors.green;
      case TableStatus.occupied: return Colors.red;
      case TableStatus.billed: return Colors.amber;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(right: 12),
      child: Row(
        children: [
          Container(width: 12, height: 12, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
          const SizedBox(width: 8),
          Text(label, style: GoogleFonts.inter(color: Colors.white70)),
        ],
      ),
    );
  }
}

class _TableCard extends StatelessWidget {
  final RestaurantTable table;
  const _TableCard(this.table);

  Color get statusColor {
    switch (table.status) {
      case TableStatus.vacant: return Colors.green.withOpacity(0.1);
      case TableStatus.occupied: return Colors.red.withOpacity(0.1);
      case TableStatus.billed: return Colors.amber.withOpacity(0.1);
    }
  }

  Color get borderColor {
    switch (table.status) {
      case TableStatus.vacant: return Colors.green;
      case TableStatus.occupied: return Colors.red;
      case TableStatus.billed: return Colors.amber;
    }
  }

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () {
        // Navigate to Billing for this table
        Navigator.push(context, MaterialPageRoute(builder: (_) => const BillingScreen()));
      },
      child: Container(
        decoration: BoxDecoration(
          color: kBgDark800,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: borderColor.withOpacity(0.5), width: 2),
        ),
        child: Stack(
          children: [
            // Status Background
            Positioned.fill(
              child: Container(
                decoration: BoxDecoration(
                  color: statusColor,
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
            ),
            
            Padding(
              padding: const EdgeInsets.all(12.0),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(table.label, style: GoogleFonts.outfit(color: kTextWhite, fontSize: 24, fontWeight: FontWeight.bold)),
                      Icon(Icons.people, color: Colors.white30, size: 20),
                    ],
                  ),
                  
                  if (table.status != TableStatus.vacant) ...[
                    Text('Active', style: GoogleFonts.inter(color: kTextWhite, fontWeight: FontWeight.w600)),
                  ] else ...[
                     Text('Cap: ${table.capacity}', style: GoogleFonts.inter(color: Colors.white30, fontSize: 12)),
                     SizedBox(height: 10),
                  ]
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
