/**
 * Email Report Scheduler
 * Sends daily/weekly sales reports to owners via email
 */

const nodemailer = require('nodemailer');

// Email configuration (use SendGrid/AWS SES in production)
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

/**
 * Generate daily sales report HTML
 */
function generateDailyReportHtml(data) {
  const { date, totalSales, totalOrders, avgOrderValue, topItems, outlet } = data;
  
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; background: #f5f5f5; padding: 20px; }
        .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 8px; overflow: hidden; }
        .header { background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; padding: 24px; text-align: center; }
        .content { padding: 24px; }
        .stat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 24px; }
        .stat-card { background: #f8f9fa; padding: 16px; border-radius: 8px; text-align: center; }
        .stat-value { font-size: 28px; font-weight: bold; color: #1e293b; }
        .stat-label { font-size: 12px; color: #64748b; }
        .top-items { margin-top: 24px; }
        .item-row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #e2e8f0; }
        .footer { background: #1e293b; color: white; padding: 16px; text-align: center; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>📊 Daily Sales Report</h1>
          <p>${outlet} • ${date}</p>
        </div>
        <div class="content">
          <div class="stat-grid">
            <div class="stat-card">
              <div class="stat-value">₹${totalSales.toLocaleString()}</div>
              <div class="stat-label">Total Sales</div>
            </div>
            <div class="stat-card">
              <div class="stat-value">${totalOrders}</div>
              <div class="stat-label">Orders</div>
            </div>
            <div class="stat-card">
              <div class="stat-value">₹${avgOrderValue}</div>
              <div class="stat-label">Avg Order</div>
            </div>
          </div>
          
          <div class="top-items">
            <h3>🔥 Top Selling Items</h3>
            ${topItems.map((item, i) => `
              <div class="item-row">
                <span>#${i + 1} ${item.name}</span>
                <span>${item.qty} sold • ₹${item.revenue}</span>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="footer">
          <p>Maa Restaurant POS • Powered by Maa Ecosystem</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Send email report
 */
async function sendEmailReport(to, subject, html) {
  const mailOptions = {
    from: '"Maa POS Reports" <reports@maarestaurant.com>',
    to,
    subject,
    html,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('[EMAIL] Report sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('[EMAIL] Send failed:', error);
    return { success: false, error: error.message };
  }
}

// Azure Function - Timer Trigger (runs daily at 6 AM IST)
module.exports = async function (context, myTimer) {
  if (myTimer.isPastDue) {
    context.log('Timer is past due!');
  }

  // In real app: Fetch from database
  const reportData = {
    date: new Date().toLocaleDateString('en-IN'),
    totalSales: 47850,
    totalOrders: 89,
    avgOrderValue: 537,
    outlet: 'Maa Restaurant - Andheri',
    topItems: [
      { name: 'Maa Special Pizza', qty: 45, revenue: 13050 },
      { name: 'Veg Burger', qty: 38, revenue: 6840 },
      { name: 'Cheese Fries', qty: 32, revenue: 4160 },
    ],
  };

  const html = generateDailyReportHtml(reportData);
  const result = await sendEmailReport(
    process.env.OWNER_EMAIL || 'owner@maarestaurant.com',
    `📊 Daily Sales Report - ${reportData.date}`,
    html
  );

  context.res = {
    status: result.success ? 200 : 500,
    body: result,
  };
};

// Export for testing
module.exports.generateDailyReportHtml = generateDailyReportHtml;
module.exports.sendEmailReport = sendEmailReport;
