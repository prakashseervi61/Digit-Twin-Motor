import { ProductType, TelemetryPayload, ComponentMetadata, PRODUCT_METRICS, MetricDisplayConfig } from './types/digitalTwin';
import { SignalBridge } from './signalBridge';
import { TwinSceneEngine } from './twinSceneEngine';

export class HmiDashboard {
  private signalBridge: SignalBridge;
  private sceneEngine: TwinSceneEngine;
  private audioCtx: AudioContext | null = null;
  private isEstop = false;
  private currentProduct: ProductType = 'INDUCTION_MOTOR';

  constructor(signalBridge: SignalBridge, sceneEngine: TwinSceneEngine) {
    this.signalBridge = signalBridge;
    this.sceneEngine = sceneEngine;
    this.initEventListeners();
    this.createInspectionModalMarkup();
    this.sceneEngine.setOnComponentSelected((metadata) => this.showComponentInspectionModal(metadata));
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

    // Status-based coloring for first metric (primary)
    if ('status' in telemetry) {
      const status = (telemetry as any).status;
      const valEl0 = document.getElementById(valIds[0]);
      if (status === 'CRITICAL_ALERT' && valEl0) valEl0.className = 'kpi-value text-alert';
      else if (status === 'WARNING' && valEl0) valEl0.className = 'kpi-value text-warning';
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

      // Sync active button in scenario grid
      document.querySelectorAll('.btn-scenario').forEach((btn) => {
        if (btn.getAttribute('data-scenario') === sc) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });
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

  private playAlarmBeep(): void {
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, this.audioCtx.currentTime);
      gain.gain.setValueAtTime(0.04, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.15);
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
        this.signalBridge.sendControlCommand({ command: 'SET_SCENARIO', scenario: (e.target as HTMLElement).getAttribute('data-scenario') });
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
      this.signalBridge.sendControlCommand({ command: 'START_MOTOR' });
      document.querySelectorAll('.btn-scenario').forEach((b) => b.classList.remove('active'));
      document.querySelector('.btn-scenario[data-scenario="NORMAL"]')?.classList.add('active');
    });

    // Stop Motor Button
    document.getElementById('btn-motor-stop')?.addEventListener('click', () => {
      this.signalBridge.sendControlCommand({ command: 'STOP_MOTOR' });
      document.querySelectorAll('.btn-scenario').forEach((b) => b.classList.remove('active'));
      document.querySelector('.btn-scenario[data-scenario="STOPPED"]')?.classList.add('active');
    });

    // E-Stop
    document.getElementById('btn-estop')?.addEventListener('click', () => {
      this.isEstop = !this.isEstop;
      if (this.isEstop) {
        this.signalBridge.sendControlCommand({ command: 'STOP_MOTOR' });
        document.querySelectorAll('.btn-scenario').forEach((b) => b.classList.remove('active'));
        document.querySelector('.btn-scenario[data-scenario="STOPPED"]')?.classList.add('active');
      } else {
        this.signalBridge.sendControlCommand({ command: 'START_MOTOR' });
        document.querySelectorAll('.btn-scenario').forEach((b) => b.classList.remove('active'));
        document.querySelector('.btn-scenario[data-scenario="NORMAL"]')?.classList.add('active');
      }
    });
  }
}
