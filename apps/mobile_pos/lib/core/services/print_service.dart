import 'dart:typed_data';
import 'package:flutter/services.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';
import 'package:intl/intl.dart';
import '../../core/models/settings.dart';

class PrintService {
  /// Print the receipt using system print service (Bluetooth/WiFi)
  static Future<void> printReceipt({
    required String orderNumber,
    required String tableName,
    required String waiterName,
    required List<PrintItem> items,
    required double subtotal,
    double? discount,
    double? tax,
    required double total,
    String? customerName,
    int? loyaltyPoints,
    String? paymentMethod,
    AppSettings? settings,
  }) async {
    await Printing.layoutPdf(
      onLayout: (format) => _generatePdf(
        format: format,
        orderNumber: orderNumber,
        tableName: tableName,
        waiterName: waiterName,
        items: items,
        subtotal: subtotal,
        discount: discount,
        tax: tax,
        total: total,
        customerName: customerName,
        loyaltyPoints: loyaltyPoints,
        paymentMethod: paymentMethod,
        settings: settings,
      ),
      name: 'Receipt_$orderNumber',
    );
  }

  /// Share the receipt PDF (e.g., via WhatsApp)
  static Future<void> shareReceipt({
    required String orderNumber,
    required String tableName,
    required String waiterName,
    required List<PrintItem> items,
    required double subtotal,
    double? discount,
    double? tax,
    required double total,
    String? customerName,
    int? loyaltyPoints,
    String? paymentMethod,
    AppSettings? settings,
  }) async {
    final pdfBytes = await _generatePdf(
      format: PdfPageFormat.roll80,
      orderNumber: orderNumber,
      tableName: tableName,
      waiterName: waiterName,
      items: items,
      subtotal: subtotal,
      discount: discount,
      tax: tax,
      total: total,
      customerName: customerName,
      loyaltyPoints: loyaltyPoints,
      paymentMethod: paymentMethod,
      settings: settings,
    );

    await Printing.sharePdf(
      bytes: pdfBytes,
      filename: 'Receipt_$orderNumber.pdf',
    );
  }

