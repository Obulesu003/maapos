import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/models/settings.dart';

class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsProvider);

    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        title: Text('Settings', style: GoogleFonts.outfit(color: Colors.white)),
        backgroundColor: const Color(0xFF1E293B),
        iconTheme: const IconThemeData(color: Colors.white),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _SectionHeader('Security'),
          _SettingsTile(
            icon: Icons.lock,
            title: 'Require PIN for Void',
            subtitle: 'Manager override needed to void items',
            trailing: Switch(
              value: settings.requirePinForVoid,
              onChanged: (val) => ref.read(settingsProvider.notifier).setRequirePinForVoid(val),
              activeColor: Colors.green,
            ),
          ),
          _SettingsTile(
            icon: Icons.discount,
            title: 'Require PIN for Discount',
            subtitle: 'Manager override needed to apply discounts',
            trailing: Switch(
              value: settings.requirePinForDiscount,
              onChanged: (_) {},
              activeColor: Colors.green,
            ),
          ),
          _SettingsTile(
            icon: Icons.timer,
            title: 'Session Timeout',
            subtitle: '${settings.sessionTimeoutMinutes} minutes',
            onTap: () => _showTimeoutDialog(context, ref),
          ),
          
          const SizedBox(height: 24),
          _SectionHeader('Aggregators'),
          _SettingsTile(
            icon: Icons.delivery_dining,
            title: 'Auto-Accept Orders',
            subtitle: 'Automatically accept Zomato/Swiggy orders',
            trailing: Switch(
              value: settings.autoAcceptAggregatorOrders,
              onChanged: (val) => ref.read(settingsProvider.notifier).setAutoAcceptAggregatorOrders(val),
              activeColor: Colors.green,
            ),
          ),
          
          const SizedBox(height: 24),
          _SectionHeader('Printing'),
          _SettingsTile(
            icon: Icons.receipt,
            title: 'Auto-Print KOT',
            subtitle: 'Print kitchen ticket on order placement',
            trailing: Switch(
              value: settings.printKOTAutomatically,
              onChanged: (_) {},
              activeColor: Colors.green,
            ),
          ),
          
          const SizedBox(height: 24),
          _SectionHeader('Receipt Branding'),
          _SettingsTile(
            icon: Icons.store,
            title: 'Business Details',
            subtitle: settings.businessName ?? 'Configure receipt header',
            onTap: () => _showBrandingDialog(context, ref),
          ),

          const SizedBox(height: 24),
          _SectionHeader('Reports'),
          _SettingsTile(
            icon: Icons.email,
            title: 'Email Daily Report',
            subtitle: settings.ownerEmail ?? 'No email configured',
            trailing: Switch(
              value: settings.emailDailyReport,
              onChanged: (_) {},
              activeColor: Colors.green,
            ),
            onTap: () => _showEmailDialog(context, ref),
          ),
          
          const SizedBox(height: 24),
          _SectionHeader('Sounds'),
          _SettingsTile(
            icon: Icons.volume_up,
            title: 'Enable Sounds',
            subtitle: 'Play sounds for new orders',
            trailing: Switch(
              value: settings.enableSounds,
              onChanged: (_) => ref.read(settingsProvider.notifier).toggleSounds(),
              activeColor: Colors.green,
            ),
          ),
        ],
      ),
    );
  }

  void _showBrandingDialog(BuildContext context, WidgetRef ref) {
    final settings = ref.read(settingsProvider);
    final nameCtrl = TextEditingController(text: settings.businessName);
    final addressCtrl = TextEditingController(text: settings.address);
    final gstCtrl = TextEditingController(text: settings.gstNumber);
    final cinCtrl = TextEditingController(text: settings.cin);
    final taglineCtrl = TextEditingController(text: settings.tagline);
    final logoCtrl = TextEditingController(text: settings.logoPath);

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1E293B),
        title: Text('Receipt Branding', style: GoogleFonts.outfit(color: Colors.white)),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _buildTextField('Business Name', nameCtrl),
              const SizedBox(height: 12),
              _buildTextField('Address', addressCtrl, maxLines: 2),
              const SizedBox(height: 12),
              _buildTextField('GST Number', gstCtrl),
              const SizedBox(height: 12),
              _buildTextField('CIN', cinCtrl),
              const SizedBox(height: 12),
              _buildTextField('Tagline', taglineCtrl),
              const SizedBox(height: 12),
              _buildTextField('Logo URL', logoCtrl),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel', style: TextStyle(color: Colors.white54)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
            onPressed: () {
              ref.read(settingsProvider.notifier).updateBranding(
                businessName: nameCtrl.text,
                address: addressCtrl.text,
                gstNumber: gstCtrl.text,
                cin: cinCtrl.text,
                tagline: taglineCtrl.text,
                logoPath: logoCtrl.text,
              );
              Navigator.pop(ctx);
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }

  Widget _buildTextField(String label, TextEditingController controller, {int maxLines = 1}) {
    return TextField(
      controller: controller,
      maxLines: maxLines,
      style: const TextStyle(color: Colors.white),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(color: Colors.white54),
        enabledBorder: OutlineInputBorder(borderSide: BorderSide(color: Colors.white10)),
        focusedBorder: OutlineInputBorder(borderSide: BorderSide(color: Colors.green)),
        filled: true,
        fillColor: Colors.black26,
      ),
    );
  }

  void _showTimeoutDialog(BuildContext context, WidgetRef ref) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1E293B),
        title: Text('Session Timeout', style: GoogleFonts.outfit(color: Colors.white)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [15, 30, 60, 120].map((minutes) => 
            RadioListTile<int>(
              title: Text('$minutes minutes', style: const TextStyle(color: Colors.white)),
              value: minutes,
              groupValue: ref.read(settingsProvider).sessionTimeoutMinutes,
              activeColor: Colors.green,
              onChanged: (val) {
                ref.read(settingsProvider.notifier).setSessionTimeout(val!);
                Navigator.pop(ctx);
              },
            ),
          ).toList(),
        ),
      ),
    );
  }

  void _showEmailDialog(BuildContext context, WidgetRef ref) {
    final controller = TextEditingController(text: ref.read(settingsProvider).ownerEmail);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1E293B),
        title: Text('Owner Email', style: GoogleFonts.outfit(color: Colors.white)),
        content: TextField(
          controller: controller,
          keyboardType: TextInputType.emailAddress,
          style: const TextStyle(color: Colors.white),
          decoration: const InputDecoration(
            hintText: 'owner@example.com',
            hintStyle: TextStyle(color: Colors.white30),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel', style: TextStyle(color: Colors.white54)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
            onPressed: () {
              ref.read(settingsProvider.notifier).setOwnerEmail(controller.text);
              Navigator.pop(ctx);
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  final String title;
  const _SectionHeader(this.title);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Text(title, style: GoogleFonts.outfit(color: Colors.white54, fontSize: 14, fontWeight: FontWeight.w600)),
    );
  }
}

class _SettingsTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Widget? trailing;
  final VoidCallback? onTap;

  const _SettingsTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    this.trailing,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      color: const Color(0xFF1E293B),
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: Icon(icon, color: Colors.white54),
        title: Text(title, style: const TextStyle(color: Colors.white)),
        subtitle: Text(subtitle, style: const TextStyle(color: Colors.white38, fontSize: 12)),
        trailing: trailing ?? const Icon(Icons.chevron_right, color: Colors.white38),
        onTap: onTap,
      ),
    );
  }
}
