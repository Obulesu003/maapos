/**
 * API: Day-End Inventory Report
 * Generate inventory summary for a given date
 */

import { app } from '@azure/functions';
import { db, stockItems, stockVariants, inventoryTransactions } from '../database/db';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { eq, and, gte, lte, sql } from 'drizzle-orm';

app.http('getInventoryReport', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: withAuth(async (request: AuthenticatedRequest, context) => {
        const outletId = getOutletId(request);

        // Only managers/admins can view reports
        if (!['manager', 'admin'].includes(request.user?.role || '')) {
            return { status: 403, jsonBody: { error: 'Unauthorized' } };
        }

        try {
            const url = new URL(request.url);
            const dateParam = url.searchParams.get('date');

            // Default to today
            const reportDate = dateParam ? new Date(dateParam) : new Date();
            const startOfDay = new Date(reportDate);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(reportDate);
            endOfDay.setHours(23, 59, 59, 999);

            // Get all stock items
            const items = await db
                .select()
                .from(stockItems)
                .where(outletId ? eq(stockItems.outletId, outletId) : undefined);

            // Get transactions for the day
            const transactions = await db
                .select()
                .from(inventoryTransactions)
                .where(
                    and(
                        outletId ? eq(inventoryTransactions.outletId, outletId) : undefined,
                        gte(inventoryTransactions.createdAt, startOfDay),
                        lte(inventoryTransactions.createdAt, endOfDay)
                    )
                );

            // Calculate summary
            const sales = transactions.filter(t => t.type === 'sale');
            const purchases = transactions.filter(t => t.type === 'purchase');
            const wastage = transactions.filter(t => t.type === 'wastage');

            const totalSold = sales.reduce((sum, t) => sum + Math.abs(Number(t.quantity)), 0);
            const totalPurchased = purchases.reduce((sum, t) => sum + Number(t.quantity), 0);
            const totalWasted = wastage.reduce((sum, t) => sum + Math.abs(Number(t.quantity)), 0);

            // Get low stock items
            const lowStockItems = items.filter(i =>
                Number(i.currentStock || 0) <= Number(i.minStock || 5)
            );

            // Group by category
            const byCategory = items.reduce((acc, item) => {
                const cat = item.category || 'Other';
                if (!acc[cat]) acc[cat] = { count: 0, totalStock: 0 };
                acc[cat].count++;
                acc[cat].totalStock += Number(item.currentStock || 0);
                return acc;
            }, {} as Record<string, { count: number; totalStock: number }>);

            return {
                status: 200,
                jsonBody: {
                    date: reportDate.toISOString().split('T')[0],
                    summary: {
                        totalItems: items.length,
                        totalSold,
                        totalPurchased,
                        totalWasted,
                        lowStockCount: lowStockItems.length,
                    },
                    byCategory,
                    lowStockItems: lowStockItems.map(i => ({
                        id: i.id,
                        name: i.name,
                        category: i.category,
                        currentStock: i.currentStock,
                        minStock: i.minStock,
                    })),
                    transactions: transactions.map(t => ({
                        id: t.id,
                        type: t.type,
                        quantity: t.quantity,
                        notes: t.notes,
                        createdAt: t.createdAt,
                    })),
                },
            };
        } catch (error) {
            context.error('[getInventoryReport] Error:', error);
            return {
                status: 500,
                jsonBody: { error: 'Failed to generate report' },
            };
        }
    }, ['manager', 'admin']),
});
