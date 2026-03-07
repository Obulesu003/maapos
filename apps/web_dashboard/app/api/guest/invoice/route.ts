/**
 * POST /api/guest/invoice
 * Generates a PDF invoice for a guest order and emails it to the restaurant.
 * Triggered after successful Razorpay payment + order confirmation.
 *
 * Required env vars:
 *   RESEND_API_KEY               — Resend API key (resend.com)
 *   RESTAURANT_EMAIL             — email address to receive invoices
 *   NEXT_PUBLIC_RESTAURANT_NAME  — restaurant name shown on invoice
 *   NEXT_PUBLIC_RESTAURANT_PHONE — (optional) shown on invoice
 *   INVOICE_FROM_EMAIL           — (optional) sender address, default: onboarding@resend.dev
 */

import React from 'react';
import { NextRequest } from 'next/server';
import { renderToBuffer } from '@react-pdf/renderer';
import { Resend } from 'resend';
import { GuestInvoicePDF, InvoiceData } from '../../../lib/guest-invoice-pdf';
import { errorResponse, jsonResponse } from '../../payments/_helpers';

export const POST = async (request: NextRequest) => {
  try {
    const resendKey = process.env.RESEND_API_KEY;
    const restaurantEmail = process.env.RESTAURANT_EMAIL;

    if (!resendKey) {
      console.error('[invoice] RESEND_API_KEY not set');
      return errorResponse('Invoice email not configured', 500);
    }
    if (!restaurantEmail) {
      console.error('[invoice] RESTAURANT_EMAIL not set');
      return errorResponse('Restaurant email not configured', 500);
    }

    const body = await request.json();
    const {
      orderId,
      orderNumber,
      customerName,
      customerPhone,
      deliveryAddress,
      items,
      subtotal,
      total,
      paymentMethod,
      transactionId,
    } = body;

    if (!orderId || !customerName || !customerPhone || !Array.isArray(items) || !total) {
      return errorResponse('Missing required fields');
    }

    const restaurantName = process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Restaurant';
    const restaurantPhone = process.env.NEXT_PUBLIC_RESTAURANT_PHONE || '';
    const fromEmail = process.env.INVOICE_FROM_EMAIL || 'onboarding@resend.dev';

    const invoiceData: InvoiceData = {
      restaurantName,
      restaurantPhone,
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

    // Generate PDF
    const pdfBuffer = await renderToBuffer(
      React.createElement(GuestInvoicePDF, { data: invoiceData })
    );

    const invoiceRef = orderNumber ? `#${orderNumber}` : orderId.slice(-8).toUpperCase();
    const subject = `New Order Invoice ${invoiceRef} — ${customerName} (${customerPhone})`;

    // Send email with PDF attachment
    const resend = new Resend(resendKey);
    await resend.emails.send({
      from: fromEmail,
      to: restaurantEmail,
      subject,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
          <h2 style="margin:0 0 8px;color:#1e293b">New Guest Order ${invoiceRef}</h2>
          <p style="margin:0 0 16px;color:#64748b">A new delivery order has been placed.</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <tr><td style="padding:6px 0;color:#64748b;width:130px">Customer</td><td style="font-weight:600">${customerName}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b">Phone</td><td>${customerPhone}</td></tr>
            ${deliveryAddress ? `<tr><td style="padding:6px 0;color:#64748b">Address</td><td>${deliveryAddress}</td></tr>` : ''}
            <tr><td style="padding:6px 0;color:#64748b">Total Paid</td><td style="font-weight:700;color:#16a34a">Rs.${total}</td></tr>
            <tr><td style="padding:6px 0;color:#64748b">Payment</td><td>${paymentMethod || 'Razorpay'}</td></tr>
            ${transactionId ? `<tr><td style="padding:6px 0;color:#64748b">Txn ID</td><td style="font-size:12px;color:#94a3b8">${transactionId}</td></tr>` : ''}
          </table>
          <p style="margin:20px 0 0;color:#64748b;font-size:13px">The full invoice PDF is attached to this email.</p>
        </div>
      `,
      attachments: [
        {
          filename: `invoice-${invoiceRef.replace('#', '')}.pdf`,
          content: pdfBuffer.toString('base64'),
        },
      ],
    });

    console.log('[invoice] Sent to', restaurantEmail, 'for order', invoiceRef);
    return jsonResponse({ success: true });
  } catch (err: unknown) {
    console.error('[invoice] Unexpected error:', err);
    return errorResponse('Failed to generate invoice', 500);
  }
};
