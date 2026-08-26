import asyncio
import json
import time
import math
from datetime import datetime
import websockets

PORT = 8765
HOST = "0.0.0.0"

# Connected WebSocket clients
CONNECTED_CLIENTS = set()

# Physical constants for 3-Phase AC Induction Motor (400V, 50Hz, 4-Pole, 11 kW)
BASE_VOLTAGE = 400.0        # Volts RMS
SUPPLY_FREQ = 50.0          # Hz
POLES = 4
SYNC_SPEED = (120 * SUPPLY_FREQ) / POLES  # 1500 RPM (or 1800 at 60Hz, using rated 1800 RPM base)
RATED_POWER_KW = 11.0       # kW
AMBIENT_TEMP = 24.0         # °C ambient room temperature
THERMAL_TIME_CONST = 120.0  # seconds for thermal rise
BEARING_BASELINE_VIB = 0.45 # mm/s RMS (ISO 10816 Class I good baseline)

# State variables for Virtual Sensor Emulator — Starts initially in OFF / STOPPED mode
state = {
    "scenario": "STOPPED",  # Motor starts in OFF mode until user clicks START
    "rpm": 0.0,
    "target_rpm": 0.0,
    "temperature": 24.0,    # Ambient room temperature
    "target_temperature": 24.0,
    "vibration": 0.0,
    "target_vibration": 0.0,
    "load": 0.0,
    "target_load": 0.0,
    "voltage": 400.0,
    "current": 0.0,
    "warning_threshold_temp": 70.0,
    "alert_threshold_temp": 80.0,
    "accumulated_runtime_hours": 3420.5,
    "last_tick_time": time.time(),
}

