/**
 * Guest order invoice PDF template.
 * Rendered server-side via @react-pdf/renderer — no browser required.
 */
import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';

const c = {
  primary: '#1e293b',
  accent: '#6366f1',
  muted: '#64748b',
  border: '#e2e8f0',
  paid: '#16a34a',
  bg: '#f8fafc',
};

const s = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 10, color: c.primary, paddingHorizontal: 48, paddingVertical: 48, backgroundColor: '#ffffff' },

  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32 },
  restaurantName: { fontSize: 20, fontFamily: 'Helvetica-Bold', color: c.primary },
  restaurantSub: { fontSize: 9, color: c.muted, marginTop: 3, lineHeight: 1.5 },
  invoiceLabel: { fontSize: 22, fontFamily: 'Helvetica-Bold', color: c.accent, textAlign: 'right' },
  invoiceMeta: { fontSize: 9, color: c.muted, textAlign: 'right', marginTop: 4, lineHeight: 1.6 },

  // Paid stamp
  paidBadge: { backgroundColor: c.paid, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-end', marginBottom: 20 },
  paidText: { color: '#ffffff', fontFamily: 'Helvetica-Bold', fontSize: 11, letterSpacing: 2 },

  // Section
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: c.muted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 },
  row2col: { flexDirection: 'row', gap: 24 },
  col: { flex: 1 },
  infoBox: { backgroundColor: c.bg, borderRadius: 4, padding: 12 },
  infoLabel: { fontSize: 8, color: c.muted, marginBottom: 2 },
  infoValue: { fontSize: 10, fontFamily: 'Helvetica-Bold' },
  infoValueSm: { fontSize: 9 },

  divider: { borderBottomWidth: 1, borderBottomColor: c.border, marginVertical: 16 },

  // Table
  tableHeader: { flexDirection: 'row', backgroundColor: c.primary, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 4 },
  tableHeaderText: { fontSize: 8, fontFamily: 'Helvetica-Bold', color: '#ffffff' },
  tableRow: { flexDirection: 'row', paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: c.border },
  tableRowAlt: { backgroundColor: c.bg },
  col_desc: { flex: 4 },
  col_qty: { flex: 1, textAlign: 'center' },
  col_unit: { flex: 2, textAlign: 'right' },
  col_total: { flex: 2, textAlign: 'right' },
  tableText: { fontSize: 9 },
  tableBold: { fontSize: 9, fontFamily: 'Helvetica-Bold' },

  // Totals
  totalsBox: { alignItems: 'flex-end', marginTop: 16 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', width: 200, marginBottom: 4 },
  totalLabel: { fontSize: 9, color: c.muted },
  totalValue: { fontSize: 9 },
  grandRow: { flexDirection: 'row', justifyContent: 'space-between', width: 200, marginTop: 6, borderTopWidth: 2, borderTopColor: c.primary, paddingTop: 6 },
  grandLabel: { fontSize: 12, fontFamily: 'Helvetica-Bold' },
  grandValue: { fontSize: 12, fontFamily: 'Helvetica-Bold', color: c.accent },

  // Footer
  footer: { marginTop: 40, borderTopWidth: 1, borderTopColor: c.border, paddingTop: 12 },
  footerText: { fontSize: 8, color: c.muted, textAlign: 'center', lineHeight: 1.6 },
});

export interface InvoiceData {
  restaurantName: string;
  restaurantAddress?: string;
  restaurantPhone?: string;
  gstIn?: string;
  orderId: string;
  orderNumber?: string | number;
  date: string; // ISO
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  items: Array<{ name: string; quantity: number; unitPrice: number; total: number; saleUnit?: string }>;
  subtotal: number;
  total: number;
  paymentMethod: string;
  transactionId?: string;
}

