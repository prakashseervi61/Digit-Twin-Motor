import * as THREE from 'three';
import { ComponentMetadata } from '../types/digitalTwin';
import { ModelBuildResult } from './motorModel';

export function buildRobotModel(): ModelBuildResult {
  const registry = new Map<string, { mesh: THREE.Object3D; metadata: ComponentMetadata }>();
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.4 });
  const jointMaterial = new THREE.MeshStandardMaterial({ color: 0x1e40af, metalness: 0.8, roughness: 0.3, emissive: 0x3b82f6, emissiveIntensity: 0.15 });
  const gripperMaterial = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.85, roughness: 0.3 });
  const thermalMaterial = jointMaterial;

  function reg(id: string, mesh: THREE.Object3D, meta: ComponentMetadata) {
    mesh.userData = { id, metadata: meta };
    registry.set(id, { mesh, metadata: meta });
  }

  // Base pedestal
  const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.3, 24), bodyMaterial);
  baseMesh.position.set(0, -0.85, 0);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  vibratingGroup.add(baseMesh);
  reg('ROBOT_BASE', baseMesh, {
    id: 'ROBOT_BASE', name: 'Robot Pedestal Base', partNumber: 'RBT-BASE-200',
    manufacturer: 'AutoBot Industries', installationDate: '2024-05-15', lastMaintenance: '2026-02-01',
    nextScheduledMaintenance: '2026-11-01',
    specifications: { Material: 'Cast Iron', MountingBolts: '6x M16', Payload: '20 kg', Reach: '1800 mm' },
    spareParts: [{ name: 'Base Mounting Bolt Kit', sku: 'BLT-M16-KIT', stock: 8 }],
  });

  // Joint 1 - Base rotation (rotating)
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, -0.7, 0);
  vibratingGroup.add(rotorGroup);

  const j1Mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 20), jointMaterial);
  j1Mesh.castShadow = true;
  rotorGroup.add(j1Mesh);
  reg('JOINT_1', j1Mesh, {
    id: 'JOINT_1', name: 'J1 Base Rotation Axis', partNumber: 'JNT-R1-AC20',
    manufacturer: 'AutoBot Industries', installationDate: '2024-05-15', lastMaintenance: '2026-01-10',
    nextScheduledMaintenance: '2026-07-10',
    specifications: { Range: '-170° to +170°', MaxSpeed: '250°/s', Torque: '120 Nm', Encoder: 'Absolute 23-bit' },
    spareParts: [{ name: 'J1 Brake Disc', sku: 'BRK-J1-AC20', stock: 4 }],
  });

  // Link 1 (vertical column)
  const link1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.2, 16), bodyMaterial);
  link1.position.set(0, 0.7, 0);
  link1.castShadow = true;
  rotorGroup.add(link1);

  // Joint 2 - Shoulder
  const j2Group = new THREE.Group();
  j2Group.position.set(0, 1.3, 0);
  rotorGroup.add(j2Group);

  const j2Mesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), jointMaterial);
  j2Mesh.castShadow = true;
  j2Group.add(j2Mesh);
  reg('JOINT_2', j2Mesh, {
    id: 'JOINT_2', name: 'J2 Shoulder Pitch Axis', partNumber: 'JNT-R2-AC20',
    manufacturer: 'AutoBot Industries', installationDate: '2024-05-15', lastMaintenance: '2026-01-10',
    nextScheduledMaintenance: '2026-07-10',
    specifications: { Range: '-135° to +90°', MaxSpeed: '250°/s', Torque: '120 Nm', Encoder: 'Absolute 23-bit' },
    spareParts: [{ name: 'J2 Harmonic Drive', sku: 'HD-J2-20', stock: 2 }],
  });

  // Link 2 (upper arm)
  const link2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.4, 12), bodyMaterial);
  link2.position.set(0, 0.7, 0);
  link2.castShadow = true;
  j2Group.add(link2);

  // Joint 3 - Elbow
  const j3Group = new THREE.Group();
  j3Group.position.set(0, 1.4, 0);
  j2Group.add(j3Group);

  const j3Mesh = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 16), jointMaterial);
  j3Mesh.castShadow = true;
  j3Group.add(j3Mesh);
  reg('JOINT_3', j3Mesh, {
    id: 'JOINT_3', name: 'J3 Elbow Pitch Axis', partNumber: 'JNT-R3-AC15',
    manufacturer: 'AutoBot Industries', installationDate: '2024-05-15', lastMaintenance: '2026-01-10',
    nextScheduledMaintenance: '2026-07-10',
    specifications: { Range: '-150° to +150°', MaxSpeed: '300°/s', Torque: '80 Nm', Encoder: 'Absolute 23-bit' },
    spareParts: [{ name: 'J3 Harmonic Drive', sku: 'HD-J3-15', stock: 2 }],
  });

  // Link 3 (forearm)
  const link3 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.0, 12), bodyMaterial);
  link3.position.set(0, 0.5, 0);
  link3.castShadow = true;
  j3Group.add(link3);

  // Joint 4 - Wrist roll
  const j4Group = new THREE.Group();
  j4Group.position.set(0, 1.0, 0);
  j3Group.add(j4Group);

  const j4Mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.15, 12).rotateX(Math.PI / 2), jointMaterial);
  j4Mesh.castShadow = true;
  j4Group.add(j4Mesh);
  reg('JOINT_4', j4Mesh, {
    id: 'JOINT_4', name: 'J4 Wrist Roll Axis', partNumber: 'JNT-R4-AC08',
    manufacturer: 'AutoBot Industries', installationDate: '2024-05-15', lastMaintenance: '2026-01-10',
    nextScheduledMaintenance: '2026-07-10',
    specifications: { Range: '-180° to +180°', MaxSpeed: '400°/s', Torque: '20 Nm' },
    spareParts: [{ name: 'J4 Rotary Encoder', sku: 'ENC-J4-AB23', stock: 4 }],
  });

  // Joint 5 - Wrist pitch
  const j5Group = new THREE.Group();
  j5Group.position.set(0, 0.12, 0);
  j4Group.add(j5Group);

  const j5Mesh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), jointMaterial);
  j5Mesh.castShadow = true;
  j5Group.add(j5Mesh);
  reg('JOINT_5', j5Mesh, {
    id: 'JOINT_5', name: 'J5 Wrist Pitch Axis', partNumber: 'JNT-R5-AC08',
    manufacturer: 'AutoBot Industries', installationDate: '2024-05-15', lastMaintenance: '2026-01-10',
    nextScheduledMaintenance: '2026-07-10',
    specifications: { Range: '-120° to +120°', MaxSpeed: '400°/s', Torque: '20 Nm' },
    spareParts: [{ name: 'J5 Bearing Seal Kit', sku: 'SEL-J5-AC08', stock: 6 }],
  });

  // Joint 6 - Wrist roll (tool flange)
  const j6Group = new THREE.Group();
  j6Group.position.set(0, 0.12, 0);
  j5Group.add(j6Group);

  const j6Mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 12).rotateX(Math.PI / 2), jointMaterial);
  j6Mesh.castShadow = true;
  j6Group.add(j6Mesh);
  reg('JOINT_6', j6Mesh, {
    id: 'JOINT_6', name: 'J6 Tool Flange Roll Axis', partNumber: 'JNT-R6-FL08',
    manufacturer: 'AutoBot Industries', installationDate: '2024-05-15', lastMaintenance: '2026-01-10',
    nextScheduledMaintenance: '2026-07-10',
    specifications: { Range: '-360° to +360°', MaxSpeed: '500°/s', Torque: '10 Nm', BoltPattern: 'ISO 9409-1-50' },
    spareParts: [{ name: 'Tool Flange Gasket', sku: 'GKT-J6-50', stock: 10 }],
  });

  // Gripper (end effector)
  const gripperGroup = new THREE.Group();
  gripperGroup.position.set(0, 0.08, 0);
  j6Group.add(gripperGroup);

  const gripperBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.12), gripperMaterial);
  gripperBase.castShadow = true;
  gripperGroup.add(gripperBase);

  // Left finger
  const finger1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.06), gripperMaterial);
  finger1.position.set(-0.07, 0.14, 0);
  finger1.castShadow = true;
  gripperGroup.add(finger1);

  // Right finger
  const finger2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.06), gripperMaterial);
  finger2.position.set(0.07, 0.14, 0);
  finger2.castShadow = true;
  gripperGroup.add(finger2);
  reg('GRIPPER', gripperBase, {
    id: 'GRIPPER', name: 'Pneumatic Parallel Gripper', partNumber: 'GRP-PNE-2F-80',
    manufacturer: 'SMC Pneumatics', installationDate: '2024-05-15', lastMaintenance: '2026-03-01',
    nextScheduledMaintenance: '2026-06-01',
    specifications: { Type: '2-Finger Parallel', Stroke: '40 mm', GripForce: '200 N', AirPressure: '0.5 MPa' },
    spareParts: [{ name: 'Gripper Finger Set', sku: 'FGR-SET-80', stock: 6 }],
  });

  const thermalLight = new THREE.PointLight(0x3b82f6, 0, 8);
  thermalLight.position.set(0, 0.5, 0);
  root.add(thermalLight);

  return { root, vibratingGroup, rotorGroup, thermalMaterial, castIronMaterial: bodyMaterial, thermalLight, registry };
}
