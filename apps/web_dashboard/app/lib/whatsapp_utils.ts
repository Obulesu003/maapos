export interface OrderDetails {
    orderId: string;
    items: {
        name: string;
        quantity: number;
        price: number;
    }[];
    total: number;
    customer: {
        name: string;
        phone: string;
        address?: string;
    };
    paymentMethod: 'Cash' | 'Online (Paytm)';
}

export function generateWhatsAppMessage(order: OrderDetails): string {
    const { orderId, items, total, customer, paymentMethod } = order;

    // Header
    let message = `🍽️ *New Order from Guest Menu*\n`;
    message += `*Order #${orderId.slice(0, 8)}*\n`;
    message += `------------------------------\n`;

    // Items
    items.forEach(item => {
        message += `${item.quantity}x ${item.name}  Rate: ₹${item.price}\n`;
    });

    // Summary
    message += `------------------------------\n`;
    message += `*Total Amount: ₹${total}*\n`;
    message += `Payment: ${paymentMethod}\n`;
    message += `------------------------------\n`;

    // Customer
    message += `*Customer Details:*\n`;
    message += `👤 ${customer.name}\n`;
    message += `📱 ${customer.phone}\n`;
    if (customer.address) {
        message += `📍 ${customer.address}\n`;
    }

    message += `\n_Sent via MaaPOS_`;

    return encodeURIComponent(message);
}

export function openWhatsApp(phone: string, text: string) {
    // If phone is local (10 digits), add 91
    let cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length === 10) cleanPhone = '91' + cleanPhone;

    // For business owner receiving the order, we often want a specific number
    // But this function opens WA to send TO someone.
    // If this is "Send Order to Restaurant", we need the Restaurant's number.
    // Ensure we use the right number passed in.

    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank');
}