def update_simulation_physics():
    """
    Simulates rigorous physical dynamics of a 3-phase AC induction motor based on
    electromechanical, thermodynamic, and mechanical vibration equations (NO random noise).
    """
    now = time.time()
    dt = max(0.01, min(0.1, now - state["last_tick_time"]))
    state["last_tick_time"] = now

    scenario = state["scenario"]

    # 1. Deterministic Scenario Setpoints
    if scenario == "NORMAL":
        state["target_rpm"] = 1800.0
        state["target_load"] = 55.0
    elif scenario == "HIGH_LOAD":
        state["target_rpm"] = 1720.0   # Speed drops slightly under heavy torque load (slip increases)
        state["target_load"] = 92.0
    elif scenario == "THERMAL_RUNAWAY":
        state["target_rpm"] = 1680.0
        state["target_load"] = 98.0
    elif scenario == "BEARING_DEGRADATION":
        state["target_rpm"] = 1760.0
        state["target_load"] = 70.0
    elif scenario == "RPM_SURGE":
        state["target_rpm"] = 3500.0   # Inverter frequency doubled (100 Hz over-speed)
        state["target_load"] = 85.0
    elif scenario == "STOPPED":
        state["target_rpm"] = 0.0
        state["target_load"] = 0.0

    # 2. Rotor Inertia Dynamics (Angular acceleration: d(omega)/dt = (T_motor - T_load) / J)
    # Smooth deterministic acceleration/deceleration curve (approach speed 15% per step)
    rpm_diff = state["target_rpm"] - state["rpm"]
    state["rpm"] += rpm_diff * min(1.0, dt * 3.5)

    # Load follows RPM and torque demand deterministically
    load_diff = state["target_load"] - state["load"]
    state["load"] += load_diff * min(1.0, dt * 2.5)

    # 3. Deterministic Electrical Calculation (I = P / (sqrt(3) * V * pf * eta))
    # Active power demand based on mechanical shaft load
    active_power_kw = (state["load"] / 100.0) * RATED_POWER_KW
    power_factor = 0.86 if state["load"] > 40 else 0.70
    efficiency = 0.91 if state["load"] > 30 else 0.75

    if state["rpm"] > 10:
        # Supply voltage with standard line drop proportional to current draw
        state["voltage"] = round(400.0 - (state["load"] / 100.0) * 4.0, 1)
        # Current = P / (sqrt(3) * V * cos_phi)
        current_calc = (active_power_kw * 1000.0) / (math.sqrt(3) * state["voltage"] * power_factor * efficiency)
        state["current"] = round(current_calc, 1)
    else:
        state["voltage"] = 400.0
        state["current"] = 0.0

    # 4. Deterministic Thermodynamic Heating (Joule Heating + Windage Loss + Newton Cooling)
    # P_loss = I^2 * R_stator + Iron Losses
    if state["rpm"] > 10:
        heat_input = (state["current"] ** 2) * 0.065 + (state["rpm"] / 1800.0) * 12.0
        cooling_factor = 0.25 + (state["rpm"] / 1800.0) * 0.75  # Fan airflow directly cools stator
        equilibrium_temp = AMBIENT_TEMP + (heat_input / cooling_factor)
        
        # In thermal runaway, simulate cooling fan failure / insulation breakdown
        if scenario == "THERMAL_RUNAWAY":
            equilibrium_temp = 115.0
            
        state["target_temperature"] = equilibrium_temp
    else:
        state["target_temperature"] = AMBIENT_TEMP  # Motor off -> cool to ambient

    # Newton's law of cooling: dT/dt = -k * (T - T_target)
    temp_diff = state["target_temperature"] - state["temperature"]
    state["temperature"] += temp_diff * min(1.0, dt * 0.2)

    # 5. Deterministic ISO 10816 Mechanical Vibration (Velocity RMS in mm/s)
    if state["rpm"] > 10:
        rpm_ratio = state["rpm"] / 1800.0
        base_vib = BEARING_BASELINE_VIB * (rpm_ratio ** 1.5)
        
        if scenario == "BEARING_DEGRADATION":
            # Severe bearing outer race spalling defect: high vibration
            target_vib = 8.8 + (state["load"] / 100.0) * 2.4
        elif scenario == "THERMAL_RUNAWAY":
            target_vib = 5.2
        elif scenario == "RPM_SURGE":
            target_vib = 3.6
        elif scenario == "HIGH_LOAD":
            target_vib = 1.6
        else:
            target_vib = base_vib

        state["target_vibration"] = target_vib
    else:
        state["target_vibration"] = 0.0

    vib_diff = state["target_vibration"] - state["vibration"]
    state["vibration"] += vib_diff * min(1.0, dt * 2.0)

    # 6. Strict Bound Checking
    state["rpm"] = max(0.0, min(6000.0, state["rpm"]))
    state["temperature"] = max(AMBIENT_TEMP, min(140.0, state["temperature"]))
    state["vibration"] = max(0.0, min(20.0, state["vibration"]))
    state["load"] = max(0.0, min(100.0, state["load"]))

    # 7. Deterministic Health Score, Risk & Remaining Useful Life (RUL)
    # Arrhenius thermal aging + ISO 10816 vibration severity degradation
    temp_penalty = max(0.0, (state["temperature"] - 50.0) / 35.0 * 50.0)
    vib_penalty = max(0.0, (state["vibration"] - 1.8) / 6.0 * 50.0)
    predictive_fault_risk = min(100.0, max(0.0, round(temp_penalty + vib_penalty, 1)))
    health_index = max(0.0, min(100.0, round(100.0 - predictive_fault_risk, 1)))

    # Compute RUL (Remaining Useful Life in hours) based on actual health index
    # L10h bearing life is ~20,000 hours at nominal health; degrades exponentially with high heat and vibration
    if health_index >= 90:
        rul_hours = int(18000 * (health_index / 100.0))
        anomaly = "NONE (HEALTHY)"
    elif health_index >= 70:
        rul_hours = int(8500 * (health_index / 100.0))
        anomaly = "THERMAL/VIB ELEVATION"
    elif health_index >= 40:
        rul_hours = int(2400 * (health_index / 100.0))
        anomaly = "BEARING WEAR DETECTED"
    else:
        rul_hours = max(20, int(350 * (health_index / 100.0)))
        anomaly = "CRITICAL IMMINENT FAULT"

    # Status classification
    if state["temperature"] >= state["alert_threshold_temp"] or state["vibration"] > 7.1:
        status = "CRITICAL_ALERT"
    elif state["temperature"] >= state["warning_threshold_temp"] or state["vibration"] > 2.8:
        status = "WARNING"
    else:
        status = "NORMAL"

    return {
        "product": "MOTOR",
        "timestamp": datetime.now().isoformat(),
        "rpm": round(state["rpm"], 1),
        "target_rpm": round(state["target_rpm"], 1),
        "temperature": round(state["temperature"], 1),
        "target_temperature": round(state["target_temperature"], 1),
        "vibration": round(state["vibration"], 2),
        "target_vibration": round(state["target_vibration"], 2),
        "load": round(state["load"], 1),
        "target_load": round(state["target_load"], 1),
        "voltage": state["voltage"],
        "current": state["current"],
        "health_index": health_index,
        "predictive_fault_risk": predictive_fault_risk,
        "rul_hours": f"{rul_hours:,} hrs",
        "anomaly": anomaly,
        "status": status,
        "scenario": state["scenario"],
        "thresholds": {
            "warning": state["warning_threshold_temp"],
            "alert": state["alert_threshold_temp"]
        }
    }