export function GuestInvoicePDF({ data }: { data: InvoiceData }) {
  const dt = new Date(data.date);
  const dateStr = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const timeStr = dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
  const invoiceRef = data.orderNumber ? `#${data.orderNumber}` : data.orderId.slice(-8).toUpperCase();

  return (
    <Document title={`Invoice ${invoiceRef} - ${data.restaurantName}`} author={data.restaurantName}>
      <Page size="A4" style={s.page}>

        {/* ── Header ── */}
        <View style={s.header}>
          <View>
            <Text style={s.restaurantName}>{data.restaurantName}</Text>
            <Text style={s.restaurantSub}>
              {[data.restaurantAddress, data.restaurantPhone && `Tel: ${data.restaurantPhone}`, data.gstIn && `GSTIN: ${data.gstIn}`].filter(Boolean).join('\n')}
            </Text>
          </View>
          <View>
            <Text style={s.invoiceLabel}>TAX INVOICE</Text>
            <Text style={s.invoiceMeta}>
              {`Invoice Ref : ${invoiceRef}\nDate        : ${dateStr}\nTime        : ${timeStr}`}
            </Text>
          </View>
        </View>

        {/* ── PAID badge ── */}
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 16 }}>
          <View style={s.paidBadge}>
            <Text style={s.paidText}>PAID</Text>
          </View>
        </View>

        {/* ── Bill To / Order Details ── */}
        <View style={[s.row2col, s.section]}>
          <View style={[s.col, s.infoBox]}>
            <Text style={s.sectionTitle}>Bill To</Text>
            <Text style={s.infoValue}>{data.customerName}</Text>
            <Text style={s.infoValueSm}>{data.customerPhone}</Text>
            {data.deliveryAddress ? <Text style={[s.infoValueSm, { marginTop: 4, color: c.muted }]}>{data.deliveryAddress}</Text> : null}
          </View>
          <View style={[s.col, s.infoBox]}>
            <Text style={s.sectionTitle}>Payment Details</Text>
            <Text style={s.infoLabel}>Method</Text>
            <Text style={s.infoValue}>{data.paymentMethod}</Text>
            {data.transactionId ? (
              <>
                <Text style={[s.infoLabel, { marginTop: 6 }]}>Transaction ID</Text>
                <Text style={[s.infoValueSm, { color: c.muted }]}>{data.transactionId}</Text>
              </>
            ) : null}
            <Text style={[s.infoLabel, { marginTop: 6 }]}>Order Type</Text>
            <Text style={s.infoValue}>Delivery</Text>
          </View>
        </View>

        <View style={s.divider} />

        {/* ── Items Table ── */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Order Items</Text>

          <View style={s.tableHeader}>
            <Text style={[s.tableHeaderText, s.col_desc]}>Item</Text>
            <Text style={[s.tableHeaderText, s.col_qty]}>Qty</Text>
            <Text style={[s.tableHeaderText, s.col_unit]}>Unit Price</Text>
            <Text style={[s.tableHeaderText, s.col_total]}>Amount</Text>
          </View>

          {data.items.map((item, idx) => (
            <View key={idx} style={[s.tableRow, idx % 2 === 1 ? s.tableRowAlt : {}]}>
              <Text style={[s.tableText, s.col_desc]}>{item.name}</Text>
              <Text style={[s.tableText, s.col_qty]}>{item.quantity}</Text>
              <Text style={[s.tableText, s.col_unit]}>Rs.{item.unitPrice.toFixed(2)}</Text>
              <Text style={[s.tableBold, s.col_total]}>Rs.{item.total.toFixed(2)}</Text>
            </View>
          ))}
        </View>

        {/* ── Totals ── */}
        <View style={s.totalsBox}>
          <View style={s.totalRow}>
            <Text style={s.totalLabel}>Subtotal</Text>
            <Text style={s.totalValue}>Rs.{data.subtotal.toFixed(2)}</Text>
          </View>
          <View style={s.totalRow}>
            <Text style={s.totalLabel}>Tax / Charges</Text>
            <Text style={s.totalValue}>Rs.0.00</Text>
          </View>
          <View style={s.grandRow}>
            <Text style={s.grandLabel}>Total Paid</Text>
            <Text style={s.grandValue}>Rs.{data.total.toFixed(2)}</Text>
          </View>
        </View>

        {/* ── Footer ── */}
        <View style={s.footer}>
          <Text style={s.footerText}>
            This is a computer-generated invoice and does not require a signature.{'\n'}
            Thank you for ordering from {data.restaurantName}!
          </Text>
        </View>

      </Page>
    </Document>
  );
}
