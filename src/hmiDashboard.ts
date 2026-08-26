import { ProductType, TelemetryPayload, ComponentMetadata, PRODUCT_METRICS, MetricDisplayConfig } from './types/digitalTwin';
import { SignalBridge } from './signalBridge';
import { TwinSceneEngine } from './twinSceneEngine';

export class HmiDashboard {
  private signalBridge: SignalBridge;
  private sceneEngine: TwinSceneEngine;
  private audioCtx: AudioContext | null = null;
  private isEstop = false;
  private currentProduct: ProductType = 'INDUCTION_MOTOR';
  private lastLoggedStatus = 'NORMAL';

  // Continuous Dynamic Motor Humming Audio Nodes
  private motorHumOsc: OscillatorNode | null = null;
  private motorSubOsc: OscillatorNode | null = null;
  private motorHumGain: GainNode | null = null;
  private motorHumFilter: BiquadFilterNode | null = null;
  private isAudioInitialized = false;

  constructor(signalBridge: SignalBridge, sceneEngine: TwinSceneEngine) {
    this.signalBridge = signalBridge;
    this.sceneEngine = sceneEngine;
    this.initEventListeners();
    this.createInspectionModalMarkup();
    this.sceneEngine.setOnComponentSelected((metadata) => this.showComponentInspectionModal(metadata));
  }

  public logEvent(msg: string, level: 'info' | 'warn' | 'alert' = 'info'): void {
    const stream = document.getElementById('event-log-stream');
    if (!stream) return;

    const timeStr = new Date().toTimeString().split(' ')[0];
    const entry = document.createElement('div');
    entry.className = `log-entry log-${level}`;
    entry.innerHTML = `<span class="log-ts">[${timeStr}]</span> <span class="log-msg">${msg}</span>`;

    stream.appendChild(entry);
    stream.scrollTop = stream.scrollHeight;

    // Keep maximum 50 entries to prevent memory buildup
    while (stream.children.length > 50) {
      stream.removeChild(stream.children[0]);
    }
  }

  public setProduct(productType: ProductType): void {
    this.currentProduct = productType;
    this.updateMetricLabels();
  }

  private updateMetricLabels(): void {
    const metrics = PRODUCT_METRICS[this.currentProduct];
    const cards = ['card-rpm', 'card-temp', 'card-vib', 'card-load'];

    metrics.forEach((m, i) => {
      if (i >= 4) return;
      const titleEl = document.querySelector(`#${cards[i]} .kpi-label`);
      const unitEl = document.querySelector(`#${cards[i]} .kpi-unit`);
      if (titleEl) titleEl.textContent = m.label;
      if (unitEl) unitEl.textContent = m.unit;
    });
  }

  private createInspectionModalMarkup(): void {
    const modal = document.createElement('div');
    modal.id = 'component-inspection-drawer';
    modal.className = 'inspection-drawer hidden';
    modal.innerHTML = `
      <div class="drawer-header">
        <div class="drawer-title-group">
          <span class="drawer-tag">3D COMPONENT INSPECTOR</span>
          <h3 id="drawer-comp-name"></h3>
        </div>
        <button class="btn-close-drawer" id="btn-close-drawer">&times;</button>
      </div>
      <div class="drawer-body">
        <div class="info-row"><span class="info-label">PART NUMBER</span><span class="info-val" id="drawer-part-no"></span></div>
        <div class="info-row"><span class="info-label">MANUFACTURER</span><span class="info-val" id="drawer-mfg"></span></div>
        <div class="info-row"><span class="info-label">NEXT MAINTENANCE</span><span class="info-val text-cyan" id="drawer-next-maint"></span></div>
        <div class="drawer-section-title">TECHNICAL SPECIFICATIONS</div>
        <div class="specs-grid" id="drawer-specs-grid"></div>
        <div class="drawer-section-title">SPARE PARTS INVENTORY</div>
        <div class="spare-parts-list" id="drawer-spares-list"></div>
      </div>`;
    document.body.appendChild(modal);
    document.getElementById('btn-close-drawer')?.addEventListener('click', () => modal.classList.add('hidden'));
  }

