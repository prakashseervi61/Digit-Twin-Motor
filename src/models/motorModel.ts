import * as THREE from 'three';
import { ComponentMetadata } from '../types/digitalTwin';

export interface ModelBuildResult {
  root: THREE.Group;
  vibratingGroup: THREE.Group;
  rotorGroup: THREE.Group;
  thermalMaterial: THREE.MeshStandardMaterial;
  castIronMaterial: THREE.MeshStandardMaterial;
  thermalLight: THREE.PointLight;
  registry: Map<string, { mesh: THREE.Object3D; metadata: ComponentMetadata }>;
}

export function buildMotorModel(): ModelBuildResult {
  const registry = new Map<string, { mesh: THREE.Object3D; metadata: ComponentMetadata }>();
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const castIronMaterial = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.35 });
  const thermalMaterial = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.9, roughness: 0.25, emissive: 0x0ea5e9, emissiveIntensity: 0.1 });
  const rotorMaterial = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.15 });

  function reg(id: string, mesh: THREE.Object3D, meta: ComponentMetadata) {
    mesh.userData = { id, metadata: meta };
    registry.set(id, { mesh, metadata: meta });
  }

  // Base plate
  const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 2.2), castIronMaterial);
  baseMesh.position.set(0, -0.65, 0);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  vibratingGroup.add(baseMesh);
  reg('BASE_PLATE', baseMesh, {
    id: 'BASE_PLATE', name: 'Cast Iron Base Plate & Dampeners', partNumber: 'BASE-100-CI',
    manufacturer: 'RealVirtual Dynamics', installationDate: '2024-03-15', lastMaintenance: '2026-01-10',
    nextScheduledMaintenance: '2026-09-01',
    specifications: { Material: 'ASTM A48 Gray Cast Iron', Weight: '42 kg', VibrationDampening: 'ISO 10816 Class I' },
    spareParts: [{ name: 'Anti-Vibration Rubber Pad', sku: 'PAD-RUB-88', stock: 12 }],
  });

  // Stator housing
  const statorGeo = new THREE.CylinderGeometry(1.0, 1.0, 2.4, 32);
  statorGeo.rotateX(Math.PI / 2);
  const statorMesh = new THREE.Mesh(statorGeo, thermalMaterial);
  statorMesh.position.set(0, 0.35, 0);
  statorMesh.castShadow = true;
  statorMesh.receiveShadow = true;
  vibratingGroup.add(statorMesh);

  // Cooling fins
  const finGeo = new THREE.BoxGeometry(0.08, 0.22, 2.38);
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, thermalMaterial);
    fin.position.set(Math.cos(angle) * 1.05, 0.35 + Math.sin(angle) * 1.05, 0);
    fin.rotation.z = angle;
    fin.castShadow = true;
    vibratingGroup.add(fin);
  }

  reg('STATOR_CORE', statorMesh, {
    id: 'STATOR_CORE', name: '3-Phase Stator Winding & Core Assembly', partNumber: 'STAT-3P-400V',
    manufacturer: 'RealVirtual Industrial Motors', installationDate: '2024-03-15', lastMaintenance: '2026-02-01',
    nextScheduledMaintenance: '2026-11-15',
    specifications: { Voltage: '400V 3-Phase AC', InsulationClass: 'Class H (180°C)', MaxThermalLimit: '120°C', Poles: '4 Pole' },
    spareParts: [{ name: 'Stator Thermal PT100 Sensor', sku: 'SEN-PT100-MOD', stock: 4 }],
  });

  // Bearing end caps
  const capGeo = new THREE.CylinderGeometry(0.98, 0.98, 0.2, 32);
  capGeo.rotateX(Math.PI / 2);
  const frontCap = new THREE.Mesh(capGeo, castIronMaterial);
  frontCap.position.set(0, 0.35, 1.25);
  frontCap.castShadow = true;
  vibratingGroup.add(frontCap);
  reg('BEARING_DE', frontCap, {
    id: 'BEARING_DE', name: 'Drive End Ball Bearing Hub (DE)', partNumber: 'BRG-DE-6310-2Z',
    manufacturer: 'SKF Bearings', installationDate: '2024-03-15', lastMaintenance: '2026-01-20',
    nextScheduledMaintenance: '2026-07-20',
    specifications: { Type: 'Deep Groove Ball Bearing', DynamicLoadRating: '62 kN', MaxSpeed: '6000 RPM', GreaseType: 'LGMT 2' },
    spareParts: [{ name: 'SKF 6310-2Z Bearing', sku: 'SKF-6310-2Z', stock: 6 }],
  });

  // Rotor assembly
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 0.35, 0);
  vibratingGroup.add(rotorGroup);

  const shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.6, 32).rotateX(Math.PI / 2), rotorMaterial);
  shaftMesh.castShadow = true;
  rotorGroup.add(shaftMesh);

  // Drive pulley with visible keyway slot
  const pulleyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.35, 32).rotateX(Math.PI / 2), castIronMaterial);
  pulleyMesh.position.set(0, 0, 1.7);
  pulleyMesh.castShadow = true;
  rotorGroup.add(pulleyMesh);

  const keywayPin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.36), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.9 }));
  keywayPin.position.set(0, 0.38, 1.7);
  rotorGroup.add(keywayPin);

  // Cooling fan assembly with 8 visible blades on rear shaft
  const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.15, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0288d1, metalness: 0.7 }));
  fanHub.position.set(0, 0, -1.4);
  rotorGroup.add(fanHub);

  const bladeGeo = new THREE.BoxGeometry(0.05, 0.55, 0.12);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.8, roughness: 0.3 });
  for (let b = 0; b < 8; b++) {
    const angle = (b / 8) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(Math.cos(angle) * 0.45, Math.sin(angle) * 0.45, -1.4);
    blade.rotation.z = angle + 0.3;
    blade.castShadow = true;
    rotorGroup.add(blade);
  }

  reg('ROTOR_SHAFT', shaftMesh, {
    id: 'ROTOR_SHAFT', name: 'Precision Machined Steel Shaft, Pulley & Cooling Fan', partNumber: 'SHF-38MM-45C',
    manufacturer: 'RealVirtual Precision', installationDate: '2024-03-15', lastMaintenance: '2026-01-10',
    nextScheduledMaintenance: '2027-01-10',
    specifications: { Diameter: '38 mm', BalanceGrade: 'ISO 1940 G 2.5', Keyway: '10x8 mm DIN 6885', FanBlades: '8 Aerodynamic' },
    spareParts: [{ name: 'Parallel Key 10x8x36', sku: 'KEY-DIN-6885', stock: 20 }],
  });

  // Junction box
  const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.7), castIronMaterial);
  boxMesh.position.set(0, 1.55, 0.2);
  boxMesh.castShadow = true;
  vibratingGroup.add(boxMesh);
  reg('JUNCTION_BOX', boxMesh, {
    id: 'JUNCTION_BOX', name: 'IP66 Electrical Terminal Box', partNumber: 'JBOX-IP66-M25',
    manufacturer: 'Rittal Industrial', installationDate: '2024-03-15', lastMaintenance: '2025-11-01',
    nextScheduledMaintenance: '2026-11-01',
    specifications: { ProtectionClass: 'IP66 / NEMA 4X', Glands: '2x M25 Brass Cable Gland', TerminalType: 'Star-Delta 6-Pin' },
    spareParts: [{ name: 'M25 Brass Cable Gland Seal', sku: 'GLD-M25-BRS', stock: 15 }],
  });

  const thermalLight = new THREE.PointLight(0x0ea5e9, 0, 8);
  thermalLight.position.set(0, 0.4, 0);
  root.add(thermalLight);

  return { root, vibratingGroup, rotorGroup, thermalMaterial, castIronMaterial, thermalLight, registry };
}
