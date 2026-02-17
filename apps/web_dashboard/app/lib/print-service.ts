function escapeHtml(s: string | number | undefined | null): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export interface ReceiptData {
  restaurantName: string;
  address: string;
  phone: string;
  gstIn: string;
  
  orderNumber: string|number;
  date: string;
  table?: string;
  type: string;
  
  items: Array<{
    name: string;
    quantity: number;
    price: number;
    total: number;
  }>;
  
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  
  customerName?: string;
  paymentMethod?: string;
  logoUrl?: string;
  fssaiNumber?: string;
}

export const generateReceiptHtml = (data: ReceiptData): string => {
  return `
    <html>
      <head>
        <style>
          body { font-family: 'Courier New', monospace; width: 80mm; margin: 0; padding: 10px; font-size: 12px; }
          .header { text-align: center; margin-bottom: 10px; border-bottom: 1px dashed #000; padding-bottom: 10px; }
          .title { font-size: 16px; font-weight: bold; margin: 0; }
          .info { font-size: 10px; margin: 2px 0; }
          .meta { margin-bottom: 10px; font-size: 10px; }
          .table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
          .table th { text-align: left; border-bottom: 1px dashed #000; }
          .table td { padding: 4px 0; }
          .col-qty { width: 10%; }
          .col-item { width: 60%; }
          .col-price { width: 30%; text-align: right; }
          .totals { border-top: 1px dashed #000; padding-top: 10px; }
          .row { display: flex; justify-content: space-between; margin: 2px 0; }
          .total-row { font-weight: bold; font-size: 14px; margin-top: 5px; }
          .footer { text-align: center; margin-top: 20px; font-size: 10px; }
        </style>
      </head>
      <body>
        <div class="header">
          ${data.logoUrl && /^https:\/\//.test(data.logoUrl) ? `<img src="${escapeHtml(data.logoUrl)}" style="height:40px;margin:0 auto 5px auto;display:block;" alt="logo" />` : ''}
          <h1 class="title">${escapeHtml(data.restaurantName)}</h1>
          ${data.address ? `<p class="info">${escapeHtml(data.address)}</p>` : ''}
          ${data.phone ? `<p class="info">Tel: ${escapeHtml(data.phone)}</p>` : ''}
          ${data.gstIn ? `<p class="info">GSTIN: ${escapeHtml(data.gstIn)}</p>` : ''}
          ${data.fssaiNumber ? `<p class="info">FSSAI: ${escapeHtml(data.fssaiNumber)}</p>` : ''}
        </div>
        
        <div class="meta">
          <div class="row"><span>Order #:</span> <span>${escapeHtml(data.orderNumber)}</span></div>
          <div class="row"><span>Date:</span> <span>${escapeHtml(new Date(data.date).toLocaleString())}</span></div>
          <div class="row"><span>Type:</span> <span>${escapeHtml(data.type)}</span></div>
          ${data.table ? `<div class="row"><span>Table:</span> <span>${escapeHtml(data.table)}</span></div>` : ''}
          ${data.customerName ? `<div class="row"><span>Customer:</span> <span>${escapeHtml(data.customerName)}</span></div>` : ''}
        </div>
        
        <table class="table">
          <thead>
            <tr>
              <th class="col-qty">Qt</th>
              <th class="col-item">Item</th>
              <th class="col-price">Amt</th>
            </tr>
          </thead>
          <tbody>
            ${data.items.map(item => `
              <tr>
                <td>${escapeHtml(item.quantity)}</td>
                <td>${escapeHtml(item.name)}</td>
                <td class="col-price">${escapeHtml(item.total.toFixed(2))}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div class="totals">
          <div class="row"><span>Subtotal:</span> <span>${escapeHtml(data.subtotal.toFixed(2))}</span></div>
          ${data.discount > 0 ? `<div class="row"><span>Discount:</span> <span>-${escapeHtml(data.discount.toFixed(2))}</span></div>` : ''}
          <div class="row"><span>CGST (2.5%):</span> <span>${escapeHtml((data.tax / 2).toFixed(2))}</span></div>
          <div class="row"><span>SGST (2.5%):</span> <span>${escapeHtml((data.tax / 2).toFixed(2))}</span></div>
          <div class="row total-row"><span>Total:</span> <span>₹${escapeHtml(data.total.toFixed(2))}</span></div>
          ${data.paymentMethod ? `<div class="row" style="margin-top:5px; font-style:italic"><span>Paid via:</span> <span>${escapeHtml(data.paymentMethod)}</span></div>` : ''}
        </div>
        
        <div class="footer">
          <p>Thank you for visiting ${escapeHtml(data.restaurantName)}!</p>
        </div>
      </body>
    </html>
  `;
};

export const printReceipt = (data: ReceiptData) => {
  const html = generateReceiptHtml(data);
  const iframe = document.createElement('iframe');
  iframe.style.display = 'none';
  document.body.appendChild(iframe);
  
  if (iframe.contentWindow) {
    iframe.contentWindow.document.open();
    iframe.contentWindow.document.write(html);
    iframe.contentWindow.document.close();
    
    // Wait for content to load then print
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      // Remove iframe after print dialog closes (approximate)
      setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 500);
  }
};
