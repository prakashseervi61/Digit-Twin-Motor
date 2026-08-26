export type ProductType = 'INDUCTION_MOTOR' | 'SERVO_MOTOR' | 'STEPPER_MOTOR' | 'BLDC_MOTOR' | 'TURBINE_MOTOR';

export interface TelemetryThresholds {
  warning: number;
  alert: number;
}

export interface ComponentMetadata {
  id: string;
  name: string;
  partNumber: string;
  manufacturer: string;
  installationDate: string;
  lastMaintenance: string;
  nextScheduledMaintenance: string;
  specifications: Record<string, string>;
  wiringDiagramUrl?: string;
  manualUrl?: string;
  spareParts: Array<{ name: string; sku: string; stock: number }>;
}

export interface SignalTagMapping {
  tagName: string;
  targetNodeId: string;
  property: string;
  scaleFactor?: number;
}

export interface McpQueryResult {
  componentId: string;
  temperature: number;
  rpm: number;
  vibration: number;
  status: string;
  healthIndex: number;
  maintenanceDue: string;
}

// --- Motor Telemetry Payload ---

export interface MotorTelemetry {
  product: ProductType;
  timestamp: string;
  rpm: number;
  target_rpm?: number;
  temperature: number;
  target_temperature?: number;
  vibration: number;
  target_vibration?: number;
  load: number;
  target_load?: number;
  voltage: number;
  current: number;
  health_index: number;
  predictive_fault_risk: number;
  rul_hours?: string;
  anomaly?: string;
  status: 'NORMAL' | 'WARNING' | 'CRITICAL_ALERT';
  scenario: string;
  thresholds: TelemetryThresholds;
}

export type TelemetryPayload = MotorTelemetry;

// --- Product Metadata (Exclusively Motor Types) ---

export interface ProductMeta {
  type: ProductType;
  label: string;
  description: string;
  icon: string;
}

export const PRODUCTS: ProductMeta[] = [
  {
    type: 'INDUCTION_MOTOR',
    label: '3-Phase AC Induction Motor',
    description: '11 kW 400V Squirrel-Cage Heavy Industrial Motor',
    icon: '⚡',
  },
  {
    type: 'SERVO_MOTOR',
    label: 'Brushless AC Servo Motor',
    description: 'High-Torque PMSM with 24-Bit Optical Encoder',
    icon: '🎯',
  },
  {
    type: 'BLDC_MOTOR',
    label: 'High-Speed BLDC Spindle Motor',
    description: '12,000 RPM Brushless DC Spindle with ER11 Collet',
    icon: '🌀',
  },
  {
    type: 'STEPPER_MOTOR',
    label: 'NEMA 23 Hybrid Stepper Motor',
    description: '2-Phase 1.8° High-Precision Positioning Motor',
    icon: '📐',
  },
  {
    type: 'TURBINE_MOTOR',
    label: 'Direct-Drive Wind Turbine Motor',
    description: '2.0 MW Low-Speed Permanent Magnet Generator',
    icon: '💨',
  },
];

// Metric display config per motor type
export interface MetricDisplayConfig {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  warningField?: string;
  alertField?: string;
}

export const PRODUCT_METRICS: Record<ProductType, MetricDisplayConfig[]> = {
  INDUCTION_MOTOR: [
    { key: 'rpm', label: 'MOTOR SPEED', unit: 'RPM', min: 0, max: 6000 },
    { key: 'temperature', label: 'STATOR TEMPERATURE', unit: '°C', min: 15, max: 140, warningField: 'thresholds.warning', alertField: 'thresholds.alert' },
    { key: 'vibration', label: 'BEARING VIBRATION', unit: 'mm/s RMS', min: 0, max: 20 },
    { key: 'load', label: 'ELECTRICAL LOAD', unit: '%', min: 0, max: 100 },
  ],
  SERVO_MOTOR: [
    { key: 'rpm', label: 'SERVO SPEED', unit: 'RPM', min: 0, max: 5000 },
    { key: 'temperature', label: 'WINDING TEMP', unit: '°C', min: 15, max: 130, warningField: 'thresholds.warning', alertField: 'thresholds.alert' },
    { key: 'vibration', label: 'HOUSING VIBRATION', unit: 'mm/s RMS', min: 0, max: 15 },
    { key: 'load', label: 'TORQUE LOAD', unit: '%', min: 0, max: 120 },
  ],
  BLDC_MOTOR: [
    { key: 'rpm', label: 'SPINDLE SPEED', unit: 'RPM', min: 0, max: 12000 },
    { key: 'temperature', label: 'STATOR TEMP', unit: '°C', min: 15, max: 120, warningField: 'thresholds.warning', alertField: 'thresholds.alert' },
    { key: 'vibration', label: 'SPINDLE RUNOUT VIB', unit: 'mm/s', min: 0, max: 10 },
    { key: 'load', label: 'CUTTING LOAD', unit: '%', min: 0, max: 100 },
  ],
  STEPPER_MOTOR: [
    { key: 'rpm', label: 'STEPPING VELOCITY', unit: 'RPM', min: 0, max: 3000 },
    { key: 'temperature', label: 'PHASE COIL TEMP', unit: '°C', min: 15, max: 100, warningField: 'thresholds.warning', alertField: 'thresholds.alert' },
    { key: 'vibration', label: 'STEPPING RESONANCE', unit: 'mm/s', min: 0, max: 12 },
    { key: 'load', label: 'HOLDING TORQUE LOAD', unit: '%', min: 0, max: 100 },
  ],
  TURBINE_MOTOR: [
    { key: 'rpm', label: 'GENERATOR RPM', unit: 'RPM', min: 0, max: 3000 },
    { key: 'temperature', label: 'STATOR CORE TEMP', unit: '°C', min: 15, max: 140, warningField: 'thresholds.warning', alertField: 'thresholds.alert' },
    { key: 'vibration', label: 'NACELLE VIBRATION', unit: 'mm/s RMS', min: 0, max: 20 },
    { key: 'load', label: 'GRID POWER OUTPUT', unit: '%', min: 0, max: 100 },
  ],
};
