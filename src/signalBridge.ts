import { ProductType, TelemetryPayload, SignalTagMapping } from './types/digitalTwin';

export type SignalListener = (telemetry: TelemetryPayload) => void;

export class SignalBridge {
  private ws: WebSocket | null = null;
  private wsUrl: string;
  private listeners: SignalListener[] = [];
  private currentTelemetry: TelemetryPayload | null = null;
  private currentProduct: ProductType = 'INDUCTION_MOTOR';

  constructor(wsUrl: string = 'ws://localhost:8765') {
    this.wsUrl = wsUrl;
  }

  public setProduct(productType: ProductType): void {
    this.currentProduct = productType;
    this.sendControlCommand({ command: 'SET_PRODUCT', product: productType });
  }

  public connect(onStatusChange?: (status: 'CONNECTED' | 'DISCONNECTED' | 'CONNECTING') => void): void {
    if (onStatusChange) onStatusChange('CONNECTING');
    try {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => {
        if (onStatusChange) onStatusChange('CONNECTED');
        this.sendControlCommand({ command: 'SET_PRODUCT', product: this.currentProduct });
      };
      this.ws.onmessage = (event: MessageEvent) => {
        try {
          const telemetry: TelemetryPayload = JSON.parse(event.data);
          this.currentTelemetry = telemetry;
          this.listeners.forEach((l) => l(telemetry));
        } catch (e) {
          console.error('[SIGNAL BRIDGE] Parse error:', e);
        }
      };
      this.ws.onclose = () => {
        if (onStatusChange) onStatusChange('DISCONNECTED');
        setTimeout(() => this.connect(onStatusChange), 2000);
      };
      this.ws.onerror = () => {
        if (onStatusChange) onStatusChange('DISCONNECTED');
      };
    } catch (e) {
      if (onStatusChange) onStatusChange('DISCONNECTED');
    }
  }

  public addListener(listener: SignalListener): void {
    this.listeners.push(listener);
  }

  public sendControlCommand(commandObj: Record<string, any>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(commandObj));
    }
  }

  public getLatestTelemetry(): TelemetryPayload | null {
    return this.currentTelemetry;
  }
}
