
import { Customer } from '../../../lib/api';

export function calculateCustomerMetrics(customers: Customer[]) {
    const totalCustomers = customers.length;
    const totalRevenue = customers.reduce((sum, c) => sum + c.totalSpent, 0);
    const totalOrders = customers.reduce((sum, c) => sum + c.totalOrders, 0);

    // Average Order Value (AOV)
    const aov = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    // Retention Rate (>1 order)
    const returningCustomers = customers.filter(c => c.totalOrders > 1).length;
    const retentionRate = totalCustomers > 0 ? (returningCustomers / totalCustomers) * 100 : 0;

    // Churn Risk (No visit in 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const churnRisk = customers.filter(c => {
        if (!c.lastOrderDate) return true; // Never ordered or unknown
        return new Date(c.lastOrderDate) < thirtyDaysAgo;
    }).length;

    // Top Spenders
    const topSpenders = [...customers]
        .sort((a, b) => b.totalSpent - a.totalSpent)
        .slice(0, 5);

    return {
        totalCustomers,
        totalRevenue,
        aov,
        retentionRate,
        churnRisk,
        topSpenders
    };
}
