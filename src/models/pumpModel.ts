import * as THREE from 'three';
import { ComponentMetadata } from '../types/digitalTwin';
import { ModelBuildResult } from './motorModel';

export function buildPumpModel(): ModelBuildResult {
  const registry = new Map<string, { mesh: THREE.Object3D; metadata: ComponentMetadata }>();
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const steelMaterial = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.9, roughness: 0.3 });
  const thermalMaterial = new THREE.MeshStandardMaterial({ color: 0x1e40af, metalness: 0.85, roughness: 0.3, emissive: 0x3b82f6, emissiveIntensity: 0.1 });
  const pipeMaterial = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.4 });

  function reg(id: string, mesh: THREE.Object3D, meta: ComponentMetadata) {
    mesh.userData = { id, metadata: meta };
    registry.set(id, { mesh, metadata: meta });
  }

  // Base frame
  const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.15, 2.0), steelMaterial);
  baseMesh.position.set(0, -0.8, 0);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  vibratingGroup.add(baseMesh);
  reg('PUMP_BASE', baseMesh, {
    id: 'PUMP_BASE', name: 'Steel Base Frame & Mounting Skid', partNumber: 'SKID-PH-200',
    manufacturer: 'FlowTech Systems', installationDate: '2024-06-10', lastMaintenance: '2026-03-01',
    nextScheduledMaintenance: '2026-12-01',
    specifications: { Material: 'S275 Structural Steel', Mounting: '4-Point Anti-Vibration', MaxLoad: '2500 kg' },
    spareParts: [{ name: 'Mounting Bolt M16x80', sku: 'BLT-M16-80', stock: 24 }],
  });

  // Volute casing (spiral shape using lathe)
  const volutePoints: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const r = 0.6 + Math.sin(t * Math.PI) * 0.35;
    volutePoints.push(new THREE.Vector2(r, t * 1.8 - 0.9));
  }
  const voluteGeo = new THREE.LatheGeometry(volutePoints, 32);
  const voluteMesh = new THREE.Mesh(voluteGeo, thermalMaterial);
  voluteMesh.position.set(0, 0.2, 0);
  voluteMesh.castShadow = true;
  vibratingGroup.add(voluteMesh);
  reg('VOLUTE_CASING', voluteMesh, {
    id: 'VOLUTE_CASING', name: 'Cast Iron Volute Casing', partNumber: 'VOL-CI-80',
    manufacturer: 'FlowTech Systems', installationDate: '2024-06-10', lastMaintenance: '2026-02-15',
    nextScheduledMaintenance: '2026-08-15',
    specifications: { Material: 'GG25 Grey Cast Iron', MaxPressure: '16 bar', PortSize: 'DN80 Flanged', Efficiency: '82%' },
    spareParts: [{ name: 'Volute Gasket Kit', sku: 'GTK-VOL-80', stock: 8 }],
  });

  // Impeller (rotating inside)
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 0.2, 0);
  vibratingGroup.add(rotorGroup);

  const impellerGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.15, 32);
  const impellerMesh = new THREE.Mesh(impellerGeo, steelMaterial);
  impellerMesh.castShadow = true;
  rotorGroup.add(impellerMesh);

  // Impeller vanes
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.04), steelMaterial);
    vane.position.set(Math.cos(angle) * 0.25, 0, Math.sin(angle) * 0.25);
    vane.rotation.y = angle + 0.3;
    vane.castShadow = true;
    rotorGroup.add(vane);
  }
  reg('IMPELLER', impellerMesh, {
    id: 'IMPELLER', name: '6-Vane Closed Impeller', partNumber: 'IMP-C6-SS316',
    manufacturer: 'FlowTech Systems', installationDate: '2024-06-10', lastMaintenance: '2026-01-20',
    nextScheduledMaintenance: '2026-07-20',
    specifications: { Material: 'AISI 316 Stainless Steel', Vanes: '6 Closed', MaxSpeed: '4000 RPM', Balance: 'ISO 1940 G6.3' },
    spareParts: [{ name: 'Impeller Wear Ring', sku: 'WR-IMP-80', stock: 4 }],
  });

  // Shaft
  const shaftGeo = new THREE.CylinderGeometry(0.12, 0.12, 3.0, 16);
  shaftGeo.rotateX(Math.PI / 2);
  const shaftMesh = new THREE.Mesh(shaftGeo, steelMaterial);
  shaftMesh.castShadow = true;
  rotorGroup.add(shaftMesh);

  // Inlet pipe (horizontal)
  const inletPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.5, 16).rotateZ(Math.PI / 2), pipeMaterial);
  inletPipe.position.set(-1.7, 0.2, 0);
  inletPipe.castShadow = true;
  vibratingGroup.add(inletPipe);

  // Inlet flange
  const inletFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 16).rotateZ(Math.PI / 2), pipeMaterial);
  inletFlange.position.set(-1.0, 0.2, 0);
  vibratingGroup.add(inletFlange);

  // Outlet pipe (vertical)
  const outletPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.2, 16), pipeMaterial);
  outletPipe.position.set(0.7, 1.0, 0);
  outletPipe.castShadow = true;
  vibratingGroup.add(outletPipe);

  // Outlet flange
  const outletFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 16), pipeMaterial);
  outletFlange.position.set(0.7, 0.45, 0);
  vibratingGroup.add(outletFlange);

  reg('INLET_SYSTEM', inletPipe, {
    id: 'INLET_SYSTEM', name: 'Suction Pipe & Flange Assembly', partNumber: 'SUC-DN80-FL',
    manufacturer: 'FlowTech Systems', installationDate: '2024-06-10', lastMaintenance: '2026-01-10',
    nextScheduledMaintenance: '2027-01-10',
    specifications: { PipeSize: 'DN80 Sch 40', FlangeRating: 'PN16 DIN 2501', Gasket: 'Spiral Wound SS/Graphite' },
    spareParts: [{ name: 'Spiral Wound Gasket DN80', sku: 'GKT-SW-DN80', stock: 10 }],
  });

  // Motor coupling guard
  const guardMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 16).rotateX(Math.PI / 2), pipeMaterial);
  guardMesh.position.set(0, 0.2, 1.5);
  guardMesh.castShadow = true;
  vibratingGroup.add(guardMesh);
  reg('COUPLING_GUARD', guardMesh, {
    id: 'COUPLING_GUARD', name: 'Flexible Coupling & Safety Guard', partNumber: 'CPL-FLX-020',
    manufacturer: 'Rexnord Industries', installationDate: '2024-06-10', lastMaintenance: '2025-12-01',
    nextScheduledMaintenance: '2026-06-01',
    specifications: { Type: 'Disc Coupling', TorqueRating: '200 Nm', GuardMaterial: 'Polycarbonate' },
    spareParts: [{ name: 'Coupling Disc Pack', sku: 'DSC-RX-200', stock: 6 }],
  });

  const thermalLight = new THREE.PointLight(0x3b82f6, 0, 8);
  thermalLight.position.set(0, 0.2, 0);
  root.add(thermalLight);

  return { root, vibratingGroup, rotorGroup, thermalMaterial, castIronMaterial: steelMaterial, thermalLight, registry };
}
