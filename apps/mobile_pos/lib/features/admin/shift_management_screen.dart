import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/models/shift.dart';
import '../../core/models/staff.dart';

class ShiftManagementScreen extends ConsumerWidget {
  const ShiftManagementScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final todayShifts = ref.watch(shiftProvider.notifier).getTodayShifts();
    final activeShifts = todayShifts.where((s) => s.status == ShiftStatus.active).toList();
    final totalHours = ref.read(shiftProvider.notifier).getTotalHoursToday();

    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        title: Text('Shift Management', style: GoogleFonts.outfit(color: Colors.white)),
        backgroundColor: const Color(0xFF1E293B),
        iconTheme: const IconThemeData(color: Colors.white),
      ),
      body: Column(
        children: [
          // Stats Bar
          Container(
            padding: const EdgeInsets.all(16),
            color: const Color(0xFF1E293B),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _StatItem('Active Now', activeShifts.length.toString(), Colors.green),
                _StatItem('Today\'s Shifts', todayShifts.length.toString(), Colors.blue),
                _StatItem('Total Hours', '${totalHours.toStringAsFixed(1)}h', Colors.orange),
              ],
            ),
          ),

          // Active Shifts
          if (activeShifts.isNotEmpty) ...[
            Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  const Icon(Icons.circle, color: Colors.green, size: 12),
                  const SizedBox(width: 8),
                  Text('Active Shifts', style: GoogleFonts.outfit(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold)),
                ],
              ),
            ),
            ...activeShifts.map((shift) => _ShiftCard(shift: shift, isActive: true)),
          ],

          // Clock In Button
          Padding(
            padding: const EdgeInsets.all(16),
            child: ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.green,
                minimumSize: const Size(double.infinity, 50),
              ),
              icon: const Icon(Icons.login),
              label: const Text('Clock In New Staff'),
              onPressed: () => _showClockInDialog(context, ref),
            ),
          ),

          // Completed Shifts
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                const Icon(Icons.history, color: Colors.white54, size: 16),
                const SizedBox(width: 8),
                Text('Completed Today', style: GoogleFonts.outfit(color: Colors.white54, fontSize: 14)),
              ],
            ),
          ),
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: todayShifts.where((s) => s.status == ShiftStatus.completed).length,
              itemBuilder: (context, index) {
                final shift = todayShifts.where((s) => s.status == ShiftStatus.completed).toList()[index];
                return _ShiftCard(shift: shift, isActive: false);
              },
            ),
          ),
        ],
      ),
    );
  }

  void _showClockInDialog(BuildContext context, WidgetRef ref) {
    final staffList = ref.read(staffProvider).where((s) => s.isActive).toList();
    
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1E293B),
        title: Text('Clock In', style: GoogleFonts.outfit(color: Colors.white)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: staffList.map((staff) => ListTile(
            leading: CircleAvatar(
              backgroundColor: Colors.indigo,
              child: Text(staff.name[0], style: const TextStyle(color: Colors.white)),
            ),
            title: Text(staff.name, style: const TextStyle(color: Colors.white)),
            subtitle: Text(staff.role.name, style: const TextStyle(color: Colors.white54)),
            onTap: () {
              ref.read(shiftProvider.notifier).clockIn(staff.id, staff.name, 'outlet-1');
              Navigator.pop(ctx);
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text('${staff.name} clocked in!')),
              );
            },
          )).toList(),
        ),
      ),
    );
  }
}

class _StatItem extends StatelessWidget {
  final String label;
  final String value;
  final Color color;
  const _StatItem(this.label, this.value, this.color);

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(value, style: GoogleFonts.outfit(color: color, fontSize: 24, fontWeight: FontWeight.bold)),
        Text(label, style: const TextStyle(color: Colors.white54, fontSize: 12)),
      ],
    );
  }
}

class _ShiftCard extends ConsumerWidget {
  final Shift shift;
  final bool isActive;
  const _ShiftCard({required this.shift, required this.isActive});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Card(
      color: const Color(0xFF1E293B),
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: CircleAvatar(
          backgroundColor: isActive ? Colors.green : Colors.grey,
          child: Text(shift.staffName[0], style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
        ),
        title: Text(shift.staffName, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
        subtitle: Text(
          'In: ${_formatTime(shift.clockIn)} • ${shift.formattedDuration}',
          style: const TextStyle(color: Colors.white54),
        ),
        trailing: isActive
            ? ElevatedButton(
                style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
                onPressed: () {
                  ref.read(shiftProvider.notifier).clockOut(shift.staffId);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text('${shift.staffName} clocked out!')),
                  );
                },
                child: const Text('Clock Out'),
              )
            : Text(
                _formatTime(shift.clockOut!),
                style: const TextStyle(color: Colors.white38),
              ),
      ),
    );
  }

  String _formatTime(DateTime dt) => '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
}
