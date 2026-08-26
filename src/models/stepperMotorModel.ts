import * as THREE from 'three';
import { ComponentMetadata } from '../types/digitalTwin';
import { ModelBuildResult } from './motorModel';

export function buildStepperMotorModel(): ModelBuildResult {
  const registry = new Map<string, { mesh: THREE.Object3D; metadata: ComponentMetadata }>();
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.35 });
  const thermalMaterial = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.3, emissive: 0x0288d1, emissiveIntensity: 0.1 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.15 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.3 });

  function reg(id: string, mesh: THREE.Object3D, meta: ComponentMetadata) {
    mesh.userData = { id, metadata: meta };
    registry.set(id, { mesh, metadata: meta });
  }

  // NEMA 23 Square Faceplate Flange
  const flangeMesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 0.2), blackMat);
  flangeMesh.position.set(0, 0.2, 1.2);
  flangeMesh.castShadow = true;
  vibratingGroup.add(flangeMesh);

  // Pilot Boss Register
  const pilotMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 32).rotateX(Math.PI / 2), chromeMat);
  pilotMesh.position.set(0, 0.2, 1.32);
  vibratingGroup.add(pilotMesh);

  // Laminated Stator Body with toothed stack appearance
  const statorMesh = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.0, 2.2), thermalMaterial);
  statorMesh.position.set(0, 0.2, 0);
  statorMesh.castShadow = true;
  statorMesh.receiveShadow = true;
  vibratingGroup.add(statorMesh);

  // 8 Stator Magnetic Pole Segments
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 2.18), copperMat);
    tooth.position.set(Math.cos(angle) * 1.02, 0.2 + Math.sin(angle) * 1.02, 0);
    tooth.rotation.z = angle;
    vibratingGroup.add(tooth);
  }

  reg('STEPPER_STATOR', statorMesh, {
    id: 'STEPPER_STATOR',
    name: '2-Phase Hybrid Stepper Motor Stator Stack (1.8° Step)',
    partNumber: 'STP-NEMA23-280',
    manufacturer: 'RealVirtual Precision Drives',
    installationDate: '2024-04-15',
    lastMaintenance: '2026-02-10',
    nextScheduledMaintenance: '2027-02-10',
    specifications: { StepAngle: '1.8° (200 Steps/Rev)', HoldingTorque: '3.0 Nm', PhaseCurrent: '4.2 A', Resistance: '0.9 Ohm' },
    spareParts: [{ name: 'Bipolar Stepper Driver Module', sku: 'DRV-STP-542', stock: 12 }],
  });

  // Rear Terminal Lead Connector Box
  const connMesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.4), blackMat);
  connMesh.position.set(0, 1.25, -0.6);
  vibratingGroup.add(connMesh);

  // Rotor with visible timing pulley (GT2 profile)
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 0.2, 0);
  vibratingGroup.add(rotorGroup);

  const shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.4, 32).rotateX(Math.PI / 2), chromeMat);
  shaftMesh.castShadow = true;
  rotorGroup.add(shaftMesh);

  // GT2 Timing Pulley with Teeth
  const pulleyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 28).rotateX(Math.PI / 2), blackMat);
  pulleyMesh.position.set(0, 0, 1.5);
  pulleyMesh.castShadow = true;
  rotorGroup.add(pulleyMesh);

  const keyPin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), new THREE.MeshStandardMaterial({ color: 0xeab308 }));
  keyPin.position.set(0, 0.45, 1.5);
  rotorGroup.add(keyPin);

  reg('ROTOR_SHAFT', shaftMesh, {
    id: 'ROTOR_SHAFT',
    name: 'Precision D-Cut Ground Shaft & GT2 Timing Pulley',
    partNumber: 'SHF-8MM-DCUT',
    manufacturer: 'RealVirtual Precision',
    installationDate: '2024-04-15',
    lastMaintenance: '2026-02-10',
    nextScheduledMaintenance: '2027-02-10',
    specifications: { ShaftDiameter: '8.0 mm D-Cut', RadialPlay: '0.02 mm Max', AxialPlay: '0.08 mm Max' },
    spareParts: [{ name: 'GT2-20T 8mm Bore Pulley', sku: 'PLY-GT2-20T-8', stock: 18 }],
  });

  const thermalLight = new THREE.PointLight(0x0288d1, 0, 8);
  thermalLight.position.set(0, 0.4, 0);
  root.add(thermalLight);

  return { root, vibratingGroup, rotorGroup, thermalMaterial, castIronMaterial: blackMat, thermalLight, registry };
}
