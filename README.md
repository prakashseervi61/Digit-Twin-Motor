# TOPIC 5: DIGITAL TWIN TECHNOLOGY
## Real-Time 3D Industrial Motor Telemetry & Dynamic Fault Forecasting

A high-performance, real-time 3D Digital Twin web platform built with **Three.js / WebGL**, **TypeScript**, and **Python WebSockets**. The system renders interactive 3D industrial electric motors synchronized live with physical telemetry equations, automated fault forecasting, and interactive operational controls.

---

## 🌟 Key Features

### 1. 3D Procedural Motor Digital Twins (WebGL / Three.js)
- **Multiple Industrial Electric Motors**:
  - ⚡ **3-Phase AC Induction Motor**: 11 kW squirrel-cage motor with cooling fins, 8-blade ventilation fan, SKF deep-groove ball bearings, and terminal junction box.
  - 🎯 **Brushless AC Servo Motor (PMSM)**: NEMA 34 square flange, 24-bit optical encoder, and zero-backlash bellows coupling.
  - 🌀 **High-Speed BLDC Spindle Motor**: 12,000 RPM anodized spindle with precision ER11 collet chuck and cooling blades.
  - 📐 **NEMA 23 Hybrid Stepper Motor**: 1.8° precision toothed stator stack, D-cut shaft, and GT2 timing pulley.
  - 💨 **Direct-Drive Wind Turbine Motor**: 2.0 MW turbine nacelle, tower pedestal, and 3 aerodynamic pitch-controlled blades.
- **Dynamic Physical Bindings**:
  - **Shaft & Blade Rotation**: Driven in real time by telemetry RPM and time delta ($\Delta t$).
  - **Thermal Emissive Shader**: Smooth transition from Cool Industrial Slate ($<50^\circ\text{C}$) to Overheat Amber ($50\text{--}80^\circ\text{C}$) and Pulsing Crimson Alert ($>80^\circ\text{C}$).
  - **Vibration Displacement Jitter**: High-frequency mechanical micro-jitter adhering to ISO 10816 vibration severity standards.
  - **3D Component Inspection**: Click any component in the 3D scene (stator core, encoder, bearings, collet, pulley) to open technical specs, manufacturer details, and spare parts inventory.

### 2. Physical Virtual Sensor Emulator (`server.py`)
- High-frequency **20 Hz WebSocket Server** broadcasting deterministic, equation-based telemetry (no random jitter numbers):
  - **Electromechanical Torque & Slip**: Angular acceleration curves derived from $J \frac{d\omega}{dt} = T_m - T_L$.
  - **3-Phase AC Electrical Equations**: Dynamic current ($I = \frac{P}{\sqrt{3} \cdot V \cdot \cos\varphi \cdot \eta}$) and load-dependent line voltage drops.
  - **Thermodynamic Heat Balance**: Joule heating ($I^2 R$) balanced by Newton's law of cooling and fan airflow.
  - **ISO 10816 Vibration Model**: Velocity RMS ($v_{\text{RMS}}$) scaling with rotational velocity.
  - **Health Index & Remaining Useful Life (RUL)**: Arrhenius thermal aging and vibration severity decay calculations.

### 3. Light Industrial HMI Design System
- **realvirtual-WEB Inspired Aesthetics**:
  - Frosted glassmorphism panels (`backdrop-filter: blur(16px)`).
  - High-contrast slate typography (`Inter` font).
  - Full-bleed 3D viewport canvas.
  - Clean light studio environment with ambient daylight and directional shadows.

### 4. Operational Controls & Scenario Simulation
- **Start / Stop / E-Stop**:
  - Initial startup in **OFF mode** ($0\text{ RPM}$, $0\text{ A}$, ambient $24^\circ\text{C}$).
  - **START** spins up the motor smoothly to rated speed ($1800\text{ RPM}$).
  - **STOP** triggers physical inertial coast-down to $0\text{ RPM}$.
  - **E-STOP** triggers instant safety shutdown.
- **Scenario Simulator**:
  - `Normal Operation` (1800 RPM, 45°C nominal)
  - `High Load Test` (1720 RPM, 72°C high slip)
  - `Thermal Runaway` (1680 RPM, 115°C critical overheat)
  - `Bearing Failure` (1760 RPM, 8.8 mm/s severe vibration)
  - `RPM Spike Test` (3500 RPM over-speed)
  - `Motor Off (0 RPM)` (0 RPM coast-down)
- **Synchronized Overrides**: Manual sliders for Target RPM, Target Temperature, and Alert Thresholds automatically sync with scenario selections.

---

## 🛠️ Architecture & Tech Stack

```
   ┌────────────────────────────────────────────────────────┐
   │            Virtual Sensor Emulator (Python)            │
   │   - 3-Phase Electrical & Thermodynamic Equations       │
   │   - ISO 10816 Mechanical Vibration Model               │
   │   - 20 Hz WebSocket Broadcaster (server.py)            │
   └───────────────────────────┬────────────────────────────┘
                               │ ws://localhost:8765
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │           Digital Twin Web Client (TypeScript)         │
   │  ┌──────────────────────┐    ┌──────────────────────┐  │
   │  │ Three.js 3D Viewport │    │ Light Industrial HMI │  │
   │  │ - 5 Procedural Motors│    │ - Telemetry Cards    │  │
   │  │ - Thermal Shaders    │    │ - Health Gauge & RUL │  │
   │  │ - Raycast Inspector  │    │ - Real-Time Chart.js │  │
   │  └──────────────────────┘    └──────────────────────┘  │
   └────────────────────────────────────────────────────────┘
```

- **Frontend**: TypeScript, Three.js, Chart.js, Vite
- **Backend / Emulator**: Python 3, `websockets`, `asyncio`
- **Styling**: Vanilla CSS, realvirtual-WEB Glassmorphism Design Tokens

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** (v18+ recommended)
- **Python** (v3.9+ with `websockets` installed)

```bash
pip install websockets
```

### 2. Installation
```bash
# Install frontend dependencies
npm install
```

### 3. Running the Application

**Step A: Start the Virtual Sensor Emulator**
```bash
python server.py
```
*(Server starts broadcasting telemetry on `ws://localhost:8765`)*

**Step B: Start the Frontend Web App**
```bash
npm run dev
```
*(Open the URL displayed in the terminal, typically `http://localhost:5173`)*

---

## 🧪 Operational Workflow

1. Open `http://localhost:5173` in your browser.
2. The motor initializes in **OFF Mode** (`0 RPM`).
3. Select your desired motor from the top dropdown:
   - *3-Phase AC Induction Motor*
   - *Brushless AC Servo Motor*
   - *High-Speed BLDC Spindle Motor*
   - *NEMA 23 Hybrid Stepper Motor*
   - *Direct-Drive Wind Turbine Motor*
4. Click **`START`** to spin up the motor and begin real-time telemetry streaming.
5. Select failure scenarios (`Thermal Runaway`, `Bearing Failure`) to test visual thermal color changes, vibration jitter, and alarm thresholds.
6. Click any component on the 3D model to inspect engineering part numbers and spare parts.
7. Click **`STOP`** or **`E-STOP`** to decelerate the motor back to 0 RPM.
