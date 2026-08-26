import * as THREE from 'three';
import { ComponentMetadata } from '../types/digitalTwin';
import { ModelBuildResult } from './motorModel';

export function buildHvacModel(): ModelBuildResult {
  const registry = new Map<string, { mesh: THREE.Object3D; metadata: ComponentMetadata }>();
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const sheetMaterial = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.6, roughness: 0.5 });
  const thermalMaterial = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.7, roughness: 0.4, emissive: 0x0ea5e9, emissiveIntensity: 0.1 });
  const coilMaterial = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.9, roughness: 0.2 });
  const fanMaterial = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.7, roughness: 0.4 });

  function reg(id: string, mesh: THREE.Object3D, meta: ComponentMetadata) {
    mesh.userData = { id, metadata: meta };
    registry.set(id, { mesh, metadata: meta });
  }

  // Main cabinet
  const cabinetMesh = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.8, 2.2), sheetMaterial);
  cabinetMesh.position.set(0, 0.1, 0);
  cabinetMesh.castShadow = true;
  cabinetMesh.receiveShadow = true;
  vibratingGroup.add(cabinetMesh);
  reg('HVAC_CABINET', cabinetMesh, {
    id: 'HVAC_CABINET', name: 'Rooftop HVAC Unit Cabinet', partNumber: 'AHU-RTU-50',
    manufacturer: 'CoolAir Systems', installationDate: '2024-01-20', lastMaintenance: '2026-02-10',
    nextScheduledMaintenance: '2026-08-10',
    specifications: { Capacity: '50 kW Cooling / 45 kW Heating', Airflow: '8500 m³/h', Refrigerant: 'R-410A', Power: '15 kW' },
    spareParts: [{ name: 'Cabinet Panel Seal Kit', sku: 'PNL-SEL-50', stock: 8 }],
  });

  // Condenser coil bank (front face - tube rows)
  const coilGroup = new THREE.Group();
  coilGroup.position.set(0, 0.1, 1.15);
  vibratingGroup.add(coilGroup);

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 12; col++) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.8, 8).rotateZ(Math.PI / 2), coilMaterial);
      tube.position.set(-1.3 + col * 0.24, -0.7 + row * 0.2, 0);
      coilGroup.add(tube);
    }
  }
  reg('CONDENSER_COIL', coilGroup.children[0] as THREE.Mesh, {
    id: 'CONDENSER_COIL', name: 'Copper Condenser Coil Bank', partNumber: 'COIL-COND-CU-50',
    manufacturer: 'CoolAir Systems', installationDate: '2024-01-20', lastMaintenance: '2026-01-15',
    nextScheduledMaintenance: '2026-07-15',
    specifications: { Rows: '8', FPI: '18', TubeMaterial: 'Copper', FinMaterial: 'Aluminum', MaxPressure: '35 bar' },
    spareParts: [{ name: 'Condenser Fin Comb', sku: 'FIN-CMB-18', stock: 5 }],
  });

  // Compressor (black cylinder)
  const compressorMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 24), thermalMaterial);
  compressorMesh.position.set(-0.6, -0.25, -0.3);
  compressorMesh.castShadow = true;
  vibratingGroup.add(compressorMesh);
  reg('COMPRESSOR', compressorMesh, {
    id: 'COMPRESSOR', name: 'Scroll Compressor Assembly', partNumber: 'CMP-SCR-15HP',
    manufacturer: 'Copeland HVAC', installationDate: '2024-01-20', lastMaintenance: '2026-03-01',
    nextScheduledMaintenance: '2026-09-01',
    specifications: { Type: 'Scroll', Refrigerant: 'R-410A', Capacity: '15 HP', OilType: 'POE 32' },
    spareParts: [{ name: 'Scroll compressor replacement', sku: 'CMP-SCR-RPL', stock: 2 }],
  });

  // Fan rotor group (on top)
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 1.15, 0);
  vibratingGroup.add(rotorGroup);

  // Fan motor housing
  const fanMotorMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.4, 16), fanMaterial);
  fanMotorMesh.castShadow = true;
  rotorGroup.add(fanMotorMesh);

  // Fan blades
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.18), fanMaterial);
    blade.position.set(Math.cos(angle) * 0.5, 0.25, Math.sin(angle) * 0.5);
    blade.rotation.y = angle;
    blade.rotation.x = 0.3;
    blade.castShadow = true;
    rotorGroup.add(blade);
  }

  // Fan shroud ring
  const shroudGeo = new THREE.TorusGeometry(1.0, 0.04, 8, 32);
  shroudGeo.rotateX(Math.PI / 2);
  const shroudMesh = new THREE.Mesh(shroudGeo, sheetMaterial);
  shroudMesh.position.y = 0.25;
  rotorGroup.add(shroudMesh);
  reg('FAN_ASSEMBLY', fanMotorMesh, {
    id: 'FAN_ASSEMBLY', name: 'Condenser Fan Motor & Blade Assembly', partNumber: 'FAN-COND-48',
    manufacturer: 'EBM-Papst', installationDate: '2024-01-20', lastMaintenance: '2026-02-20',
    nextScheduledMaintenance: '2026-08-20',
    specifications: { MotorPower: '1.5 kW', BladeDiameter: '600 mm', Speed: '950 RPM', IP: 'IP55' },
    spareParts: [{ name: 'Fan Blade 600mm', sku: 'BLD-FN-600', stock: 3 }],
  });

  // Evaporator section (inside, visible as a block)
  const evapMesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.4), coilMaterial);
  evapMesh.position.set(0.6, 0.0, -0.6);
  evapMesh.castShadow = true;
  vibratingGroup.add(evapMesh);
  reg('EVAPORATOR', evapMesh, {
    id: 'EVAPORATOR', name: 'Copper Evaporator Coil Section', partNumber: 'COIL-EVAP-CU-50',
    manufacturer: 'CoolAir Systems', installationDate: '2024-01-20', lastMaintenance: '2026-01-10',
    nextScheduledMaintenance: '2026-07-10',
    specifications: { Rows: '4', FPI: '14', Material: 'Copper/Aluminum', SurfaceArea: '42 m²' },
    spareParts: [{ name: 'Evaporator Drain Pan', sku: 'DPT-EVAP-50', stock: 4 }],
  });

  const thermalLight = new THREE.PointLight(0x0ea5e9, 0, 8);
  thermalLight.position.set(0, 0.5, 0);
  root.add(thermalLight);

  return { root, vibratingGroup, rotorGroup, thermalMaterial, castIronMaterial: sheetMaterial, thermalLight, registry };
}
