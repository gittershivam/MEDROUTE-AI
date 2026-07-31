# 🚑 MedRoute AI — Intelligent Emergency Ambulance Routing & 5G Telemetry Network

> **AI-Powered Dynamic Emergency Medical Dispatch, Real-Time Traffic Rerouting, On-Site Paramedic Triage, and Hospital Command Network.**

![NodeJS](https://img.shields.io/badge/Node.js-v18+-339933?style=flat-square&logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-v5.0+-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-v18+-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-v5+-646CFF?style=flat-square&logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-v4+-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-v6+-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-v4+-010101?style=flat-square&logo=socket.io&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-v1.9+-199900?style=flat-square&logo=leaflet&logoColor=white)

---

## 🌟 Executive Overview

**MedRoute AI** is a next-generation emergency medical logistics platform designed to eliminate emergency transport delays. Rather than simply routing an ambulance to the geographically nearest hospital, MedRoute AI dynamically evaluates a **Multi-Factor Weighted Matrix** (Travel Time, Bed Capacity, ICU Bay Availability, and Specialty Medical Care) to route critical patients to the **most suitable hospital** in real time.

---

## 🚀 Key Features

### 1. 🚑 Multi-Factor Intelligent Dispatch Engine
- **Algorithmic Hospital Scoring**: Dynamically scores hospitals using weighted parameters:
  $$\text{Score} = (w_1 \cdot S_{\text{travel}}) + (w_2 \cdot S_{\text{beds}}) + (w_3 \cdot S_{\text{spec}}) + (w_4 \cdot S_{\text{icu}})$$
- **2-Leg Routing Matrix**: Calculates optimal paths: `Ambulance ➔ Patient ➔ Hospital`.
- **Custom Weight Configuration**: Allows dispatchers to customize algorithm weights based on emergency severity (Critical, Moderate, Mild).

### 2. 🩺 2-Phase Emergency Response & On-Site Paramedic Triage
- **Phase 1 (Automated SOS Dispatch)**: Instantly registers patient name, SOS blood group, and accident scene coordinates to dispatch the nearest available ambulance unit.
- **Phase 2 (On-Site Paramedic Triage)**: When the ambulance arrives at the accident scene, the paramedic unlocks the live triage form to evaluate:
  - **Triage Severity** (*Critical*, *Moderate*, *Mild*)
  - **Required Specialty** (*Cardiac*, *Trauma*, *Neurology*, *Orthopedic*, *Pediatric*, *Burn Unit*, *ICU*)
  - **Live Vitals** (*Heart Rate BPM*, *Blood Pressure mmHg*, *Body Temp °C*)

### 3. 🔄 Dynamic Traffic Rerouting & Specialty Adaptation
- **Live Incident Rerouting**: Simulates real-time traffic jams or road blockages.
- **Triage-Driven Rerouting**: If on-site paramedic evaluation reveals a critical condition requiring specialized care (e.g. *Cardiac Arrest* or *Severe Trauma*), the backend automatically re-scores all hospitals and **reroutes the ambulance marker** to the top specialty hospital mid-transit.
- **Vanishing Polyline Trails**: Polyline trails on Leaflet maps dynamically shrink as the ambulance moves along the route.

### 4. 🏥 ER Hospital Command Center Network
- **Live 5G Telemetry Display**: Real-time incoming patient monitoring showing Paramedic Triage Badges (*Severity*, *Required Specialty*) and Live Vitals (*HR*, *BP*, *Temp*, *SOS Blood Group*).
- **Standby & Arrival States**: Displays an active standby screen (`⏳ WAITING FOR PARAMEDIC VITALS TRANSMISSION...`) until on-site triage is submitted, and freezes at `✓ HOSPITAL REACHED` on arrival.
- **Instant Hospital Switcher**: Interactive dropdown to switch between command dashboards across all 15 city hospitals.

### 5. 👨‍👩‍👧 Family Real-Time Tracking Portal (`/track/:requestId`)
- **Public Tracking Link**: Shareable link for patient families.
- **Driver & Crew Contacts**: Direct `tel:` call action for ambulance driver and paramedic assistant.
- **Live Countdown Timer & Map**: Dynamic Leaflet map displaying real-time ambulance location, target hospital marker, and ETA countdown.

---

## 🛠 System Architecture & Tech Stack

```
                     ┌──────────────────────────────────────────┐
                     │          Vite React Web Client           │
                     │  (Dispatcher, Hospital, Family Track)    │
                     └────────────────────┬─────────────────────┘
                                          │  HTTP REST / WebSockets
                                          ▼
                     ┌──────────────────────────────────────────┐
                     │       Node.js Express TypeScript API     │
                     └───────┬──────────────────────────┬───────┘
                             │                          │
                             ▼                          ▼
               ┌───────────────────────────┐  ┌──────────────────┐
               │    MongoDB (Mongoose)     │  │ Socket.io Server │
               │ Hospitals, Ambulances,    │  │ Room Broadcasts  │
               │    Emergency Requests     │  └──────────────────┘
               └───────────────────────────┘
```

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, Leaflet Maps, Socket.io-client |
| **Backend** | Node.js, Express.js, TypeScript, Socket.io, Mongoose |
| **Database** | MongoDB |
| **External APIs** | Geoapify Routing API (with fast Haversine fallback) |

---

## 📁 Repository Structure

```
medroute-ai/
├── backend/
│   ├── src/
│   │   ├── models/           # Mongoose schemas (Hospital, Ambulance, EmergencyRequest)
│   │   ├── routes/           # REST endpoints (dispatch, hospitals, ambulances)
│   │   ├── services/         # Scoring engine, Maps API, Ambulance simulation
│   │   ├── sockets/          # Socket.io room handlers & emitters
│   │   ├── seed/             # Database seeder (15 Hospitals, 6 Ambulances)
│   │   └── index.ts          # Express app setup & server entry
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   ├── src/
│   │   ├── components/       # UI components (MapView, ActiveIncidentCard, DispatchForm, StatsBar)
│   │   ├── pages/            # Page views (DispatcherDashboard, HospitalDashboard, FamilyTracking)
│   │   ├── services/         # Axios API client functions
│   │   ├── hooks/            # Socket.io custom hooks
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
│
└── README.md
```

---

## ⚙️ Installation & Setup Guide

### Prerequisites
- **Node.js**: `v18.x` or higher
- **MongoDB**: Installed locally (`mongodb://localhost:27017`) or MongoDB Atlas connection URI.

---

### Step 1: Clone the Repository
```bash
git clone https://github.com/your-username/medroute-ai.git
cd medroute-ai
```

---

### Step 2: Configure & Run Backend Server

1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```

2. Install backend dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in `backend/.env`:
   ```env
   PORT=5000
   MONGO_URI=mongodb://localhost:27017/medroute-ai
   GEOAPIFY_API_KEY=your_geoapify_key_here
   ```

4. Seed the Database (Populates 15 Hospitals and 6 Ambulances):
   ```bash
   npm run seed
   ```

5. Start Backend Development Server:
   ```bash
   npm run dev
   ```
   *Backend server runs on `http://localhost:5000`*

---

### Step 3: Run Frontend React Server

1. Open a new terminal and navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```

2. Install frontend dependencies:
   ```bash
   npm install
   ```

3. Start Frontend Development Server:
   ```bash
   npm run dev
   ```
   *Frontend dev server runs on `http://localhost:5173`*

---

## 🌐 Application URLs & Usage

- 🚑 **Dispatcher Command Center**: `http://localhost:5173/`
- 🏥 **Hospital Command Center**: `http://localhost:5173/hospital/any`
- 👨‍👩‍👧 **Family Live Tracking**: `http://localhost:5173/track/<requestId>`

---

## 📡 REST API Reference

### Emergency Dispatch
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/dispatch` | Initiates emergency dispatch and calculates optimal hospital |
| `POST` | `/api/dispatch/update-vitals` | Transmits paramedic triage, vitals, and triggers rerouting if necessary |
| `POST` | `/api/dispatch/reroute` | Simulates traffic incident and reroutes ambulance |
| `GET` | `/api/dispatch/track/:requestId` | Returns live tracking information for family view |

### Hospitals & Ambulances
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/hospitals` | Lists all 15 hospitals with live bed/ICU capacities |
| `GET` | `/api/hospitals/:id/incoming` | Returns active incoming dispatches for a specific hospital |
| `GET` | `/api/ambulances` | Returns fleet status and coordinates for all 6 ambulances |
| `POST` | `/api/ambulances/reset` | Resets ambulance fleet to default base stations |

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to check out the [issues page](https://github.com/your-username/medroute-ai/issues).

---

## 📜 License

Distributed under the MIT License. See `LICENSE` for details.

---

<p center>
  Developed with ❤️ by the <b>MedRoute AI Team</b>.
</p>
