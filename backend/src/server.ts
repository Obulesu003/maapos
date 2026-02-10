import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import compression from 'compression';
import { v4 as uuidv4 } from 'uuid';
import { createServer } from 'http';
import { initSocketIO } from './services/socketio.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 7071; // Default to Azure Function port for familiarity

// Security & Performance Middleware
app.use(helmet());
app.use(compression());
app.use(cors());
app.use(express.json());
import path from 'path';
app.use('/api/uploads', express.static(path.join(__dirname, '../uploads')));

// Request ID middleware
app.use((req, res, next) => {
    const requestId = uuidv4();
    req.headers['x-request-id'] = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
});

// Request logging
app.use((req, res, next) => {
    const start = Date.now();
    const requestId = req.headers['x-request-id'];
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} [${requestId}]`);

    res.on('finish', () => {
        const duration = Date.now() - start;
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms [${requestId}]`);
    });

    next();
});

// 30 second request timeout
app.use((req, res, next) => {
    req.setTimeout(30000, () => {
        if (!res.headersSent) {
            res.status(408).json({ error: 'Request timeout' });
        }
    });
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
import kdsRoutes from './routes/kds';

app.use('/api', authRoutes);
app.use('/api', inventoryRoutes);
app.use('/api', generalRoutes);
app.use('/api', productRoutes);
app.use('/api', orderRoutes);
app.use('/api', modifierRoutes);
app.use('/api', recipeRoutes);
app.use('/api', purchaseOrderRoutes);
app.use('/api', kdsRoutes);

// Create HTTP server and attach Socket.IO
const server = createServer(app);
initSocketIO(server);

// Start Server
server.listen(PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${PORT}`);
    console.log(`👉 API Endpoint: http://localhost:${PORT}/api`);
});

export default app;
