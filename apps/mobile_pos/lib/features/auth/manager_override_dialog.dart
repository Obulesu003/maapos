import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import '../../core/services/auth_service.dart';

/// A dialog that requires manager PIN to authorize sensitive operations.
class ManagerOverrideDialog extends ConsumerStatefulWidget {
  final String actionName;
  final VoidCallback onSuccess;

  const ManagerOverrideDialog({
    super.key,
    required this.actionName,
    required this.onSuccess,
  });

  @override
  ConsumerState<ManagerOverrideDialog> createState() => _ManagerOverrideDialogState();

  /// Show the dialog and return true if authorized.
  static Future<bool> show(BuildContext context, String actionName) async {
    bool authorized = false;
    await showDialog(
      context: context,
      barrierDismissible: false,
      builder: (_) => ManagerOverrideDialog(
        actionName: actionName,
        onSuccess: () => authorized = true,
      ),
    );
    return authorized;
  }
}

class _ManagerOverrideDialogState extends ConsumerState<ManagerOverrideDialog> {
  final _pinController = TextEditingController();
  String? _error;
  bool _isLoading = false;

  Future<void> _verifyPin() async {
    final pin = _pinController.text;
    if (pin.length < 4) return;

    setState(() => _isLoading = true);
    
    try {
      final headers = await AuthService.getAuthHeaders();
      final url = Uri.parse('https://maapos.azurewebsites.net/api/verifyPin');
      
      final response = await http.post(
        url,
        headers: headers,
        body: jsonEncode({'pin': pin}),
      );

      if (!mounted) return;

      if (response.statusCode == 200) {
        widget.onSuccess();
        Navigator.pop(context);
      } else {
        setState(() {
          _error = 'Invalid Manager PIN';
          _isLoading = false;
          _pinController.clear();
        });
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = 'Verification failed. Check network.';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: const Color(0xFF1E293B),
      title: Row(
        children: [
          const Icon(Icons.lock, color: Colors.orange),
          const SizedBox(width: 12),
          Text(
            'Manager Authorization',
            style: GoogleFonts.outfit(color: Colors.white),
          ),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Action: ${widget.actionName}',
            style: const TextStyle(color: Colors.white70),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _pinController,
            keyboardType: TextInputType.number,
            obscureText: true,
            onChanged: (val) {
                if (val.length == 4) _verifyPin();
            },
            maxLength: 4,
            style: const TextStyle(color: Colors.white, fontSize: 24, letterSpacing: 8),
            textAlign: TextAlign.center,
            decoration: InputDecoration(
              hintText: '****',
              hintStyle: const TextStyle(color: Colors.white30),
              counterText: '',
              filled: true,
              fillColor: Colors.white.withOpacity(0.1),
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
            ),
            onSubmitted: (_) => _verifyPin(),
          ),
          if (_error != null) ...[
            const SizedBox(height: 8),
            Text(_error!, style: const TextStyle(color: Colors.red)),
          ],
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Cancel', style: TextStyle(color: Colors.white54)),
        ),
        ElevatedButton(
          style: ElevatedButton.styleFrom(backgroundColor: Colors.orange),
          onPressed: _isLoading ? null : _verifyPin,
          child: _isLoading
              ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
              : const Text('Authorize'),
        ),
      ],
    );
  }
}
