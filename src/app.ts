import { ProductType, PRODUCTS } from './types/digitalTwin';
import { SignalBridge } from './signalBridge';
import { TwinSceneEngine } from './twinSceneEngine';
import { HmiDashboard } from './hmiDashboard';
import { TelemetryChart } from './telemetryChart';
import { McpAgentBridge } from './mcpAgentBridge';

class DigitalTwinApp {
  private signalBridge: SignalBridge;
  private sceneEngine: TwinSceneEngine;
  private hmiDashboard: HmiDashboard;
  private telemetryChart: TelemetryChart;
  private mcpBridge: McpAgentBridge;
  private lastFrameTime = performance.now();
  private currentProduct: ProductType = 'INDUCTION_MOTOR';

  constructor() {
    const container = document.getElementById('webgl-container');
    if (!container) throw new Error('webgl-container not found');

    this.signalBridge = new SignalBridge('ws://localhost:8765');
    this.sceneEngine = new TwinSceneEngine(container);
    this.telemetryChart = new TelemetryChart('telemetry-chart');
    this.hmiDashboard = new HmiDashboard(this.signalBridge, this.sceneEngine);
    this.mcpBridge = new McpAgentBridge(this.signalBridge, this.sceneEngine);

    this.signalBridge.addListener((telemetry) => {
      this.sceneEngine.updateTelemetryState(telemetry);
      this.hmiDashboard.updateTelemetry(telemetry);
      this.telemetryChart.update(telemetry);
    });

    this.initProductSelector();

    const statusDot = document.getElementById('ws-dot');
    const statusText = document.getElementById('ws-status-text');
    this.signalBridge.connect((status) => {
      if (statusText) statusText.innerText = status;
      if (statusDot) statusDot.className = `status-dot ${status === 'CONNECTED' ? 'connected' : 'disconnected'}`;
      if (status === 'CONNECTED') {
        this.hmiDashboard.logEvent(`WebSocket telemetry link established on port 8765 (20 Hz).`, 'info');
      } else if (status === 'DISCONNECTED') {
        this.hmiDashboard.logEvent(`WebSocket telemetry connection lost. Retrying...`, 'warn');
      }
    });

    this.dismissLoadingOverlay();
    this.startRenderLoop();
  }

  private initProductSelector(): void {
    const select = document.getElementById('product-select') as HTMLSelectElement | null;
    if (!select) return;

    select.innerHTML = PRODUCTS.map(p =>
      `<option value="${p.type}">${p.icon} ${p.label}</option>`
    ).join('');

    select.addEventListener('change', () => {
      const product = select.value as ProductType;
      this.switchProduct(product);
    });
  }

  public switchProduct(product: ProductType): void {
    this.currentProduct = product;
    this.sceneEngine.loadProduct(product);
    this.hmiDashboard.setProduct(product);
    this.telemetryChart.setProduct(product);
    this.signalBridge.setProduct(product);

    const match = PRODUCTS.find(p => p.type === product);
    if (match) {
      this.hmiDashboard.logEvent(`Active Digital Twin switched to: ${match.label}`, 'info');
    }
  }

  private dismissLoadingOverlay(): void {
    const overlay = document.getElementById('loading-overlay');
    if (!overlay) return;
    setTimeout(() => {
      overlay.classList.add('fade-out');
      setTimeout(() => overlay.classList.add('hidden'), 600);
    }, 800);
  }

  private startRenderLoop(): void {
    const animate = (currentTime: number) => {
      const delta = (currentTime - this.lastFrameTime) / 1000;
      this.lastFrameTime = currentTime;
      this.sceneEngine.update(Math.min(delta, 0.1));
      requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new DigitalTwinApp();
});