  /// Internal: Generate PDF bytes
  static Future<Uint8List> _generatePdf({
    required PdfPageFormat format,
    required String orderNumber,
    required String tableName,
    required String waiterName,
    required List<PrintItem> items,
    required double subtotal,
    double? discount,
    double? tax,
    required double total,
    String? customerName,
    int? loyaltyPoints,
    String? paymentMethod,
    AppSettings? settings,
  }) async {
    final doc = pw.Document();
    
    // Default branding if settings missing
    final businessName = settings?.businessName ?? 'MAA RESTAURANT';
    final address = settings?.address ?? '123 Food Street, Mumbai';
    final gst = settings?.gstNumber;
    final cin = settings?.cin;
    final tagline = settings?.tagline ?? 'Delicious Food, Happy People';
    
    // Thermal Printer Font setup
    final font = await PdfGoogleFonts.robotoMonoRegular();
    final boldFont = await PdfGoogleFonts.robotoMonoBold();

    doc.addPage(
      pw.Page(
        pageFormat: PdfPageFormat.roll80, // Standard 80mm thermal roll
        margin: const pw.EdgeInsets.all(10),
        build: (pw.Context context) {
          return pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              // --- HEADER ---
              pw.Center(child: pw.Text(businessName, style: pw.TextStyle(font: boldFont, fontSize: 18))),
              if (tagline.isNotEmpty)
                pw.Center(child: pw.Text(tagline, style: pw.TextStyle(font: font, fontSize: 10, color: PdfColors.grey700))),
              pw.SizedBox(height: 5),
              pw.Center(child: pw.Text(address, textAlign: pw.TextAlign.center, style: pw.TextStyle(font: font, fontSize: 10))),
              if (gst != null && gst.isNotEmpty)
                pw.Center(child: pw.Text('GST: $gst', style: pw.TextStyle(font: font, fontSize: 10))),
              if (cin != null && cin.isNotEmpty)
                pw.Center(child: pw.Text('CIN: $cin', style: pw.TextStyle(font: font, fontSize: 10))),
              
              pw.Divider(style: pw.BorderStyle.dashed),

              // --- ORDER INFO ---
              pw.Row(mainAxisAlignment: pw.MainAxisAlignment.spaceBetween, children: [
                pw.Text('Order: $orderNumber', style: pw.TextStyle(font: boldFont, fontSize: 12)),
                pw.Text(DateFormat('dd/MM/yy HH:mm').format(DateTime.now()), style: pw.TextStyle(font: font, fontSize: 10)),
              ]),
              pw.Text('Table: $tableName | Waiter: $waiterName', style: pw.TextStyle(font: font, fontSize: 10)),
              if (customerName != null)
                pw.Text('Customer: $customerName', style: pw.TextStyle(font: font, fontSize: 10)),
              
              pw.Divider(style: pw.BorderStyle.dashed),

              // --- ITEMS ---
              // Headers
              pw.Row(children: [
                pw.Expanded(flex: 2, child: pw.Text('ITEM', style: pw.TextStyle(font: boldFont, fontSize: 10))),
                pw.Expanded(child: pw.Text('QTY', textAlign: pw.TextAlign.center, style: pw.TextStyle(font: boldFont, fontSize: 10))),
                pw.Expanded(child: pw.Text('PRICE', textAlign: pw.TextAlign.right, style: pw.TextStyle(font: boldFont, fontSize: 10))),
              ]),
              pw.SizedBox(height: 5),
              
              // List
              ...items.map((item) => pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.start,
                children: [
                  pw.Row(children: [
                    pw.Expanded(flex: 2, child: pw.Text(item.name, style: pw.TextStyle(font: font, fontSize: 10))),
                    pw.Expanded(child: pw.Text('${item.quantity}', textAlign: pw.TextAlign.center, style: pw.TextStyle(font: font, fontSize: 10))),
                    pw.Expanded(child: pw.Text(item.total.toStringAsFixed(0), textAlign: pw.TextAlign.right, style: pw.TextStyle(font: font, fontSize: 10))),
                  ]),
                  if (item.modifiers != null && item.modifiers!.isNotEmpty)
                    pw.Padding(
                      padding: const pw.EdgeInsets.only(left: 10),
                      child: pw.Text('+ ${item.modifiers!.join(", ")}', style: pw.TextStyle(font: font, fontSize: 9, color: PdfColors.grey700)),
                    ),
                  pw.SizedBox(height: 2),
                ],
              )),
              
              pw.Divider(style: pw.BorderStyle.dashed),

              // --- TOTALS ---
              _buildRow('Subtotal', subtotal.toStringAsFixed(2), font),
              if (discount != null && discount > 0)
                _buildRow('Discount', '-${discount.toStringAsFixed(2)}', font),
              if (tax != null && tax > 0)
                _buildRow('Tax', tax.toStringAsFixed(2), font),
              
              pw.Divider(),
              pw.Row(mainAxisAlignment: pw.MainAxisAlignment.spaceBetween, children: [
                pw.Text('TOTAL', style: pw.TextStyle(font: boldFont, fontSize: 16)),
                pw.Text('Rs. ${total.toStringAsFixed(2)}', style: pw.TextStyle(font: boldFont, fontSize: 16)),
              ]),
              pw.Divider(),

              // --- FOOTER ---
              if (paymentMethod != null)
                 pw.Text('Paid via: $paymentMethod', style: pw.TextStyle(font: font, fontSize: 10)),
              
              pw.SizedBox(height: 10),
              pw.Center(child: pw.Text('Thank You! Visit Again!', style: pw.TextStyle(font: boldFont, fontSize: 12))),
              pw.Center(child: pw.Text('Powered by MAA POS', style: pw.TextStyle(font: font, fontSize: 8, color: PdfColors.grey500))),
            ],
          );
        },
      ),
    );

    return doc.save();
  }

  static pw.Widget _buildRow(String label, String value, pw.Font font) {
    return pw.Row(mainAxisAlignment: pw.MainAxisAlignment.spaceBetween, children: [
      pw.Text(label, style: pw.TextStyle(font: font, fontSize: 10)),
      pw.Text(value, style: pw.TextStyle(font: font, fontSize: 10)),
    ]);
  }
}

class PrintItem {
  final String name;
  final int quantity;
  final double price;
  final List<String>? modifiers;

  PrintItem({
    required this.name,
    required this.quantity,
    required this.price,
    this.modifiers,
  });

  double get total => price * quantity;
}
