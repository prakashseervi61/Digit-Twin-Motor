import * as THREE from 'three';
import { ComponentMetadata } from '../types/digitalTwin';
import { ModelBuildResult } from './motorModel';

export function buildServoMotorModel(): ModelBuildResult {
  const registry = new Map<string, { mesh: THREE.Object3D; metadata: ComponentMetadata }>();
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const anodizedMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.85, roughness: 0.25 });
  const blackSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.35 });
  const thermalMaterial = new THREE.MeshStandardMaterial({ color: 0x0369a1, metalness: 0.85, roughness: 0.25, emissive: 0x0288d1, emissiveIntensity: 0.1 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.98, roughness: 0.1 });
  const encoderMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });

  function reg(id: string, mesh: THREE.Object3D, meta: ComponentMetadata) {
    mesh.userData = { id, metadata: meta };
    registry.set(id, { mesh, metadata: meta });
  }

  // Square Flange Mount Base (NEMA 34 standard industrial mount)
  const flangeGeo = new THREE.BoxGeometry(2.4, 2.4, 0.25);
  const flangeMesh = new THREE.Mesh(flangeGeo, blackSteelMat);
  flangeMesh.position.set(0, 0.2, 1.4);
  flangeMesh.castShadow = true;
  vibratingGroup.add(flangeMesh);

  // 4 Corner Mounting Holes & Guide Pilot
  const pilotGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.15, 32).rotateX(Math.PI / 2);
  const pilotMesh = new THREE.Mesh(pilotGeo, chromeMat);
  pilotMesh.position.set(0, 0.2, 1.55);
  vibratingGroup.add(pilotMesh);

  // Servo Motor Body (Square extrusion with rounded corners / cooling ridges)
  const bodyGeo = new THREE.BoxGeometry(2.1, 2.1, 2.6);
  const bodyMesh = new THREE.Mesh(bodyGeo, thermalMaterial);
  bodyMesh.position.set(0, 0.2, 0);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  vibratingGroup.add(bodyMesh);

  reg('SERVO_STATOR', bodyMesh, {
    id: 'SERVO_STATOR',
    name: 'Permanent Magnet Synchronous Servo Stator (PMSM)',
    partNumber: 'SRV-8KW-PMSM-400',
    manufacturer: 'RealVirtual Precision Motion',
    installationDate: '2024-05-10',
    lastMaintenance: '2026-02-12',
    nextScheduledMaintenance: '2027-02-12',
    specifications: { RatedTorque: '28 Nm', PeakTorque: '85 Nm', RatedSpeed: '3000 RPM', MaxSpeed: '5000 RPM', PolePairs: '5-Pole NdFeB' },
    spareParts: [{ name: 'Thermal Thermistor KTY84', sku: 'THM-KTY84', stock: 10 }],
  });

  // Dual Mil-Spec Quick-Lock Connectors (Power + Feedback)
  const conn1 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 16), blackSteelMat);
  conn1.position.set(0.6, 1.4, -0.4);
  vibratingGroup.add(conn1);

  const conn2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.45, 16), blackSteelMat);
  conn2.position.set(-0.6, 1.4, -0.4);
  vibratingGroup.add(conn2);

  // Rear High-Resolution Optical Encoder Housing (24-bit multi-turn absolute)
  const encMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.8, 32).rotateX(Math.PI / 2), encoderMat);
  encMesh.position.set(0, 0.2, -1.6);
  encMesh.castShadow = true;
  vibratingGroup.add(encMesh);

  reg('ENCODER_UNIT', encMesh, {
    id: 'ENCODER_UNIT',
    name: '24-Bit Multi-Turn Absolute Optical Encoder & Safety Brake',
    partNumber: 'ENC-24B-HIPERFACE',
    manufacturer: 'Sick / RealVirtual Motion',
    installationDate: '2024-05-10',
    lastMaintenance: '2026-01-05',
    nextScheduledMaintenance: '2027-05-01',
    specifications: { Resolution: '16,777,216 counts/rev', Interface: 'Hiperface DSL / BiSS-C', HoldingBrakeTorque: '36 Nm (24VDC)' },
    spareParts: [{ name: 'Brake Solenoid Coil 24V', sku: 'BRK-COIL-24V', stock: 4 }],
  });

  // Rotor Shaft & Precision Bellows Coupling
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 0.2, 0);
  vibratingGroup.add(rotorGroup);

  const shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.0, 32).rotateX(Math.PI / 2), chromeMat);
  shaftMesh.castShadow = true;
  rotorGroup.add(shaftMesh);

  // High-Speed Bellows Coupling with visible locking clamp
  const couplingMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.6, 24).rotateX(Math.PI / 2), anodizedMat);
  couplingMesh.position.set(0, 0, 2.0);
  couplingMesh.castShadow = true;
  rotorGroup.add(couplingMesh);

  const keyIndicator = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.58), new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9 }));
  keyIndicator.position.set(0, 0.42, 2.0);
  rotorGroup.add(keyIndicator);

  reg('ROTOR_SHAFT', shaftMesh, {
    id: 'ROTOR_SHAFT',
    name: 'Precision Hardened Shaft & Zero-Backlash Coupling',
    partNumber: 'SHF-SRV-24H',
    manufacturer: 'RealVirtual Precision',
    installationDate: '2024-05-10',
    lastMaintenance: '2026-02-12',
    nextScheduledMaintenance: '2027-02-12',
    specifications: { ShaftDiameter: '24 mm h6', Inertia: '0.0018 kg·m²', Backlash: '0 arcmin', BalanceGrade: 'ISO G 1.0' },
    spareParts: [{ name: 'Zero-Backlash Disc Pack', sku: 'DSC-BLW-24', stock: 8 }],
  });

  const thermalLight = new THREE.PointLight(0x0288d1, 0, 8);
  thermalLight.position.set(0, 0.4, 0);
  root.add(thermalLight);

  return { root, vibratingGroup, rotorGroup, thermalMaterial, castIronMaterial: blackSteelMat, thermalLight, registry };
}
