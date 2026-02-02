import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../auth/login_screen.dart';
import 'menu_manager_screen.dart';
import 'stock_manager_screen.dart';
import 'customer_list_screen.dart';
import 'staff_manager_screen.dart';
import 'purchase_order_screen.dart';
import 'wastage_screen.dart';
import 'settings_screen.dart';
import '../tables/floor_plan_screen.dart';
import '../kds/kds_screen.dart';

class AdminDashboard extends StatelessWidget {
  const AdminDashboard({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        title: Text('Admin Dashboard', style: GoogleFonts.outfit(color: Colors.white)),
        backgroundColor: const Color(0xFF1E293B),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout, color: Colors.white),
            onPressed: () => Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const LoginScreen())),
          )
        ],
      ),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: GridView.count(
          crossAxisCount: 3, // 3 columns for more items
          crossAxisSpacing: 20,
          mainAxisSpacing: 20,
          childAspectRatio: 1.3,
          children: [
            _AdminCard(
              title: 'Menu Manager',
              icon: Icons.restaurant_menu,
              color: Colors.orange,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const MenuManagerScreen())),
            ),
            _AdminCard(
              title: 'Stock / Inventory',
              icon: Icons.inventory_2,
              color: Colors.blue,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const StockManagerScreen())),
            ),
            _AdminCard(
              title: 'Customer CRM',
              icon: Icons.people,
              color: Colors.green,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const CustomerListScreen())),
            ),
            _AdminCard(
              title: 'Floor Plan',
              icon: Icons.table_bar,
              color: Colors.teal,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const FloorPlanScreen())),
            ),
            _AdminCard(
              title: 'Kitchen Display',
              icon: Icons.kitchen,
              color: Colors.red,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const KdsScreen())),
            ),
            _AdminCard(
              title: 'Staff Management',
              icon: Icons.badge,
              color: Colors.indigo,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const StaffManagerScreen())),
            ),
            _AdminCard(
              title: 'Purchase Orders',
              icon: Icons.receipt_long,
              color: Colors.amber,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PurchaseOrderScreen())),
            ),
            _AdminCard(
              title: 'Wastage Tracking',
              icon: Icons.delete_sweep,
              color: Colors.red,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const WastageScreen())),
            ),
            _AdminCard(
              title: 'Settings',
              icon: Icons.settings,
              color: Colors.grey,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SettingsScreen())),
            ),
            _AdminCard(
              title: 'Sales Reports',
              icon: Icons.bar_chart,
              color: Colors.purple,
              onTap: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Open web dashboard for Analytics'))
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}



class _AdminCard extends StatelessWidget {
  final String title;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  const _AdminCard({required this.title, required this.icon, required this.color, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: const Color(0xFF1E293B),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Colors.white10),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: color.withOpacity(0.2),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, color: color, size: 32),
            ),
            const SizedBox(height: 16),
            Text(title, style: GoogleFonts.outfit(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold)),
          ],
        ),
      ),
    );
  }
}
