const { app } = require('@azure/functions');

// --- E-Billing/WhatsApp Sender ---
// Triggered when "Bill" button is clicked in Mobile App
app.http('sendEBilling', {
    methods: ['POST'],
    authLevel: 'function',
    handler: async (request, context) => {
        context.log('📨 CRM: Sending E-Bill via WhatsApp');

        let payload;
        try {
            payload = await request.json();
        } catch (error) {
            return { status: 400, body: 'Invalid JSON' };
        }

        const { customerPhone, orderId, amount } = payload;

        if (!customerPhone || !orderId) {
            return { status: 400, body: 'Missing phone or order ID' };
        }

        context.log(`Generating PDF for Order #${orderId}...`);
        
        // Mock PDF Generation
        const pdfUrl = `https://storage.azure.com/invoices/${orderId}.pdf`;

        context.log(`Sending WhatsApp to ${customerPhone}...`);
        
        // Mock WhatsApp API Call (e.g., Twilio / Interakt)
        /*
        await axios.post('https://api.interakt.ai/v1/public/message/', {
            countryCode: "+91",
            phoneNumber: customerPhone,
            type: "Template",
            template: {
                name: "invoice_sent",
                languageCode: "en",
                bodyValues: [orderId, amount, pdfUrl]
            }
        });
        */

        return {
            status: 200,
            jsonBody: {
                status: 'success',
                message: 'E-Bill sent to customer',
                deliveryId: 'msg_' + Date.now(),
                pdfUrl: pdfUrl
            }
        };
    }
});
