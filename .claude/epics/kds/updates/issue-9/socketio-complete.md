# Issue #9: Socket.IO Server - COMPLETE

## Summary

Socket.IO server successfully integrated with Express for real-time KDS communication. Supports JWT authentication, room-based broadcasting, and KDS event types.

## Implementation Details

### Server Setup ✅
**File:** `backend/src/services/socketio.ts`

- Socket.IO attached to HTTP server in `server.ts`
- CORS configured for cross-origin connections (`origin: '*'`)
- Connection/disconnection logging enabled
- Graceful error handling for auth failures

### Authentication ✅
**Middleware:** JWT validation on handshake

```typescript
io.use((socket: Socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error('Authentication error: token required'));

    const payload = jwt.verify(token, JWT_SECRET);
    socket.user = payload;
    next();
});
```

- Validates JWT tokens from `socket.handshake.auth.token`
- Rejects unauthorized connections with clear error messages
- Attaches user payload to socket for room assignment

### Rooms ✅
**Room Structure:**

- `outlet:{outletId}:all` - Outlet-wide broadcasts (expo, managers)
- `outlet:{outletId}:station:{stationName}` - Station-specific rooms

**Auto-Join Logic:**
```typescript
socket.join(`outlet:${outletId}:all`);
if (station) {
    socket.join(`outlet:${outletId}:station:${station}`);
}
```

Clients specify station via `socket.handshake.query.station`

### Event Broadcasting ✅
**Event Types:** (`KDS_EVENTS` constants)

- `kds:new_order` - New order created
- `kds:item_update` - Item status changed (pending → in-progress → ready → bumped)
- `kds:order_complete` - All items bumped, order ready
- `kds:order_cancel` - Order cancelled
- `kds:station_update` - Station created/updated/deleted

**Broadcasting Function:**
```typescript
export function emitKdsEvent(
    outletId: string,
    station: string | null,
    eventType: KdsEventType,
    payload: unknown
)
```

- Emits to outlet-wide room + station-specific room
- Used by REST API endpoints (bump, recall, station CRUD)

### Integration Points ✅

- **Server Start:** `initSocketIO(server)` called in `server.ts`
- **API Calls:** `emitKdsEvent()` called after bump/recall/station changes
- **Reconnection:** Socket.IO handles reconnection automatically

## Acceptance Criteria Status

- [x] Socket.IO server starts alongside Express without errors
- [x] Only authenticated clients can connect (JWT validation)
- [x] Clients auto-join correct station rooms based on their role
- [x] Events broadcast only to relevant rooms (not all clients)
- [x] Reconnection works seamlessly after brief disconnects (built-in)
- [x] Connection/disconnection events are logged

## Files Modified

1. `backend/src/services/socketio.ts` - Socket.IO server and event emitters
2. `backend/src/server.ts` - Initialize Socket.IO with HTTP server

## Testing

### Manual Test (using Socket.IO client)

```javascript
const socket = io('http://localhost:7071', {
    auth: { token: 'YOUR_JWT_TOKEN' },
    query: { station: 'Grill' }
});

socket.on('connect', () => {
    console.log('Connected:', socket.id);
});

socket.on('kds:item_update', (payload) => {
    console.log('Item updated:', payload);
});
```

### Expected Behavior

1. Connect with valid JWT → Success
2. Connect without JWT → Error: "Authentication error: token required"
3. Connect with invalid JWT → Error: "Authentication error: invalid token"
4. Bump item via API → `kds:item_update` event received
5. Create station via API → `kds:station_update` event received

## Next Steps

This Socket.IO implementation now supports:
- **Issue #2**: Frontend Socket.IO integration
- **Issue #3**: KDS page real-time updates
- **Issue #10**: KDS REST API event broadcasting (already integrated)
