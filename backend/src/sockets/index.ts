import { Server } from 'socket.io';

let io: Server;

export function initSocket(server: any, clientUrl: string): Server {
  io = new Server(server, {
    cors: {
      origin: clientUrl,
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    // Dispatcher or family joins a specific emergency request room
    socket.on('join:request', ({ requestId }: { requestId: string }) => {
      socket.join(`request:${requestId}`);
      console.log(`Socket ${socket.id} joined request:${requestId}`);
    });

    // Hospital dashboard joins its own room
    socket.on('join:hospital', ({ hospitalId }: { hospitalId: string }) => {
      socket.join(`hospital:${hospitalId}`);
      console.log(`Socket ${socket.id} joined hospital:${hospitalId}`);
    });

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function getIO(): Server {
  if (!io) throw new Error('Socket.io not initialised — call initSocket first');
  return io;
}

// ─── Emitter helpers (called from routes) ─────────────────────────────────────

export function emitAmbulancePosition(
  requestId: string,
  ambulanceId: string,
  lat: number,
  lng: number,
  remainingPolyline?: [number, number][]
) {
  getIO().to(`request:${requestId}`).emit('ambulance:position', {
    ambulanceId,
    lat,
    lng,
    requestId,
    remainingPolyline,
  });
}

export function emitDispatchCompleted(
  requestId: string,
  ambulanceId: string,
  hospitalName: string
) {
  getIO().to(`request:${requestId}`).emit('dispatch:completed', {
    requestId,
    ambulanceId,
    hospitalName,
    message: 'Patient delivered to hospital successfully',
  });
}

export function emitDispatchAssigned(
  requestId: string,
  ambulanceId: string,
  hospitalId: string,
  eta: number
) {
  getIO().to(`request:${requestId}`).emit('dispatch:assigned', {
    requestId,
    ambulanceId,
    hospitalId,
    eta,
  });
}

export function emitDispatchRerouted(
  requestId: string,
  newHospitalId: string,
  newHospitalName: string,
  newHospitalLat: number,
  newHospitalLng: number,
  newRoute: [number, number][],
  newEta: number,
  reason: string
) {
  getIO().to(`request:${requestId}`).emit('dispatch:rerouted', {
    requestId,
    newHospitalId,
    newHospitalName,
    newHospitalLat,
    newHospitalLng,
    newRoute,
    newEta,
    reason,
  });
}

export function emitHospitalUpdated(
  hospitalId: string,
  availableBeds: number,
  icuAvailable: boolean
) {
  getIO().to(`hospital:${hospitalId}`).emit('hospital:updated', {
    hospitalId,
    availableBeds,
    icuAvailable,
  });
  // Also broadcast to all dispatchers so map markers update
  getIO().emit('hospital:updated', { hospitalId, availableBeds, icuAvailable });
}

export function emitFamilyNotification(
  requestId: string,
  message: string,
  eta: number,
  hospitalName: string,
  ambulanceNumber: string,
  assistantPhone?: string
) {
  getIO().to(`request:${requestId}`).emit('notification:family', {
    message,
    eta,
    hospitalName,
    ambulanceNumber,
    assistantPhone,
  });
}

export function emitHospitalNotification(
  hospitalId: string,
  data: any
) {
  getIO().to(`hospital:${hospitalId}`).emit('hospital:incoming', data);
}

export function emitHospitalArrival(
  hospitalId: string,
  requestId: string
) {
  getIO().to(`hospital:${hospitalId}`).emit('hospital:arrival', { hospitalId, requestId });
}

export function emitHospitalReroutedAway(
  hospitalId: string,
  requestId: string
) {
  getIO().to(`hospital:${hospitalId}`).emit('hospital:rerouted-away', { hospitalId, requestId });
}

export function emitVitalsUpdated(
  hospitalId: string,
  data: any
) {
  getIO().to(`hospital:${hospitalId}`).emit('vitals:updated', data);
}
