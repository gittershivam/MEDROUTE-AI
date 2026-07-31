# MedRoute AI — Backend

## Setup

1. Clone repo, go into backend:
```
cd backend
npm install
```

2. Create `.env` from the example:
```
cp .env.example .env
```
Fill in your `MONGODB_URI` and `GOOGLE_MAPS_API_KEY`.

3. Test your Google Maps key first (do this before anything else):
```
npm run seed -- src/seed/testMaps.ts
```
Or: `npx ts-node src/seed/testMaps.ts`

4. Seed the database:
```
npm run seed
```

5. Start the dev server:
```
npm run dev
```
Server runs on http://localhost:5000

## API Quick Reference
- POST /api/dispatch — submit emergency
- GET  /api/hospitals — all hospitals  
- GET  /api/ambulances — all ambulances
- POST /api/dispatch/simulate-incident — trigger reroute (body: { requestId })
- POST /api/admin/update-beds — change beds (body: { hospitalId, availableBeds, icuAvailable })
- GET  /api/health — health check

## Socket Events
Server → Client: ambulance:position, dispatch:assigned, dispatch:rerouted, hospital:updated, notification:family
Client → Server: join:request, join:hospital
