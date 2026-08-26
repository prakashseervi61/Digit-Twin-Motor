import * as THREE from 'three';
import { ComponentMetadata } from '../types/digitalTwin';
import { ModelBuildResult } from './motorModel';

export function buildBldcMotorModel(): ModelBuildResult {
  const registry = new Map<string, { mesh: THREE.Object3D; metadata: ComponentMetadata }>();
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.2 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.4 });
  const thermalMaterial = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.25, emissive: 0x0288d1, emissiveIntensity: 0.1 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.15 });

  function reg(id: string, mesh: THREE.Object3D, meta: ComponentMetadata) {
    mesh.userData = { id, metadata: meta };
    registry.set(id, { mesh, metadata: meta });
  }

  // Circular Mounting Base Plate (NEMA/Spindle Mounting Standard)
  const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 0.25, 32).rotateX(Math.PI / 2), carbonMat);
  baseMesh.position.set(0, 0.2, 1.2);
  baseMesh.castShadow = true;
  vibratingGroup.add(baseMesh);

  // Stator Inner Core
  const statorMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 32).rotateX(Math.PI / 2), thermalMaterial);
  statorMesh.position.set(0, 0.2, 0);
  statorMesh.castShadow = true;
  statorMesh.receiveShadow = true;
  vibratingGroup.add(statorMesh);

  // Anodized Outer Stator Shell with Heat Dissipation Channels
  const shellMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 2.0, 32).rotateX(Math.PI / 2), goldMat);
  shellMesh.position.set(0, 0.2, 0);
  vibratingGroup.add(shellMesh);

  reg('BLDC_STATOR', statorMesh, {
    id: 'BLDC_STATOR',
    name: '3-Phase Brushless DC Motor Stator (12-Slot 14-Pole)',
    partNumber: 'BLDC-48V-1500W',
    manufacturer: 'RealVirtual ElectroDrives',
    installationDate: '2024-07-01',
    lastMaintenance: '2026-02-15',
    nextScheduledMaintenance: '2027-02-15',
    specifications: { Voltage: '48V DC Bus', RatedPower: '1.5 kW', KvRating: '320 KV', SensorType: '3x Hall Sensors (120°)' },
    spareParts: [{ name: 'Digital Hall Effect Sensor Board', sku: 'HAL-BRD-3X', stock: 15 }],
  });

  // Rotating Outrunner Bell / Drive Shaft & Propeller/Collet Adapter
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 0.2, 0);
  vibratingGroup.add(rotorGroup);

  const shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.8, 32).rotateX(Math.PI / 2), steelMat);
  shaftMesh.castShadow = true;
  rotorGroup.add(shaftMesh);

  // CNC ER11 Collet Chuck on output shaft
  const chuckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.6, 24).rotateX(Math.PI / 2), steelMat);
  chuckMesh.position.set(0, 0, 1.7);
  chuckMesh.castShadow = true;
  rotorGroup.add(chuckMesh);

  const lockNut = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 6).rotateX(Math.PI / 2), carbonMat);
  lockNut.position.set(0, 0, 1.95);
  rotorGroup.add(lockNut);

  // Rear Centrifugal Cooling Rotor Fan
  const fanGeo = new THREE.BoxGeometry(0.06, 0.6, 0.1);
  const fanMat = new THREE.MeshStandardMaterial({ color: 0xd97706 });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const blade = new THREE.Mesh(fanGeo, fanMat);
    blade.position.set(Math.cos(angle) * 0.4, Math.sin(angle) * 0.4, -1.2);
    blade.rotation.z = angle + 0.4;
    rotorGroup.add(blade);
  }

  reg('ROTOR_SHAFT', shaftMesh, {
    id: 'ROTOR_SHAFT',
    name: 'Precision High-Speed Rotor Shaft & ER11 Spindle Chuck',
    partNumber: 'SHF-ER11-12K',
    manufacturer: 'RealVirtual Precision Spindles',
    installationDate: '2024-07-01',
    lastMaintenance: '2026-02-15',
    nextScheduledMaintenance: '2027-02-15',
    specifications: { ChuckType: 'ER11 Collet (1-7mm)', MaxSpeed: '12,000 RPM', Runout: '< 0.005 mm' },
    spareParts: [{ name: 'ER11-6mm Precision Collet', sku: 'CLT-ER11-6MM', stock: 10 }],
  });

  const thermalLight = new THREE.PointLight(0x0288d1, 0, 8);
  thermalLight.position.set(0, 0.4, 0);
  root.add(thermalLight);

  return { root, vibratingGroup, rotorGroup, thermalMaterial, castIronMaterial: carbonMat, thermalLight, registry };
}
