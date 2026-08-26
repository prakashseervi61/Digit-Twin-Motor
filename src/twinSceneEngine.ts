import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ProductType, TelemetryPayload, ComponentMetadata } from './types/digitalTwin';
import { MODEL_BUILDERS, ModelBuildResult } from './models/productIndex';

export class TwinSceneEngine {
  private container: HTMLElement;
  private scene!: THREE.Scene;
  public camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private keyLight!: THREE.SpotLight;

  private currentProduct: ProductType = 'INDUCTION_MOTOR';
  private model!: ModelBuildResult;
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();
  private selectionOutline: THREE.BoxHelper | null = null;
  private onComponentSelectedCallback?: (metadata: ComponentMetadata | null) => void;

  private telemetryState: TelemetryPayload | null = null;
  private interpolatedValues: Record<string, number> = {};

  constructor(container: HTMLElement) {
    this.container = container;
    this.initScene();
    this.loadProduct('INDUCTION_MOTOR');
    this.initInteractionListeners();
    this.initResizeListener();
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdde3ea);
    this.scene.fog = new THREE.FogExp2(0xdde3ea, 0.025);

    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
    this.camera.position.set(4.5, 3.2, 5.5);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 0.35, 0);
    this.controls.minDistance = 2;
    this.controls.maxDistance = 15;
    this.controls.maxPolarAngle = Math.PI / 2 + 0.3;
    this.controls.update();

    // Grid
    const grid = new THREE.GridHelper(20, 40, 0x0288d1, 0xcbd5e1);
    grid.position.y = -0.75;
    this.scene.add(grid);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.1 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.751;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Lights
    this.scene.add(new THREE.AmbientLight(0xffffff, 2.2));
    this.keyLight = new THREE.SpotLight(0xffffff, 3.5, 25, Math.PI / 4, 0.4, 1);
    this.keyLight.position.set(6, 8, 6);
    this.keyLight.castShadow = true;
    this.scene.add(this.keyLight);
    const fillLight = new THREE.DirectionalLight(0xbae6fd, 1.8);
    fillLight.position.set(-6, 5, -6);
    this.scene.add(fillLight);
  }

  public loadProduct(productType: ProductType): void {
    // Remove old model
    if (this.model) {
      this.scene.remove(this.model.root);
    }

    this.currentProduct = productType;
    this.model = MODEL_BUILDERS[productType]();
    this.scene.add(this.model.root);
    this.model.thermalLight.position.copy(this.model.root.position).add(new THREE.Vector3(0, 0.4, 0));

    // Reset interpolated values
    this.interpolatedValues = {};

    // Reset camera
    this.camera.position.set(4.5, 3.2, 5.5);
    this.controls.target.set(0, 0.35, 0);
    this.controls.update();
  }

  public getCurrentProduct(): ProductType {
    return this.currentProduct;
  }

  public setOnComponentSelected(callback: (metadata: ComponentMetadata | null) => void): void {
    this.onComponentSelectedCallback = callback;
  }

  private initInteractionListeners(): void {
    this.container.addEventListener('click', (event: MouseEvent) => {
      const rect = this.container.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / this.container.clientWidth) * 2 - 1;
      this.mouse.y = -((event.clientY - rect.top) / this.container.clientHeight) * 2 + 1;

      this.raycaster.setFromCamera(this.mouse, this.camera);
      const intersects = this.raycaster.intersectObjects(this.model.vibratingGroup.children, true);

      if (intersects.length > 0) {
        let hitObj: THREE.Object3D | null = intersects[0].object;
        while (hitObj && !hitObj.userData?.metadata) {
          hitObj = hitObj.parent;
        }
        if (hitObj && hitObj.userData?.metadata) {
          this.highlightComponent(hitObj as THREE.Mesh);
          if (this.onComponentSelectedCallback) this.onComponentSelectedCallback(hitObj.userData.metadata);
          return;
        }
      }

      this.clearHighlight();
      if (this.onComponentSelectedCallback) this.onComponentSelectedCallback(null);
    });
  }

  private highlightComponent(mesh: THREE.Object3D): void {
    this.clearHighlight();
    this.selectionOutline = new THREE.BoxHelper(mesh, 0x0ea5e9);
    this.scene.add(this.selectionOutline);
  }

  private clearHighlight(): void {
    if (this.selectionOutline) {
      this.scene.remove(this.selectionOutline);
      this.selectionOutline.dispose();
      this.selectionOutline = null;
    }
  }

  public updateTelemetryState(telemetry: TelemetryPayload): void {
    this.telemetryState = telemetry;
  }

  public update(delta: number): void {
    if (this.telemetryState && this.model) {
      const state = this.telemetryState;
      const product = this.currentProduct;

      // Smooth interpolation helper
      const lerp = (key: string, target: number, speed = 0.1) => {
        if (!(key in this.interpolatedValues)) this.interpolatedValues[key] = target;
        this.interpolatedValues[key] += (target - this.interpolatedValues[key]) * speed;
        return this.interpolatedValues[key];
      };

      // Universal motor dynamics (Rotor rotation, thermal emissive shading, bearing vibration)
      const rpm = 'rpm' in state ? state.rpm : 0;
      const temp = 'temperature' in state ? state.temperature : 20;
      const vib = 'vibration' in state ? state.vibration : 0;

      const iRpm = lerp('rpm', rpm);
      const iTemp = lerp('temp', temp, 0.05);
      const iVib = lerp('vib', vib);

      // Rotor rotation
      const rotSpeed = (iRpm * (2 * Math.PI / 60)) * delta;
      this.model.rotorGroup.rotation.z += rotSpeed;

      // Thermal color transition
      const warningTemp = state.thresholds?.warning || 70;
      const alertTemp = state.thresholds?.alert || 80;
      const targetColor = new THREE.Color();
      const emissiveColor = new THREE.Color();
      let emissiveIntensity = 0.1;

      if (iTemp < warningTemp) {
        targetColor.set(0x475569);
        emissiveColor.set(0x0288d1);
        emissiveIntensity = 0.1;
      } else if (iTemp < alertTemp) {
        targetColor.set(0xb45309);
        emissiveColor.set(0xf97316);
        emissiveIntensity = 0.5;
      } else {
        const pulse = (Math.sin(Date.now() * 0.008) + 1) * 0.5;
        targetColor.set(0xb91c1c);
        emissiveColor.set(0xef4444);
        emissiveIntensity = 0.8 + pulse * 0.6;
      }

      this.model.thermalMaterial.color.lerp(targetColor, 0.05);
      this.model.thermalMaterial.emissive.lerp(emissiveColor, 0.05);
      this.model.thermalMaterial.emissiveIntensity = emissiveIntensity;
      this.model.thermalLight.color.lerp(emissiveColor, 0.05);
      this.model.thermalLight.intensity = emissiveIntensity * 3.5;

      // Vibration jitter
      const jitterScale = (iVib / 10.0) * 0.04;
      this.model.vibratingGroup.position.x = (Math.random() - 0.5) * jitterScale;
      this.model.vibratingGroup.position.y = (Math.random() - 0.5) * jitterScale;
    }

    if (this.selectionOutline) this.selectionOutline.update();
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  public setCameraPreset(preset: 'isometric' | 'front' | 'stator' | 'rear'): void {
    const target = new THREE.Vector3(0, 0.35, 0);
    if (preset === 'isometric') this.camera.position.set(4.5, 3.2, 5.5);
    else if (preset === 'front') this.camera.position.set(0, 0.4, 4.8);
    else if (preset === 'stator') this.camera.position.set(0, 4.5, 0.1);
    else if (preset === 'rear') this.camera.position.set(0, 0.4, -4.8);
    this.controls.target.copy(target);
    this.controls.update();
  }

  private initResizeListener(): void {
    window.addEventListener('resize', () => {
      this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    });
  }

  public getComponentRegistry(): Map<string, { mesh: THREE.Object3D; metadata: ComponentMetadata }> {
    return this.model?.registry || new Map();
  }
}