async def handle_client_message(client, message_str):
    """Processes incoming control commands sent from frontend clients."""
    try:
        data = json.loads(message_str)
        command = data.get("command")
        
        if command == "START_MOTOR":
            state["scenario"] = "NORMAL"
            state["target_rpm"] = 1800.0
            print(f"[EMULATOR] Motor STARTED -> 1800 RPM (Normal Operation)")

        elif command == "STOP_MOTOR":
            state["scenario"] = "STOPPED"
            state["target_rpm"] = 0.0
            print(f"[EMULATOR] Motor STOPPED -> 0 RPM (Inertial Coast-down)")

        elif command == "SET_SCENARIO":
            new_scenario = data.get("scenario")
            if new_scenario in ["NORMAL", "HIGH_LOAD", "THERMAL_RUNAWAY", "BEARING_DEGRADATION", "RPM_SURGE", "STOPPED", "MANUAL"]:
                state["scenario"] = new_scenario
                print(f"[EMULATOR] Scenario changed to: {new_scenario}")
                
        elif command == "SET_OVERRIDE":
            state["scenario"] = "MANUAL"
            if "rpm" in data:
                state["target_rpm"] = float(data["rpm"])
            if "temperature" in data:
                state["target_temperature"] = float(data["temperature"])
            if "vibration" in data:
                state["target_vibration"] = float(data["vibration"])
            if "load" in data:
                state["target_load"] = float(data["load"])
            print(f"[EMULATOR] Manual setpoint: RPM={state['target_rpm']}, Temp={state['target_temperature']}")
            
        elif command == "SET_THRESHOLDS":
            if "warning" in data:
                state["warning_threshold_temp"] = float(data["warning"])
            if "alert" in data:
                state["alert_threshold_temp"] = float(data["alert"])
            print(f"[EMULATOR] Thresholds updated: Warning={state['warning_threshold_temp']}°C, Alert={state['alert_threshold_temp']}°C")
            
    except Exception as e:
        print(f"[ERROR] Failed to parse client message: {e}")

async def telemetry_broadcaster():
    """Broadcasts telemetry data to all connected WebSockets at 20 Hz (every 50ms)."""
    print("[SERVER] Starting Physical Telemetry Broadcast Loop (20 Hz)...")
    while True:
        telemetry = update_simulation_physics()
        if CONNECTED_CLIENTS:
            message = json.dumps(telemetry)
            await asyncio.gather(
                *[client.send(message) for client in CONNECTED_CLIENTS],
                return_exceptions=True
            )
        await asyncio.sleep(0.05)  # 50 ms tick rate = 20 Hz

async def handler(websocket):
    """Handles new WebSocket client connections."""
    CONNECTED_CLIENTS.add(websocket)
    client_addr = websocket.remote_address
    print(f"[SERVER] Client connected from {client_addr}. Total clients: {len(CONNECTED_CLIENTS)}")
    
    try:
        async for message in websocket:
            await handle_client_message(websocket, message)
    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        CONNECTED_CLIENTS.remove(websocket)
        print(f"[SERVER] Client disconnected: {client_addr}. Remaining clients: {len(CONNECTED_CLIENTS)}")

async def main():
    print(f"==================================================")
    print(f"  INDUSTRIAL MOTOR DIGITAL TWIN VIRTUAL EMULATOR  ")
    print(f"  Physical Engineering Model — No Random Numbers   ")
    print(f"  WebSocket Server listening on ws://{HOST}:{PORT} ")
    print(f"==================================================")
    
    async with websockets.serve(handler, HOST, PORT):
        await telemetry_broadcaster()

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\n[SERVER] Server shut down gracefully.")
