import * as THREE from 'three';
import { ComponentMetadata } from '../types/digitalTwin';
import { ModelBuildResult } from './motorModel';

export function buildConveyorModel(): ModelBuildResult {
  const registry = new Map<string, { mesh: THREE.Object3D; metadata: ComponentMetadata }>();
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.8, roughness: 0.4 });
  const rollerMaterial = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.85, roughness: 0.25 });
  const beltMaterial = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.3, roughness: 0.8 });
  const motorMaterial = new THREE.MeshStandardMaterial({ color: 0x1e40af, metalness: 0.8, roughness: 0.3, emissive: 0x3b82f6, emissiveIntensity: 0.1 });

  function reg(id: string, mesh: THREE.Object3D, meta: ComponentMetadata) {
    mesh.userData = { id, metadata: meta };
    registry.set(id, { mesh, metadata: meta });
  }

  // Main conveyor frame (long I-beam style)
  const frameLen = 6.0;
  const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(frameLen, 0.12, 0.8), frameMaterial);
  frameMesh.position.set(0, -0.4, 0);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  vibratingGroup.add(frameMesh);

  // Side rails
  const railGeo = new THREE.BoxGeometry(frameLen, 0.25, 0.06);
  const leftRail = new THREE.Mesh(railGeo, frameMaterial);
  leftRail.position.set(0, -0.2, 0.42);
  leftRail.castShadow = true;
  vibratingGroup.add(leftRail);
  const rightRail = new THREE.Mesh(railGeo, frameMaterial);
  rightRail.position.set(0, -0.2, -0.42);
  rightRail.castShadow = true;
  vibratingGroup.add(rightRail);

  // Support legs
  for (let i = 0; i < 4; i++) {
    const x = -2.5 + i * 1.7;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.0, 8), frameMaterial);
    leg.position.set(x, -0.95, 0.35);
    leg.castShadow = true;
    vibratingGroup.add(leg);
    const leg2 = leg.clone();
    leg2.position.z = -0.35;
    vibratingGroup.add(leg2);
  }

  reg('CONV_FRAME', frameMesh, {
    id: 'CONV_FRAME', name: 'Motorized Roller Conveyor Frame', partNumber: 'CONV-MRF-6000',
    manufacturer: 'DynaFlow Systems', installationDate: '2024-04-05', lastMaintenance: '2026-03-10',
    nextScheduledMaintenance: '2026-09-10',
    specifications: { Length: '6.0 m', Width: '800 mm', Frame: 'C45 Steel', MaxLoad: '500 kg/m' },
    spareParts: [{ name: 'Side Rail Bracket', sku: 'SRL-BRK-800', stock: 16 }],
  });

  // Belt surface
  const beltMesh = new THREE.Mesh(new THREE.BoxGeometry(frameLen - 0.2, 0.03, 0.7), beltMaterial);
  beltMesh.position.set(0, -0.32, 0);
  beltMesh.receiveShadow = true;
  vibratingGroup.add(beltMesh);

  // Belt segments (visual detail)
  for (let i = 0; i < 30; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.035, 0.68), beltMaterial);
    seg.position.set(-2.9 + i * 0.2, -0.32, 0);
    vibratingGroup.add(seg);
  }

  reg('BELT_SURFACE', beltMesh, {
    id: 'BELT_SURFACE', name: 'Heavy-Duty Conveyor Belt', partNumber: 'BLT-PVC-800-HD',
    manufacturer: 'Continental Belting', installationDate: '2024-04-05', lastMaintenance: '2026-02-01',
    nextScheduledMaintenance: '2026-08-01',
    specifications: { Material: 'PVC 3-Ply', Width: '800 mm', Speed: '0.5-3.0 m/s', TensileStrength: '800 N/mm' },
    spareParts: [{ name: 'Belt Splice Kit', sku: 'BLT-SPL-800', stock: 6 }],
  });

  // Rollers (rotating group)
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, -0.35, 0);
  vibratingGroup.add(rotorGroup);

  const rollerSpacing = 0.5;
  const numRollers = Math.floor(frameLen / rollerSpacing);
  for (let i = 0; i < numRollers; i++) {
    const x = -frameLen / 2 + 0.3 + i * rollerSpacing;
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 12).rotateX(Math.PI / 2), rollerMaterial);
    roller.position.set(x, 0, 0);
    roller.castShadow = true;
    rotorGroup.add(roller);
  }
  reg('ROLLER_BED', rotorGroup.children[0] as THREE.Mesh, {
    id: 'ROLLER_BED', name: 'Precision Roller Bed Assembly', partNumber: 'ROL-PRC-40',
    manufacturer: 'DynaFlow Systems', installationDate: '2024-04-05', lastMaintenance: '2026-01-20',
    nextScheduledMaintenance: '2026-07-20',
    specifications: { Diameter: '50 mm', Bearing: '6205-2RS', RollerSpacing: '500 mm', Count: '12' },
    spareParts: [{ name: 'Roller Bearing 6205-2RS', sku: 'BRG-6205-2RS', stock: 24 }],
  });

  // Drive motor (at one end)
  const driveMotorMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 16).rotateZ(Math.PI / 2), motorMaterial);
  driveMotorMesh.position.set(-frameLen / 2 - 0.3, -0.15, 0);
  driveMotorMesh.castShadow = true;
  vibratingGroup.add(driveMotorMesh);
  reg('DRIVE_MOTOR', driveMotorMesh, {
    id: 'DRIVE_MOTOR', name: 'Belt Drive Motor & Gearbox', partNumber: 'MOT-GBO-1.5KW',
    manufacturer: 'SEW-Eurodrive', installationDate: '2024-04-05', lastMaintenance: '2026-03-01',
    nextScheduledMaintenance: '2026-09-01',
    specifications: { Power: '1.5 kW', GearRatio: '15:1', Speed: '1440 RPM', IP: 'IP55' },
    spareParts: [{ name: 'Gearbox Oil SEW GA08', sku: 'OIL-SEW-GA08', stock: 6 }],
  });

  // Photoeye sensors
  const sensorMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.3 });
  const sensor1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.08), sensorMat);
  sensor1.position.set(-1.5, -0.15, 0.5);
  vibratingGroup.add(sensor1);
  const sensor2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.08), sensorMat);
  sensor2.position.set(1.5, -0.15, 0.5);
  vibratingGroup.add(sensor2);
  reg('PHOTOEYE_1', sensor1, {
    id: 'PHOTOEYE_1', name: 'Photoelectric Proximity Sensor', partNumber: 'PEY-OPR-10M',
    manufacturer: 'Sick AG', installationDate: '2024-04-05', lastMaintenance: '2026-02-15',
    nextScheduledMaintenance: '2027-02-15',
    specifications: { Type: 'Retro-reflective', Range: '10 m', Output: 'PNP N.O.', ResponseTime: '0.5 ms' },
    spareParts: [{ name: 'Reflector Strip 50mm', sku: 'REF-SCK-50', stock: 10 }],
  });

  const thermalLight = new THREE.PointLight(0x3b82f6, 0, 8);
  thermalLight.position.set(0, 0, 0);
  root.add(thermalLight);

  return { root, vibratingGroup, rotorGroup, thermalMaterial: motorMaterial, castIronMaterial: frameMaterial, thermalLight, registry };
}