  public showComponentInspectionModal(metadata: ComponentMetadata | null): void {
    const drawer = document.getElementById('component-inspection-drawer');
    if (!drawer) return;
    if (!metadata) { drawer.classList.add('hidden'); return; }

    document.getElementById('drawer-comp-name')!.innerText = metadata.name;
    document.getElementById('drawer-part-no')!.innerText = metadata.partNumber;
    document.getElementById('drawer-mfg')!.innerText = metadata.manufacturer;
    document.getElementById('drawer-next-maint')!.innerText = metadata.nextScheduledMaintenance;

    document.getElementById('drawer-specs-grid')!.innerHTML = Object.entries(metadata.specifications)
      .map(([k, v]) => `<div class="spec-pill"><span class="spec-k">${k}:</span> <span class="spec-v">${v}</span></div>`).join('');

    document.getElementById('drawer-spares-list')!.innerHTML = metadata.spareParts
      .map((p) => `<div class="spare-row"><span>${p.name} (${p.sku})</span><span class="stock-badge">Stock: ${p.stock}</span></div>`).join('');

    drawer.classList.remove('hidden');
  }

  public updateTelemetry(telemetry: TelemetryPayload): void {
    const metrics = PRODUCT_METRICS[this.currentProduct];
    const valIds = ['val-rpm', 'val-temp', 'val-vib', 'val-load'];
    const barIds = ['bar-rpm', 'bar-temp', 'bar-vib', 'bar-load'];

    metrics.forEach((m, i) => {
      if (i >= 4) return;
      const val = (telemetry as any)[m.key];
      if (val === undefined) return;

      const valEl = document.getElementById(valIds[i]);
      const barEl = document.getElementById(barIds[i]);

      if (valEl) {
        valEl.innerText = typeof val === 'number' ? (Number.isInteger(val) ? val.toString() : val.toFixed(1)) : String(val);
        valEl.className = 'kpi-value';
      }
      if (barEl) {
        barEl.style.width = `${Math.min(100, ((val - m.min) / (m.max - m.min)) * 100)}%`;
      }
    });

    // Status-based coloring and automatic Event Log tracking
    if ('status' in telemetry) {
      const status = (telemetry as any).status;
      const valEl0 = document.getElementById(valIds[0]);
      if (status === 'CRITICAL_ALERT' && valEl0) valEl0.className = 'kpi-value text-alert';
      else if (status === 'WARNING' && valEl0) valEl0.className = 'kpi-value text-warning';

      // Log status transitions into Event Log
      if (status !== this.lastLoggedStatus) {
        if (status === 'CRITICAL_ALERT') {
          this.logEvent(`CRITICAL ALARM: Stator thermal/vibration threshold exceeded!`, 'alert');
        } else if (status === 'WARNING') {
          this.logEvent(`WARNING: Thermal/Vibration elevated above standard operating limits.`, 'warn');
        } else if (status === 'NORMAL' && this.lastLoggedStatus !== 'NORMAL') {
          this.logEvent(`System restored to NORMAL operating condition.`, 'info');
        }
        this.lastLoggedStatus = status;
      }
    }

    // Alarm banner
    if ('status' in telemetry && (telemetry as any).status === 'CRITICAL_ALERT') {
      const m = metrics[0];
      const val = (telemetry as any)[m.key];
      this.triggerAlarmBanner(true, `CRITICAL ${m.label} ALERT`, `${m.label} at ${val}${m.unit} exceeds threshold.`);
      this.playAlarmBeep();
    } else {
      this.triggerAlarmBanner(false);
    }

    // Health index (shared across products)
    if ('health_index' in telemetry) {
      const hi = (telemetry as any).health_index;
      const valHealth = document.getElementById('val-health');
      if (valHealth) valHealth.innerText = Math.round(hi).toString();
      const radialFill = document.getElementById('radial-health-fill') as SVGCircleElement | null;
      if (radialFill) {
        radialFill.style.strokeDashoffset = (264 - (264 * hi) / 100).toString();
        radialFill.style.stroke = hi < 50 ? '#ef4444' : hi < 75 ? '#f59e0b' : '#10b981';
      }
    }

    // Risk
    if ('predictive_fault_risk' in telemetry) {
      const valRisk = document.getElementById('val-risk');
      if (valRisk) valRisk.textContent = `${(telemetry as any).predictive_fault_risk.toFixed(1)}%`;
    }

    // Remaining Useful Life (RUL) & Anomaly Status from real physics
    if ('rul_hours' in telemetry) {
      const valRul = document.getElementById('val-rul');
      if (valRul) valRul.textContent = (telemetry as any).rul_hours;
    }
    if ('anomaly' in telemetry) {
      const valAnomaly = document.getElementById('val-anomaly-status');
      if (valAnomaly) valAnomaly.textContent = (telemetry as any).anomaly;
    }

    // Update Overrides Sliders and Target Values dynamically when Scenario changes
    if ('target_rpm' in telemetry) {
      const targetRpm = Math.round((telemetry as any).target_rpm);
      const sliderRpm = document.getElementById('input-slider-rpm') as HTMLInputElement | null;
      const labelRpm = document.getElementById('slider-rpm-val');
      const targetDisplay = document.getElementById('val-target-rpm');
      if (sliderRpm && document.activeElement !== sliderRpm) sliderRpm.value = targetRpm.toString();
      if (labelRpm) labelRpm.innerText = `${targetRpm} RPM`;
      if (targetDisplay) targetDisplay.innerText = targetRpm.toString();
    }

    if ('target_temperature' in telemetry) {
      const targetTemp = Math.round((telemetry as any).target_temperature);
      const sliderTemp = document.getElementById('input-slider-temp') as HTMLInputElement | null;
      const labelTemp = document.getElementById('slider-temp-val');
      if (sliderTemp && document.activeElement !== sliderTemp) sliderTemp.value = targetTemp.toString();
      if (labelTemp) labelTemp.innerText = `${targetTemp} °C`;
    }

    if ('thresholds' in telemetry && (telemetry as any).thresholds) {
      const alertThreshold = Math.round((telemetry as any).thresholds.alert);
      const sliderAlert = document.getElementById('input-slider-alert') as HTMLInputElement | null;
      const labelAlert = document.getElementById('slider-alert-val');
      const alertDisplay = document.getElementById('val-threshold-alert-display');
      if (sliderAlert && document.activeElement !== sliderAlert) sliderAlert.value = alertThreshold.toString();
      if (labelAlert) labelAlert.innerText = `${alertThreshold} °C`;
      if (alertDisplay) alertDisplay.innerText = `${alertThreshold}°C`;
    }

    // Scenario tag & active scenario button synchronization
    if ('scenario' in telemetry) {
      const sc = (telemetry as any).scenario;
      const scTag = document.getElementById('active-scenario-tag');
      if (scTag) scTag.innerText = sc;

      document.querySelectorAll('.btn-scenario').forEach((btn) => {
        if (btn.getAttribute('data-scenario') === sc) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });
    }

    // Real-time continuous spinning motor sound adjustment
    const currentRpm = 'rpm' in telemetry ? Number((telemetry as any).rpm) : 0;
    const currentLoad = 'load' in telemetry ? Number((telemetry as any).load) : 50;
    this.updateRunningMotorSound(currentRpm, currentLoad);
  }

