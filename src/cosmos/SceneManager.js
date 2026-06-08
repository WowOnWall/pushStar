import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import gsap from 'gsap';
import { createStarField, updateStarField } from './StarField.js';
import { createInfiniteNebulaTiles, updateInfiniteNebula, wrapToCamera } from './InfiniteSpace.js';
import { createFogParticles, updateFogParticles } from './FogParticles.js';
import { MistOrb } from './MistOrb.js';
import { createBeidouConstellation, updateBeidouConstellation } from './BeidouConstellation.js';
import { createConstellationLinks, updateConstellationLinks } from './ConstellationLinks.js';
import { sections } from '../data/sections.js';

export class SceneManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.clock = new THREE.Clock();
    this.clusters = [];
    this.hoveredCluster = null;
    this.selectedCluster = null;
    this.isTransitioning = false;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastPointer = { x: 0, y: 0 };
    this.mouse = new THREE.Vector2(-999, -999);
    this.raycaster = new THREE.Raycaster();
    this.savedExplore = null;
    this.lookAtPoint = new THREE.Vector3(0, 0, -1);

    this._initRenderer();
    this._initScene();
    this._initCamera();
    this._initLights();
    this._initCosmos();
    this._initPostProcessing();
    this._initEvents();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x020408, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x020408, 0.0025);

    this.infiniteBg = new THREE.Group();
    this.scene.add(this.infiniteBg);

    this.worldContent = new THREE.Group();
    this.scene.add(this.worldContent);
  }

  _initCamera() {
    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.5,
      4000
    );
    this.camera.position.set(0, 0, 200);
    this.lookAtPoint.set(0, 0, -300);
    this.camera.lookAt(this.lookAtPoint);
  }

  _initLights() {
    this.scene.add(new THREE.AmbientLight(0x1a2840, 0.5));
    const light = new THREE.PointLight(0x6a9fd4, 0.4, 500);
    light.position.set(0, 0, 0);
    this.camera.add(light);
    this.scene.add(this.camera);
  }

  _initCosmos() {
    this.starField = createStarField();
    this.infiniteBg.add(this.starField);

    this.nebula = createInfiniteNebulaTiles();
    this.infiniteBg.add(this.nebula);

    this.fogParticles = createFogParticles(900);
    this.infiniteBg.add(this.fogParticles);

    this.beidou = createBeidouConstellation();
    this.infiniteBg.add(this.beidou);

    this.constellationLinks = createConstellationLinks(sections);
    this.worldContent.add(this.constellationLinks);

    sections.forEach((section) => {
      const cluster = new MistOrb(section);
      this.clusters.push(cluster);
      this.worldContent.add(cluster.group);
    });
  }

  _initPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.5,
      0.5,
      0.75
    );
    this.composer.addPass(this.bloomPass);
  }

  _initEvents() {
    window.addEventListener('resize', () => this._onResize());
    this.canvas.addEventListener('mousedown', (e) => this._onMouseDown(e));
    window.addEventListener('mouseup', () => {
      this.isDragging = false;
      if (!this.selectedCluster) document.body.style.cursor = 'grab';
    });
    this.canvas.addEventListener('mousemove', (e) => this._onMouseMove(e));
    this.canvas.addEventListener('click', (e) => this._onClick(e));
    this.canvas.addEventListener('wheel', (e) => this._onWheel(e), { passive: false });
    this.canvas.addEventListener('touchstart', (e) => this._onTouchStart(e), { passive: false });
    this.canvas.addEventListener('touchmove', (e) => this._onTouchMove(e), { passive: false });
    this.canvas.addEventListener('touchend', (e) => this._onTouchEnd(e));
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  _getLookAtTarget() {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    return this.camera.position.clone().add(dir.multiplyScalar(100));
  }

  _fly(dx, dy, forward = 0) {
    if (this.selectedCluster || this.isTransitioning) return;

    const right = new THREE.Vector3();
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    right.crossVectors(dir, this.camera.up).normalize();

    this.camera.position.addScaledVector(right, -dx);
    this.camera.position.y += dy;

    if (forward !== 0) {
      this.camera.position.addScaledVector(dir, forward);
    }

    this.lookAtPoint.copy(this._getLookAtTarget());
    this.camera.lookAt(this.lookAtPoint);
  }

  _onMouseDown(e) {
    if (e.button !== 0 || this.selectedCluster || this.isTransitioning) return;
    this.isDragging = true;
    this.dragMoved = false;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    document.body.style.cursor = 'grabbing';
  }

  _onMouseMove(e) {
    this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    if (this.isDragging && !this.selectedCluster && !this.isTransitioning) {
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.dragMoved = true;
      this._fly(dx * 0.35, -dy * 0.35);
      this.lastPointer = { x: e.clientX, y: e.clientY };
      return;
    }

    if (!this.selectedCluster && !this.isTransitioning) {
      this._updateHover();
    }
  }

  _onWheel(e) {
    if (this.selectedCluster || this.isTransitioning) return;
    e.preventDefault();
    this._fly(0, 0, -e.deltaY * 0.35);
  }

  _onTouchStart(e) {
    if (this.selectedCluster || this.isTransitioning) return;
    const t = e.touches[0];
    this.isDragging = true;
    this.lastPointer = { x: t.clientX, y: t.clientY };
  }

  _onTouchMove(e) {
    if (!this.isDragging || this.selectedCluster) return;
    e.preventDefault();
    const t = e.touches[0];
    const dx = t.clientX - this.lastPointer.x;
    const dy = t.clientY - this.lastPointer.y;
    this._fly(dx * 0.4, -dy * 0.4);
    this.lastPointer = { x: t.clientX, y: t.clientY };

    this.mouse.x = (t.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(t.clientY / window.innerHeight) * 2 + 1;
    this._updateHover();
  }

  _onTouchEnd(e) {
    this.isDragging = false;
    if (this.selectedCluster || this.isTransitioning) return;
    const t = e.changedTouches[0];
    this.mouse.x = (t.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(t.clientY / window.innerHeight) * 2 + 1;
    this._updateHover();
    if (this.hoveredCluster) this.travelToCluster(this.hoveredCluster);
  }

  _updateHover() {
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.clusters.map((c) => c.hitSphere));
    const prev = this.hoveredCluster;
    this.hoveredCluster = hits.length > 0 ? hits[0].object.userData.cluster : null;

    if (prev && prev !== this.hoveredCluster) prev.setHovered(false);
    if (this.hoveredCluster) this.hoveredCluster.setHovered(true);
    this.onHoverChange?.(this.hoveredCluster);
  }

  _onClick(e) {
    if (this.isTransitioning || this.dragMoved) return;
    if (this.selectedCluster) return;

    this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.clusters.map((c) => c.hitSphere));

    if (hits.length > 0) {
      this.travelToCluster(hits[0].object.userData.cluster);
    }
  }

  travelToCluster(cluster) {
    if (this.isTransitioning || this.selectedCluster) return;

    this.savedExplore = {
      position: this.camera.position.clone(),
      lookAt: this.lookAtPoint.clone(),
    };

    this.isTransitioning = true;
    this.selectedCluster = cluster;
    cluster.setSelected(true);
    cluster.disperse();
    this.onImmerseStart?.();

    if (this.hoveredCluster) {
      this.hoveredCluster.setHovered(false);
      this.hoveredCluster = null;
    }

    const target = cluster.worldPosition.clone();
    const dir = this.camera.position.clone().sub(target).normalize();
    const camPos = target.clone().add(dir.multiplyScalar(18 * cluster.baseScale));

    const tl = gsap.timeline({
      onComplete: () => {
        this.isTransitioning = false;
        this.onClusterOpen?.(cluster);
      },
    });

    tl.to(this.camera.position, {
      x: camPos.x, y: camPos.y, z: camPos.z,
      duration: 2.5, ease: 'power2.inOut',
    }, 0);

    tl.to(this.lookAtPoint, {
      x: target.x, y: target.y, z: target.z,
      duration: 2.5, ease: 'power2.inOut',
      onUpdate: () => this.camera.lookAt(this.lookAtPoint),
    }, 0);

    tl.to(this.bloomPass, { strength: 0.75, duration: 2, ease: 'power1.inOut' }, 0.4);
  }

  returnHome() {
    if (!this.selectedCluster) return;

    gsap.killTweensOf(this.camera.position);
    gsap.killTweensOf(this.lookAtPoint);
    gsap.killTweensOf(this.bloomPass);

    const prev = this.selectedCluster;
    const dest = this.savedExplore ?? {
      position: new THREE.Vector3(0, 0, 200),
      lookAt: new THREE.Vector3(0, 0, -300),
    };

    this.isTransitioning = true;
    this.onClusterClose?.();

    const tl = gsap.timeline({
      onComplete: () => {
        prev.reset();
        this.selectedCluster = null;
        this.savedExplore = null;
        this.isTransitioning = false;
      },
    });

    tl.to(this.camera.position, {
      x: dest.position.x, y: dest.position.y, z: dest.position.z,
      duration: 2.2, ease: 'power2.inOut',
    }, 0);

    tl.to(this.lookAtPoint, {
      x: dest.lookAt.x, y: dest.lookAt.y, z: dest.lookAt.z,
      duration: 2.2, ease: 'power2.inOut',
      onUpdate: () => this.camera.lookAt(this.lookAtPoint),
    }, 0);

    tl.to(this.bloomPass, { strength: 0.5, duration: 2, ease: 'power1.inOut' }, 0);
  }

  get isImmersed() {
    return !!this.selectedCluster;
  }

  update() {
    const elapsed = this.clock.getElapsedTime();
    const delta = this.clock.getDelta();

    wrapToCamera(this.infiniteBg, this.camera);

    updateStarField(this.starField, elapsed);
    updateInfiniteNebula(this.nebula, elapsed);
    updateFogParticles(this.fogParticles, elapsed);
    updateBeidouConstellation(this.beidou, elapsed, delta);
    updateConstellationLinks(this.constellationLinks, elapsed);

    this.clusters.forEach((c) => c.update(elapsed, delta, this.camera));

    if (!this.selectedCluster && !this.isTransitioning) {
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      this.camera.position.addScaledVector(dir, delta * 2.5);
      this.lookAtPoint.copy(this._getLookAtTarget());
      this.camera.lookAt(this.lookAtPoint);
    }

    this.composer.render();
  }

  start() {
    const animate = () => {
      requestAnimationFrame(animate);
      this.update();
    };
    animate();
  }
}
