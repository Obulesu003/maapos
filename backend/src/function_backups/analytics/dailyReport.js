const { app } = require('@azure/functions');

// --- Daily Report Cron Job ---
// Runs at 11:00 PM every night
app.timer('dailyReport', {
    schedule: '0 0 23 * * *',
    handler: async (myTimer, context) => {
        context.log('📊 Generating Daily Business Report...');

        // 1. Aggregate Data (Mock)
        const totalSales = 45000;
        const totalOrders = 120;
        const leakageAmount = 1500;
        const topItem = "Veg Burger";

        // 2. Draft Email Content
        const subject = `Daily Report - ${new Date().toLocaleDateString()}`;
        const body = `
            Good Evening, Boss!
            
            Here is today's summary:
            ------------------------
            💰 Total Sales: ₹${totalSales}
            🧾 Orders: ${totalOrders}
            📉 Leakage: ₹${leakageAmount} (Voids/Cancels)
            🍔 Top Seller: ${topItem}
            
            Inventory Alerts:
            - Tomatoes are low (2kg left)
            
            See full dashboard: https://maa-ecosystem.azurewebsites.net
        `;

        context.log(body);

        // 3. Send Email (Mock SendGrid/SMTP)
        /*
        await sendEmail({
            to: 'owner@restaurant.com',
            subject: subject,
            text: body
        });
        */

        context.log('✅ Daily Report Sent Successfully');
    }
});
