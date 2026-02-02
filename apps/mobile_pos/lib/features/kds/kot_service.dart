import 'package:flutter/foundation.dart';

// --- Mock ESC/POS Classes ---
class PrintJob {
  final String printerIp;
  final String content;
  PrintJob(this.printerIp, this.content);
}

class KotService {
  // Config: Map Categories to Printer IPs
  final Map<String, String> printerConfig = {
    'Food': '192.168.1.200',
    'Bar': '192.168.1.201',
  };

  /// Generates KOTs for an Order. 
  /// Returns a list of jobs (e.g., one for Kitchen, one for Bar).
  List<PrintJob> generateKot(String tableNumber, String waiterName, List<Map<String, dynamic>> items) {
    final jobs = <PrintJob>[];
    
    // 1. Group items by Category (Mock logic: 'Drink' vs 'Food')
    final foodItems = items.where((i) => !i['name'].toString().contains('Coke') && !i['name'].toString().contains('Tea')).toList();
    final drinkItems = items.where((i) => i['name'].toString().contains('Coke') || i['name'].toString().contains('Tea')).toList();

    if (foodItems.isNotEmpty) {
      jobs.add(_createJob(printerConfig['Food']!, 'KITCHEN KOT', tableNumber, waiterName, foodItems));
    }
    
    if (drinkItems.isNotEmpty) {
      jobs.add(_createJob(printerConfig['Bar']!, 'BAR KOT', tableNumber, waiterName, drinkItems));
    }

    return jobs;
  }

  PrintJob _createJob(String ip, String title, String table, String waiter, List<Map<String, dynamic>> items) {
    final buffer = StringBuffer();
    
    // ESC/POS Mock Formatting
    buffer.writeln('=== $title ===');
    buffer.writeln('Table: $table');
    buffer.writeln('Waiter: $waiter');
    buffer.writeln('Time: ${DateTime.now().hour}:${DateTime.now().minute}');
    buffer.writeln('--------------------------------');
    
    for (var item in items) {
      final name = item['name'];
      final qty = item['qty'];
      final note = item['note'] ?? '';
      
      buffer.writeln('${qty}x $name');
      if (note.isNotEmpty) {
        buffer.writeln('   ** $note');
      }
    }
    buffer.writeln('--------------------------------');
    buffer.writeln('\n\n'); // Cut paper command

    return PrintJob(ip, buffer.toString());
  }

  /// Simulator: Prints to Console
  Future<void> printJob(PrintJob job) async {
    // In real app: Socket.connect(job.printerIp, 9100)...
    if (kDebugMode) {
      print('🖨️ PRINTING TO ${job.printerIp} 🖨️');
      print(job.content);
      print('✅ DONE');
    }
    await Future.delayed(const Duration(seconds: 1)); // Simulate network delay
  }
}
