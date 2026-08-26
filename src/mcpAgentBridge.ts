import { SignalBridge } from './signalBridge';
import { TwinSceneEngine } from './twinSceneEngine';
import { McpQueryResult, ComponentMetadata } from './types/digitalTwin';

export class McpAgentBridge {
  private signalBridge: SignalBridge;
  private sceneEngine: TwinSceneEngine;

  constructor(signalBridge: SignalBridge, sceneEngine: TwinSceneEngine) {
    this.signalBridge = signalBridge;
    this.sceneEngine = sceneEngine;
    this.exposeGlobalMcpInterface();
  }

  private exposeGlobalMcpInterface(): void {
    (window as any).__digitalTwinMcpBridge = {
      getSceneState: () => this.getSceneState(),
      getComponentDetails: (id: string) => this.getComponentDetails(id),
      triggerScenario: (scenario: string) => this.triggerScenario(scenario),
      setOverride: (overrides: { rpm?: number; temp?: number; vib?: number }) => this.setOverride(overrides),
    };

    console.log('[MCP BRIDGE] Model Context Protocol (MCP) AI Bridge attached to window.__digitalTwinMcpBridge');
  }

  public getSceneState(): Record<string, any> {
    const telemetry = this.signalBridge.getLatestTelemetry();
    return {
      connected: !!telemetry,
      telemetry: telemetry || 'No telemetry packet received',
      activeScenario: telemetry?.scenario || 'NORMAL',
      componentsCount: this.sceneEngine.getComponentRegistry().size,
      timestamp: new Date().toISOString(),
    };
  }

  public getComponentDetails(componentId: string): ComponentMetadata | null {
    const entry = this.sceneEngine.getComponentRegistry().get(componentId);
    return entry ? entry.metadata : null;
  }

  public triggerScenario(scenario: string): boolean {
    const valid = ['NORMAL', 'HIGH_LOAD', 'THERMAL_RUNAWAY', 'BEARING_DEGRADATION', 'RPM_SURGE'];
    if (valid.includes(scenario)) {
      this.signalBridge.sendControlCommand({ command: 'SET_SCENARIO', scenario });
      return true;
    }
    return false;
  }

  public setOverride(overrides: { rpm?: number; temp?: number; vib?: number }): void {
    this.signalBridge.sendControlCommand({
      command: 'SET_OVERRIDE',
      rpm: overrides.rpm,
      temperature: overrides.temp,
      vibration: overrides.vib,
    });
  }
}