  /**
   * Initializes continuous realistic electric motor humming sound loops
   */
  private initContinuousMotorAudio(): void {
    if (this.isAudioInitialized) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      // 1. Primary rotor frequency harmonic oscillator (Sawtooth with low-pass)
      this.motorHumOsc = ctx.createOscillator();
      this.motorHumOsc.type = 'sawtooth';
      this.motorHumOsc.frequency.setValueAtTime(30, ctx.currentTime);

      // 2. Sub-bass magnetic flux oscillator (Sine wave)
      this.motorSubOsc = ctx.createOscillator();
      this.motorSubOsc.type = 'sine';
      this.motorSubOsc.frequency.setValueAtTime(25, ctx.currentTime);

      // 3. Dynamic Biquad Filter (Simulates motor housing acoustic resonance)
      this.motorHumFilter = ctx.createBiquadFilter();
      this.motorHumFilter.type = 'lowpass';
      this.motorHumFilter.frequency.setValueAtTime(160, ctx.currentTime);
      this.motorHumFilter.Q.setValueAtTime(2.5, ctx.currentTime);

      // 4. Master Gain node (Controls volume smoothly based on motor RPM)
      this.motorHumGain = ctx.createGain();
      this.motorHumGain.gain.setValueAtTime(0.0001, ctx.currentTime);

      // Wire audio graph
      this.motorHumOsc.connect(this.motorHumFilter);
      this.motorSubOsc.connect(this.motorHumFilter);
      this.motorHumFilter.connect(this.motorHumGain);
      this.motorHumGain.connect(ctx.destination);

      this.motorHumOsc.start();
      this.motorSubOsc.start();
      this.isAudioInitialized = true;
    } catch (e) {
      console.warn('[AUDIO] Continuous audio initialization error:', e);
    }
  }

  /**
   * Dynamically adjusts pitch and volume of the spinning motor sound live with RPM
   */
  private updateRunningMotorSound(rpm: number, load: number): void {
    if (!this.isAudioInitialized && rpm > 5) {
      this.initContinuousMotorAudio();
    }
    if (!this.isAudioInitialized || !this.audioCtx || !this.motorHumOsc || !this.motorHumGain || !this.motorHumFilter || !this.motorSubOsc) {
      return;
    }

    const now = this.audioCtx.currentTime;

    if (rpm > 10) {
      // Motor fundamental pitch = (RPM / 60) * pole_pairs * harmonics
      // Normal 1800 RPM = ~120 Hz fundamental with resonant harmonics up to 450 Hz
      const baseFreq = Math.max(25, Math.min(800, (rpm / 1800) * 110));
      const subFreq = baseFreq * 0.5;
      const filterCutoff = Math.max(120, Math.min(1200, 160 + (rpm / 1800) * 400 + (load / 100) * 150));
      
      // Volume increases smoothly with RPM and mechanical load
      const targetVolume = Math.min(0.12, 0.02 + (rpm / 3000) * 0.06 + (load / 100) * 0.03);

      this.motorHumOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
      this.motorSubOsc.frequency.setTargetAtTime(subFreq, now, 0.05);
      this.motorHumFilter.frequency.setTargetAtTime(filterCutoff, now, 0.08);
      this.motorHumGain.gain.setTargetAtTime(targetVolume, now, 0.05);
    } else {
      // Motor is stopped or idle -> smoothly fade volume to silent
      this.motorHumGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
  }

  private triggerAlarmBanner(show: boolean, title = '', desc = ''): void {
    const banner = document.getElementById('alarm-banner');
    if (!banner) return;
    if (show) {
      document.getElementById('alarm-title')!.innerText = title;
      document.getElementById('alarm-desc')!.innerText = desc;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  private getAudioContext(): AudioContext | null {
    try {
      if (!this.audioCtx) {
        this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      return this.audioCtx;
    } catch (e) {
      return null;
    }
  }

  /**
   * Realistic Industrial Motor Start / Spin-up Sound Effect
   * Contactor relay clunk + rising AC induction hum (50 Hz -> 480 Hz) + harmonic whine
   */
  private playMotorStartSound(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Heavy electromagnetic contactor switch 'CLACK-THUD'
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(140, now);
    clickOsc.frequency.exponentialRampToValueAtTime(30, now + 0.08);
    clickGain.gain.setValueAtTime(0.35, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.1);

    // 2. 3-Phase AC motor winding spin-up rising pitch (Sub-harmonic 60Hz ramping to 320Hz)
    const motorOsc = ctx.createOscillator();
    const motorGain = ctx.createGain();
    motorOsc.type = 'sawtooth';
    motorOsc.frequency.setValueAtTime(45, now + 0.05);
    motorOsc.frequency.exponentialRampToValueAtTime(360, now + 1.8);

    motorGain.gain.setValueAtTime(0.001, now);
    motorGain.gain.linearRampToValueAtTime(0.12, now + 0.2);
    motorGain.gain.linearRampToValueAtTime(0.08, now + 1.2);
    motorGain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

    // Low-pass filter to give deep industrial enclosure rumble
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(180, now + 0.05);
    filter.frequency.exponentialRampToValueAtTime(900, now + 1.8);

    motorOsc.connect(filter);
    filter.connect(motorGain);
    motorGain.connect(ctx.destination);

    motorOsc.start(now + 0.05);
    motorOsc.stop(now + 2.2);
  }

  /**
   * Realistic Industrial Motor Stop / Inertial Rundown Sound Effect
   * Contactor de-energize click + descending rotor frequency whine (360 Hz -> 20 Hz)
   */
  private playMotorStopSound(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Contactor release 'CLACK'
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(220, now);
    clickOsc.frequency.exponentialRampToValueAtTime(40, now + 0.06);
    clickGain.gain.setValueAtTime(0.2, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.08);

    // 2. Inertial mechanical coast-down decelerating hum
    const coastOsc = ctx.createOscillator();
    const coastGain = ctx.createGain();
    coastOsc.type = 'sine';
    coastOsc.frequency.setValueAtTime(320, now);
    coastOsc.frequency.exponentialRampToValueAtTime(25, now + 1.9);

    coastGain.gain.setValueAtTime(0.12, now);
    coastGain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);

    coastOsc.connect(coastGain);
    coastGain.connect(ctx.destination);

    coastOsc.start(now);
    coastOsc.stop(now + 2.0);
  }

  /**
   * Emergency Stop Hard Solenoid Trip Sound Effect
   */
  private playEstopSound(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.18);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  private playAlarmBeep(): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch (e) {}
  }

  private initEventListeners(): void {
    // Camera presets
    document.querySelectorAll('.btn-cam').forEach((btn) => {
      btn.addEventListener('click', (e: Event) => {
        document.querySelectorAll('.btn-cam').forEach((b) => b.classList.remove('active'));
        (e.target as HTMLElement).classList.add('active');
        this.sceneEngine.setCameraPreset((e.target as HTMLElement).getAttribute('data-view') as any);
      });
    });
    document.getElementById('btn-reset-cam')?.addEventListener('click', () => this.sceneEngine.setCameraPreset('isometric'));

    // Scenario buttons
    document.querySelectorAll('.btn-scenario').forEach((btn) => {
      btn.addEventListener('click', (e: Event) => {
        document.querySelectorAll('.btn-scenario').forEach((b) => b.classList.remove('active'));
        (e.target as HTMLElement).classList.add('active');
        const scenario = (e.target as HTMLElement).getAttribute('data-scenario');
        if (scenario === 'STOPPED') {
          this.playMotorStopSound();
          this.logEvent(`Motor commanded to STOP (Inertial Coast-down).`, 'warn');
        } else {
          this.playMotorStartSound();
          this.logEvent(`Scenario switched to [${scenario}]. Physical setpoints active.`, 'info');
        }
        this.signalBridge.sendControlCommand({ command: 'SET_SCENARIO', scenario });
      });
    });

    // Manual sliders
    document.getElementById('input-slider-rpm')?.addEventListener('input', (e: Event) => {
      const rpm = parseFloat((e.target as HTMLInputElement).value);
      document.getElementById('slider-rpm-val')!.innerText = `${rpm} RPM`;
      this.signalBridge.sendControlCommand({ command: 'SET_OVERRIDE', rpm });
    });
    document.getElementById('input-slider-temp')?.addEventListener('input', (e: Event) => {
      const temp = parseFloat((e.target as HTMLInputElement).value);
      document.getElementById('slider-temp-val')!.innerText = `${temp} °C`;
      this.signalBridge.sendControlCommand({ command: 'SET_OVERRIDE', temperature: temp });
    });
    document.getElementById('input-slider-alert')?.addEventListener('input', (e: Event) => {
      const alert = parseFloat((e.target as HTMLInputElement).value);
      document.getElementById('slider-alert-val')!.innerText = `${alert} °C`;
      document.getElementById('val-threshold-alert-display')!.innerText = `${alert}°C`;
      this.signalBridge.sendControlCommand({ command: 'SET_THRESHOLDS', alert });
    });

    // Start Motor Button
    document.getElementById('btn-motor-start')?.addEventListener('click', () => {
      this.isEstop = false;
      this.playMotorStartSound();
      this.logEvent(`START command issued. Motor energizing to rated speed.`, 'info');
      this.signalBridge.sendControlCommand({ command: 'START_MOTOR' });
      document.querySelectorAll('.btn-scenario').forEach((b) => b.classList.remove('active'));
      document.querySelector('.btn-scenario[data-scenario="NORMAL"]')?.classList.add('active');
    });

    // Stop Motor Button
    document.getElementById('btn-motor-stop')?.addEventListener('click', () => {
      this.playMotorStopSound();
      this.logEvent(`STOP command issued. Motor winding de-energized.`, 'warn');
      this.signalBridge.sendControlCommand({ command: 'STOP_MOTOR' });
      document.querySelectorAll('.btn-scenario').forEach((b) => b.classList.remove('active'));
      document.querySelector('.btn-scenario[data-scenario="STOPPED"]')?.classList.add('active');
    });

    // E-Stop
    document.getElementById('btn-estop')?.addEventListener('click', () => {
      this.isEstop = !this.isEstop;
      if (this.isEstop) {
        this.playEstopSound();
        this.logEvent(`EMERGENCY STOP (E-STOP) ACTIVATED! Hard shutdown triggered.`, 'alert');
        this.signalBridge.sendControlCommand({ command: 'STOP_MOTOR' });
        document.querySelectorAll('.btn-scenario').forEach((b) => b.classList.remove('active'));
        document.querySelector('.btn-scenario[data-scenario="STOPPED"]')?.classList.add('active');
      } else {
        this.playMotorStartSound();
        this.logEvent(`E-STOP released. System restarting normal operation.`, 'info');
        this.signalBridge.sendControlCommand({ command: 'START_MOTOR' });
        document.querySelectorAll('.btn-scenario').forEach((b) => b.classList.remove('active'));
        document.querySelector('.btn-scenario[data-scenario="NORMAL"]')?.classList.add('active');
      }
    });
  }
}
