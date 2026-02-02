import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 7071; // Default to Azure Function port for familiarity

// Middleware
app.use(cors());
app.use(express.json());
import path from 'path';
app.use('/api/uploads', express.static(path.join(__dirname, '../uploads')));

// Logger
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
    next();
});

// Basic Health Check Route
app.get('/', (req, res) => {
    res.json({
        status: 'online',
        message: 'MAA POS Backend is running (Express)',
        timestamp: new Date().toISOString()
    });
});

app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        message: 'API Routing is working',
        timestamp: new Date().toISOString()
    });
});

// Routes
import authRoutes from './routes/auth';
import inventoryRoutes from './routes/inventory';
import generalRoutes from './routes/general';
import productRoutes from './routes/products';
import orderRoutes from './routes/orders';
import modifierRoutes from './routes/modifiers';
import recipeRoutes from './routes/recipes';
import purchaseOrderRoutes from './routes/purchase_orders';

app.use('/api', authRoutes);
app.use('/api', inventoryRoutes);
app.use('/api', generalRoutes);
app.use('/api', productRoutes);
app.use('/api', orderRoutes);
app.use('/api', modifierRoutes);
app.use('/api', recipeRoutes);
app.use('/api', purchaseOrderRoutes);

// Start Server
// Start Server only if run directly (development mode)
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`\n🚀 Server running on http://localhost:${PORT}`);
        console.log(`👉 API Endpoint: http://localhost:${PORT}/api`);
    });
}

export default app;
