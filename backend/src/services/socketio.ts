import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'maa-pos-dev-only-secret';

// KDS event type constants
export const KDS_EVENTS = {
    NEW_ORDER: 'kds:new_order',
    ITEM_UPDATE: 'kds:item_update',
    ORDER_COMPLETE: 'kds:order_complete',
    ORDER_CANCEL: 'kds:order_cancel',
    STATION_UPDATE: 'kds:station_update',
} as const;

export type KdsEventType = (typeof KDS_EVENTS)[keyof typeof KDS_EVENTS];

interface AuthPayload {
    sub: string;
    outletId: string;
    role: string;
    name?: string;
}

let io: Server | null = null;

/**
 * Get the Socket.IO server instance.
 * Must call initSocketIO first.
 */
export function getIO(): Server {
    if (!io) {
        throw new Error('Socket.IO not initialized. Call initSocketIO first.');
    }
    return io;
}

/**
 * Initialize Socket.IO and attach to the existing HTTP server.
 */
export function initSocketIO(httpServer: HttpServer): Server {
    io = new Server(httpServer, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST'],
        },
    });

    // JWT authentication middleware
    io.use((socket: Socket, next) => {
        const token = socket.handshake.auth.token as string | undefined;

        if (!token) {
            return next(new Error('Authentication error: token required'));
        }

        try {
            const payload = jwt.verify(token, JWT_SECRET) as AuthPayload;
            (socket as any).user = payload;
            next();
        } catch (err) {
            return next(new Error('Authentication error: invalid token'));
        }
    });

    io.on('connection', (socket: Socket) => {
        const user = (socket as any).user as AuthPayload;
        const outletId = user.outletId;
        const station = socket.handshake.query.station as string | undefined;

        console.log(
            `[Socket.IO] Connected: ${socket.id} | user=${user.sub} outlet=${outletId} station=${station || 'all'}`
        );

        // Join outlet-wide room
        const allRoom = `outlet:${outletId}:all`;
        socket.join(allRoom);

        // Join station-specific room if provided
        if (station) {
            const stationRoom = `outlet:${outletId}:station:${station}`;
            socket.join(stationRoom);
        }

        socket.on('disconnect', (reason) => {
            console.log(`[Socket.IO] Disconnected: ${socket.id} | reason=${reason}`);
        });
    });

    console.log('[Socket.IO] Server initialized');
    return io;
}

/**
 * Emit a KDS event to the appropriate rooms.
 * Sends to both the station-specific room and the outlet-wide room.
 * Issue #12: Added error handling to prevent silent failures
 */
export function emitKdsEvent(
    outletId: string,
    station: string | null,
    eventType: KdsEventType,
    payload: unknown
): void {
    try {
        const server = getIO();

        // Always emit to the outlet-wide room
        server.to(`outlet:${outletId}:all`).emit(eventType, payload);

        // Also emit to the station-specific room if provided
        if (station) {
            server.to(`outlet:${outletId}:station:${station}`).emit(eventType, payload);
        }

        // Success logging (only in development or when verbose logging enabled)
        if (process.env.LOG_SOCKET_EVENTS === 'true') {
            console.log('[Socket.IO] Event emitted successfully:', {
                eventType,
                outletId,
                station: station || 'all',
                timestamp: new Date().toISOString(),
            });
        }
    } catch (error) {
        // Error logging (always log failures)
        console.error('[Socket.IO] Failed to emit KDS event:', {
            error: error instanceof Error ? error.message : 'Unknown error',
            stack: error instanceof Error ? error.stack : undefined,
            eventType,
            outletId,
            station,
            timestamp: new Date().toISOString(),
        });

        // TODO Issue #16: Send to Sentry when observability is implemented
        // Sentry.captureException(error, {
        //   extra: { eventType, outletId, station }
        // });

        // Don't throw - let the operation continue even if Socket.IO fails
        // KDS updates are important but not critical enough to fail the entire request
    }
}
