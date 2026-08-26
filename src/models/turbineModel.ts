import * as THREE from 'three';
import { ComponentMetadata } from '../types/digitalTwin';
import { ModelBuildResult } from './motorModel';

export function buildTurbineGeneratorModel(): ModelBuildResult {
  const registry = new Map<string, { mesh: THREE.Object3D; metadata: ComponentMetadata }>();
  const root = new THREE.Group();
  const vibratingGroup = new THREE.Group();
  root.add(vibratingGroup);

  const nacelleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.25, roughness: 0.4 });
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.35 });
  const baseFlangeMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.3 });
  const thermalMaterial = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.25, emissive: 0x0288d1, emissiveIntensity: 0.1 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.3 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });

  function reg(id: string, mesh: THREE.Object3D, meta: ComponentMetadata) {
    mesh.userData = { id, metadata: meta };
    registry.set(id, { mesh, metadata: meta });
  }

  // Nacelle Center Height = +1.4 (Lifts blades well above the ground plane -0.75)
  const nacelleCenterY = 1.4;

  // 1. Concrete Foundation Skid / Flange Base
  const baseFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.2, 32), baseFlangeMat);
  baseFlange.position.set(0, -0.65, 0);
  baseFlange.castShadow = true;
  baseFlange.receiveShadow = true;
  vibratingGroup.add(baseFlange);

  // 2. Tubular Steel Wind Turbine Tower (Tapered upward to nacelle)
  const towerHeight = 2.1;
  const towerGeo = new THREE.CylinderGeometry(0.55, 0.8, towerHeight, 32);
  const towerMesh = new THREE.Mesh(towerGeo, towerMat);
  towerMesh.position.set(0, -0.65 + towerHeight / 2, 0);
  towerMesh.castShadow = true;
  towerMesh.receiveShadow = true;
  vibratingGroup.add(towerMesh);

  // 3. Yaw Bearing Collar Ring
  const yawCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.15, 32), baseFlangeMat);
  yawCollar.position.set(0, nacelleCenterY - 0.5, 0);
  vibratingGroup.add(yawCollar);

  // 4. Aerodynamic Generator Nacelle Housing
  const nacelleGeo = new THREE.CylinderGeometry(0.75, 0.85, 2.6, 32).rotateX(Math.PI / 2);
  const nacelleMesh = new THREE.Mesh(nacelleGeo, nacelleMat);
  nacelleMesh.position.set(0, nacelleCenterY, 0);
  nacelleMesh.castShadow = true;
  vibratingGroup.add(nacelleMesh);

  // 5. High-Voltage Internal Generator Stator Core
  const genGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.5, 32).rotateX(Math.PI / 2);
  const genMesh = new THREE.Mesh(genGeo, thermalMaterial);
  genMesh.position.set(0, nacelleCenterY, -0.15);
  vibratingGroup.add(genMesh);

  reg('TURBINE_GENERATOR', genMesh, {
    id: 'TURBINE_GENERATOR',
    name: 'Direct-Drive Permanent Magnet Wind Turbine Generator (PMG)',
    partNumber: 'GEN-2MW-PMG-690V',
    manufacturer: 'RealVirtual Clean Energy',
    installationDate: '2023-11-20',
    lastMaintenance: '2026-01-15',
    nextScheduledMaintenance: '2026-11-15',
    specifications: { RatedOutput: '2.0 MW', Voltage: '690V AC 3-Phase', StatorPoles: '84 Poles', PowerFactor: '0.95', TowerHeight: '80 m (Scaled)' },
    spareParts: [{ name: 'Stator PT100 Resistance Element', sku: 'SEN-PT100-WND', stock: 8 }],
  });

  // 6. Rotor Hub & 3 Aerodynamic Pitch Blades (Perfect ground clearance)
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, nacelleCenterY, 1.4);
  vibratingGroup.add(rotorGroup);

  const hubMesh = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.0, 32).rotateX(Math.PI / 2), hubMat);
  rotorGroup.add(hubMesh);

  // 3 Aerofoil Blades (1.9 length ensures blade tip at lowest point is +0.45 above floor)
  const bladeLength = 1.9;
  const bladeShape = new THREE.BoxGeometry(0.2, bladeLength, 0.06);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeShape, bladeMat);
    blade.position.set(Math.sin(angle) * (bladeLength / 2 + 0.2), Math.cos(angle) * (bladeLength / 2 + 0.2), -0.15);
    blade.rotation.z = -angle;
    blade.castShadow = true;
    rotorGroup.add(blade);

    // Red Aerodynamic Aviation Safety Tip on each blade
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.35, 0.07), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
    tip.position.set(Math.sin(angle) * (bladeLength + 0.08), Math.cos(angle) * (bladeLength + 0.08), -0.15);
    tip.rotation.z = -angle;
    rotorGroup.add(tip);
  }

  reg('ROTOR_SHAFT', hubMesh, {
    id: 'ROTOR_SHAFT',
    name: 'Direct-Drive Main Rotor Hub & 3-Blade Aerodynamic Pitch Assembly',
    partNumber: 'HUB-PITCH-2MW',
    manufacturer: 'RealVirtual Aerodynamics',
    installationDate: '2023-11-20',
    lastMaintenance: '2026-02-01',
    nextScheduledMaintenance: '2026-08-01',
    specifications: { RotorDiameter: '90 m (Scaled)', PitchControl: 'Independent Electro-Hydraulic', MaxRotorSpeed: '22 RPM (Geared to 1800 Gen RPM)' },
    spareParts: [{ name: 'Pitch Hydraulic Seal Kit', sku: 'HYD-SEAL-90', stock: 6 }],
  });

  const thermalLight = new THREE.PointLight(0x0288d1, 0, 8);
  thermalLight.position.set(0, nacelleCenterY, 0);
  root.add(thermalLight);

  return { root, vibratingGroup, rotorGroup, thermalMaterial, castIronMaterial: nacelleMat, thermalLight, registry };
}
