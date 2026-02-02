const { app } = require('@azure/functions');

// --- Inventory Deduction (Auto-Consumption) ---
app.http('deductInventory', {
    methods: ['POST'],
    authLevel: 'function',
    handler: async (request, context) => {
        context.log('📦 Inventory: Processing Deduction for Order');

        let payload;
        try {
            payload = await request.json();
        } catch (error) {
            return { status: 400, body: 'Invalid JSON' };
        }

        const { orderId, items } = payload;
        // Items expected format: [{ productId: '1', name: 'Veg Burger', qty: 2 }]

        if (!orderId || !items || items.length === 0) {
            return { status: 400, body: 'Missing order details' };
        }

        context.log(`Processing Order ${orderId} with ${items.length} items`);

        // Mock Recipe Database
        const recipeMap = {
            'Veg Burger': { 'Burger Bun': 1, 'Veg Patty': 1, 'Lettuce': 20 }, // 20g
            'Fries (L)': { 'Potato': 250, 'Oil': 10 }, // 250g, 10ml
            'Coke': { 'Coke Can': 1 }
        };

        const deductions = [];

        // Calculation Logic
        for (const item of items) {
            const recipe = recipeMap[item.name];
            if (recipe) {
                for (const [ingredient, amount] of Object.entries(recipe)) {
                    const totalDeduction = amount * item.qty;
                    deductions.push({
                        ingredient,
                        deducted: totalDeduction,
                        unit: 'units' // simplified
                    });
                    
                    // In real app: UPDATE Ingredients SET stock = stock - totalDeduction WHERE name = ingredient
                    context.log(`   - ${item.qty}x ${item.name} consumes ${totalDeduction} of ${ingredient}`);
                }
            } else {
                context.log(`   ⚠️ No recipe found for ${item.name}, skipping deduction.`);
            }
        }

        return {
            status: 200,
            jsonBody: {
                status: 'success',
                message: 'Inventory updated successfully',
                details: deductions
            }
        };
    }
});
