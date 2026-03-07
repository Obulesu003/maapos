/**
 * POST /api/guest/invoice
 * Generates a PDF invoice and returns it as application/pdf binary.
 * The client downloads it and shares via the native Web Share API (WhatsApp etc.)
 *
 * Optional env vars (only needed if email delivery is also wanted):
 *   RESEND_API_KEY               — Resend API key
 *   RESTAURANT_EMAIL             — email to CC the invoice to
 *   NEXT_PUBLIC_RESTAURANT_NAME  — shown on invoice header
 *   NEXT_PUBLIC_RESTAURANT_PHONE — shown on invoice header
 */

import React from 'react';
import { NextRequest } from 'next/server';
import { renderToBuffer } from '@react-pdf/renderer';
import { GuestInvoicePDF, InvoiceData } from '../../../lib/guest-invoice-pdf';

export const POST = async (request: NextRequest) => {
  try {
    const body = await request.json();
    const { orderId, orderNumber, customerName, customerPhone, deliveryAddress, items, subtotal, total, paymentMethod, transactionId } = body;

    if (!orderId || !customerName || !customerPhone || !Array.isArray(items) || !total) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), { status: 400 });
    }

    const invoiceData: InvoiceData = {
      restaurantName: process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Restaurant',
      restaurantPhone: process.env.NEXT_PUBLIC_RESTAURANT_PHONE || '',
      orderId,
      orderNumber,
      date: new Date().toISOString(),
      customerName,
      customerPhone,
      deliveryAddress: deliveryAddress || undefined,
      items: items.map((i: any) => ({
        name: i.productName || i.name,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        total: i.unitPrice * i.quantity,
        saleUnit: i.saleUnit,
      })),
      subtotal: subtotal || total,
      total,
      paymentMethod: paymentMethod || 'Online (Razorpay)',
      transactionId: transactionId || undefined,
    };

    const pdfBuffer = await renderToBuffer(
      React.createElement(GuestInvoicePDF, { data: invoiceData })
    );

    const invoiceRef = orderNumber ? `${orderNumber}` : orderId.slice(-8).toUpperCase();

    // Optional: also email the PDF if Resend is configured
    const resendKey = process.env.RESEND_API_KEY;
    const restaurantEmail = process.env.RESTAURANT_EMAIL;
    if (resendKey && restaurantEmail) {
      try {
        const { Resend } = await import('resend');
        const resend = new Resend(resendKey);
        await resend.emails.send({
          from: process.env.INVOICE_FROM_EMAIL || 'onboarding@resend.dev',
          to: restaurantEmail,
          subject: `New Order #${invoiceRef} — ${customerName} (${customerPhone})`,
          html: `<p>New delivery order from <strong>${customerName}</strong> (${customerPhone}).<br/>Total paid: <strong>Rs.${total}</strong>. Invoice attached.</p>`,
          attachments: [{ filename: `invoice-${invoiceRef}.pdf`, content: pdfBuffer.toString('base64') }],
        });
      } catch (emailErr) {
        console.warn('[invoice] Email send failed (non-fatal):', emailErr);
      }
    }

    // Return PDF binary — client shares it via Web Share API
    return new Response(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="invoice-${invoiceRef}.pdf"`,
      },
    });
  } catch (err: unknown) {
    console.error('[invoice] Unexpected error:', err);
    return new Response(JSON.stringify({ error: 'Failed to generate invoice' }), { status: 500 });
  }
};
