/**
 * API: Reservations CRUD
 * Manage table reservations and waitlist
 */

import { app } from '@azure/functions';
import { withAuth, AuthenticatedRequest, getOutletId } from '../middleware/auth';
import { z } from 'zod';

// Validation schemas
const CreateReservationSchema = z.object({
  customerName: z.string().min(2).max(100),
  customerPhone: z.string().regex(/^\d{10}$/),
  customerEmail: z.string().email().optional(),
  partySize: z.number().int().min(1).max(50),
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservationTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationMinutes: z.number().int().min(30).max(240).optional(),
  tableId: z.string().uuid().optional(),
  section: z.enum(['indoor', 'outdoor', 'private', 'rooftop']).optional(),
  specialRequests: z.string().max(500).optional(),
  source: z.enum(['walk_in', 'phone', 'website', 'whatsapp', 'aggregator']).optional(),
});

const UpdateReservationStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show']),
  tableId: z.string().uuid().optional(),
});

// In-memory mock storage (replace with Drizzle in production)
const reservations: any[] = [];
let reservationIdCounter = 1;

// GET /api/reservations - List reservations
app.http('getReservations', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'reservations',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    const outletId = getOutletId(request);
    const url = new URL(request.url);
    const date = url.searchParams.get('date');
    const status = url.searchParams.get('status');

    let filtered = reservations.filter(r => r.outletId === outletId);
    
    if (date) {
      filtered = filtered.filter(r => r.reservationDate === date);
    }
    if (status) {
      filtered = filtered.filter(r => r.status === status);
    }

    // Sort by time
    filtered.sort((a, b) => a.reservationTime.localeCompare(b.reservationTime));

    return {
      status: 200,
      jsonBody: {
        reservations: filtered,
        total: filtered.length,
      },
    };
  }, ['waiter', 'captain', 'manager', 'admin']),
});

// POST /api/reservations - Create reservation
app.http('createReservation', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'reservations',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    const body = await request.json();
    const validation = CreateReservationSchema.safeParse(body);

    if (!validation.success) {
      return {
        status: 400,
        jsonBody: { error: 'Validation failed', details: validation.error.flatten() },
      };
    }

    const data = validation.data;
    const outletId = getOutletId(request);

    // Check for conflicting reservations
    const conflicting = reservations.find(r => 
      r.outletId === outletId &&
      r.reservationDate === data.reservationDate &&
      r.tableId === data.tableId &&
      r.status !== 'cancelled' &&
      r.status !== 'no_show'
    );

    if (conflicting && data.tableId) {
      return {
        status: 409,
        jsonBody: { error: 'Table already reserved for this time slot' },
      };
    }

    const newReservation = {
      id: `res-${reservationIdCounter++}`,
      outletId,
      ...data,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    reservations.push(newReservation);

    context.log(`[RESERVATION] Created: ${newReservation.id} for ${data.customerName}`);

    return {
      status: 201,
      jsonBody: {
        success: true,
        reservation: newReservation,
      },
    };
  }, ['waiter', 'captain', 'manager', 'admin']),
});

// PATCH /api/reservations/:id - Update reservation status
app.http('updateReservationStatus', {
  methods: ['PATCH'],
  authLevel: 'anonymous',
  route: 'reservations/{id}',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    const id = request.params.id;
    const body = await request.json();
    const validation = UpdateReservationStatusSchema.safeParse(body);

    if (!validation.success) {
      return {
        status: 400,
        jsonBody: { error: 'Validation failed', details: validation.error.flatten() },
      };
    }

    const reservationIndex = reservations.findIndex(r => r.id === id);
    if (reservationIndex === -1) {
      return {
        status: 404,
        jsonBody: { error: 'Reservation not found' },
      };
    }

    const updated = {
      ...reservations[reservationIndex],
      ...validation.data,
      updatedAt: new Date().toISOString(),
    };

    if (validation.data.status === 'confirmed') {
      updated.confirmedBy = request.user?.sub;
    }

    reservations[reservationIndex] = updated;

    context.log(`[RESERVATION] Updated: ${id} -> ${validation.data.status}`);

    return {
      status: 200,
      jsonBody: {
        success: true,
        reservation: updated,
      },
    };
  }, ['captain', 'manager', 'admin']),
});

// DELETE /api/reservations/:id - Cancel reservation
app.http('cancelReservation', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  route: 'reservations/{id}',
  handler: withAuth(async (request: AuthenticatedRequest, context) => {
    const id = request.params.id;

    const reservationIndex = reservations.findIndex(r => r.id === id);
    if (reservationIndex === -1) {
      return {
        status: 404,
        jsonBody: { error: 'Reservation not found' },
      };
    }

    reservations[reservationIndex].status = 'cancelled';
    reservations[reservationIndex].updatedAt = new Date().toISOString();

    context.log(`[RESERVATION] Cancelled: ${id}`);

    return {
      status: 200,
      jsonBody: { success: true, message: 'Reservation cancelled' },
    };
  }, ['captain', 'manager', 'admin']),
});
