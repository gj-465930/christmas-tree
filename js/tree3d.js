// ============================================================
// 🎄 璀璨 3D 圣诞树场景 (Three.js + UnrealBloom + RoomEnvironment)
// 还原影院级质感：
// - 3D 发光球体 InstancedMesh 圣诞树（支持「聚集圣诞树 / 绽放星河」丝滑变形）
// - 3D 金属质感礼盒 & 金色铃铛彩球挂件
// - 240 颗五圈螺旋闪烁彩灯（UnrealBloom 真实辉光）
// - 立体发光五角星树顶 + 雪地反光地面 + 暖金光环 + 真实树干
// - 4000 颗深空繁星 + 1200 片飘雪
// - 环绕树身的 3D 立体鎏金相框照片（访客模式：自己的照片 + 神秘礼盒；主人模式：全部照片）
// ============================================================

import * as THREE from "../vendor/three.module.min.js";
import { OrbitControls } from "../vendor/OrbitControls.js";
import { EffectComposer } from "../vendor/postprocessing/EffectComposer.js";
import { RenderPass } from "../vendor/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "../vendor/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "../vendor/postprocessing/OutputPass.js";
import { RoomEnvironment } from "../vendor/environments/RoomEnvironment.js";

const TREE_HEIGHT = 12.2;
const TREE_RADIUS = 4.6;
const BG_COLOR = 0x070b18;

function createSoftCircleTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.65)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class ChristmasTreeScene {
  constructor(container, { onPhotoClick, onMysteryClick } = {}) {
    this.container = container;
    this.onPhotoClick = onPhotoClick || (() => {});
    this.onMysteryClick = onMysteryClick || (() => {});

    this.mode = "tree"; // "tree" | "float"
    this.clock = new THREE.Clock();
    this.dummy = new THREE.Object3D();
    this.tempColor = new THREE.Color();

    this.treeRoot = new THREE.Group();
    this.ornamentGroup = new THREE.Group();
    this.interactables = [];
    this.photoFrames = [];
    this.mysteryOrbs = [];

    this.textureLoader = new THREE.TextureLoader();
    this.textureLoader.setCrossOrigin("anonymous");
    this.raycaster = new THREE.Raycaster();
    this.pointerDownPos = { x: 0, y: 0 };

    this._initRendererAndComposer();
    this._initEnvironmentAndLights();
    this._buildStarfield();
    this._buildSnowGroundAndTrunk();
    this._buildTreeParticles();
    this._buildTreeDecorations();
    this._buildSpiralLights();
    this._buildStarTopper();
    this._buildSnowfall();

    this.treeRoot.add(this.ornamentGroup);
    this.scene.add(this.treeRoot);

    this._bindEvents();
    this._animate();
  }

  _initRendererAndComposer() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BG_COLOR);
    this.scene.fog = new THREE.Fog(BG_COLOR, 18, 62);

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 180);
    this.camera.position.set(0, 1.8, 21.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 8.5;
    this.controls.maxDistance = 42;
    this.controls.maxPolarAngle = Math.PI * 0.54;
    this.controls.minPolarAngle = Math.PI * 0.12;
    this.controls.target.set(0, 0.4, 0);
    this.controls.autoRotate = false;

    // 后处理 Bloom 辉光管线
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.48, // strength
      0.45, // radius
      0.78  // threshold — 仅让星顶、彩灯和金色高光产生精致辉光，避免画面过曝
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.softTex = createSoftCircleTexture();
  }

  _initEnvironmentAndLights() {
    // 环境贴图反射（低强度夜色反射），让金色相框、彩球、礼盒呈现精致金属光泽而不发白
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    this.scene.add(new THREE.AmbientLight(0x8aa8dc, 0.35));

    const coolDir = new THREE.DirectionalLight(0x9fb8ff, 0.55);
    coolDir.position.set(-12, 14, -8);
    this.scene.add(coolDir);

    const warmKey = new THREE.PointLight(0xffb478, 16, 42, 1.8);
    warmKey.position.set(10, 5, 11);
    this.scene.add(warmKey);

    this.topLight = new THREE.PointLight(0xffd98a, 10, 26, 1.9);
    this.topLight.position.set(0, TREE_HEIGHT / 2 + 1.5, 0);
    this.scene.add(this.topLight);
  }

  _buildStarfield() {
    const count = 2600;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 48 + Math.random() * 65;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.42,
      map: this.softTex,
      color: 0xeaf2ff,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.starfield = new THREE.Points(geom, mat);
    this.scene.add(this.starfield);
  }

  _buildSnowGroundAndTrunk() {
    const groundY = -TREE_HEIGHT / 2 - 0.5;
    const group = new THREE.Group();
    group.position.set(0, groundY, 0);

    // 深蓝冬夜雪地圆面（不反光过曝，衬托树身与暖金光环）
    const snowMesh = new THREE.Mesh(
      new THREE.CircleGeometry(42, 64),
      new THREE.MeshStandardMaterial({
        color: 0x16223d,
        roughness: 0.92,
        metalness: 0.04,
        emissive: 0x0a1124,
        emissiveIntensity: 0.25,
        envMapIntensity: 0.15,
      })
    );
    snowMesh.rotation.x = -Math.PI / 2;
    group.add(snowMesh);

    // 树底柔和径向渐变暖金辉光（无生硬边缘）
    this.groundRingMat = new THREE.MeshBasicMaterial({
      map: this.softTex,
      color: 0xffce7a,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(TREE_RADIUS * 3.8, TREE_RADIUS * 3.8),
      this.groundRingMat
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.04;
    group.add(ringMesh);

    // 真实木质树干
    const trunkMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.9, 2.5, 14),
      new THREE.MeshStandardMaterial({
        color: 0x4a2f1d,
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    trunkMesh.position.y = 1.0;
    group.add(trunkMesh);

    this.scene.add(group);
  }

  _buildTreeParticles() {
    // 使用 3D InstancedMesh 发光球体构成茂密饱满的圣诞树主体
    const count = 1650;
    this.particleCount = count;

    const treePos = new Float32Array(count * 3);
    const floatPos = new Float32Array(count * 3);
    const currPos = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const baseScales = new Float32Array(count);

    const cEmerald = new THREE.Color(0x168f5c);
    const cPine = new THREE.Color(0x0d5c3b);
    const cGold = new THREE.Color(0xffd98a);
    const cRuby = new THREE.Color(0xff5964);
    const cIce = new THREE.Color(0xa6dcff);

    const geom = new THREE.SphereGeometry(1, 8, 8);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x0c4f33,
      emissiveIntensity: 0.42,
      roughness: 0.32,
      metalness: 0.22,
    });

    this.particleMesh = new THREE.InstancedMesh(geom, mat, count);

    for (let i = 0; i < count; i++) {
      const y = Math.random() * TREE_HEIGHT - TREE_HEIGHT / 2;
      const normY = (y + TREE_HEIGHT / 2) / TREE_HEIGHT;
      // 分层树枝层次感
      const tier = 1 + 0.14 * Math.sin(normY * Math.PI * 10);
      const maxR = (1 - normY) * TREE_RADIUS * tier;
      const r = maxR * Math.pow(Math.random(), 0.48);
      const angle = Math.random() * Math.PI * 2;

      treePos[i * 3] = Math.cos(angle) * r;
      treePos[i * 3 + 1] = y;
      treePos[i * 3 + 2] = Math.sin(angle) * r;

      // 星河绽放位置
      floatPos[i * 3] = (Math.random() - 0.5) * 26;
      floatPos[i * 3 + 1] = (Math.random() - 0.5) * 18;
      floatPos[i * 3 + 2] = (Math.random() - 0.5) * 22;

      currPos[i * 3] = treePos[i * 3];
      currPos[i * 3 + 1] = treePos[i * 3 + 1];
      currPos[i * 3 + 2] = treePos[i * 3 + 2];

      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.8 + Math.random() * 2.2;
      baseScales[i] = 0.065 + Math.random() * 0.075;

      const roll = Math.random();
      const c =
        roll < 0.42
          ? cEmerald
          : roll < 0.68
          ? cPine
          : roll < 0.84
          ? cGold
          : roll < 0.93
          ? cRuby
          : cIce;
      this.particleMesh.setColorAt(i, c);

      this.dummy.position.set(currPos[i * 3], currPos[i * 3 + 1], currPos[i * 3 + 2]);
      this.dummy.scale.setScalar(baseScales[i]);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
    }

    this.particleMesh.instanceColor.needsUpdate = true;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.particleData = { treePos, floatPos, currPos, phases, speeds, baseScales };
    this.treeRoot.add(this.particleMesh);
  }

  _buildTreeDecorations() {
    // 1. 3D 金属礼盒挂件 (85 个)
    const boxCount = 85;
    const boxGeom = new THREE.BoxGeometry(0.42, 0.42, 0.42);
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.65,
    });
    this.boxMesh = new THREE.InstancedMesh(boxGeom, boxMat, boxCount);
    this.boxData = this._populateDecorationInstances(this.boxMesh, boxCount, [
      new THREE.Color(0xd93848), // 圣诞红礼盒
      new THREE.Color(0xf2c15a), // 香槟金礼盒
      new THREE.Color(0x1f9d6c), // 祖母绿礼盒
    ]);
    this.treeRoot.add(this.boxMesh);

    // 2. 3D 金属亮面彩球/铃铛 (110 个)
    const bellCount = 110;
    const bellGeom = new THREE.SphereGeometry(0.24, 16, 16);
    const bellMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.92,
      emissive: 0x3b2608,
      emissiveIntensity: 0.28,
    });
    this.bellMesh = new THREE.InstancedMesh(bellGeom, bellMat, bellCount);
    this.bellData = this._populateDecorationInstances(this.bellMesh, bellCount, [
      new THREE.Color(0xffd670), // 镜面金球
      new THREE.Color(0xff5263), // 镜面红球
      new THREE.Color(0xfff1cc), // 珍珠白球
    ]);
    this.treeRoot.add(this.bellMesh);
  }

  _populateDecorationInstances(mesh, count, palette) {
    const treePos = new Float32Array(count * 3);
    const floatPos = new Float32Array(count * 3);
    const currPos = new Float32Array(count * 3);
    const rotSpeeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = 0.06 + Math.random() * 0.84;
      const y = t * TREE_HEIGHT - TREE_HEIGHT / 2;
      const r = (1 - t) * TREE_RADIUS * (0.78 + Math.random() * 0.26);
      const angle = Math.random() * Math.PI * 2;

      treePos[i * 3] = Math.cos(angle) * r;
      treePos[i * 3 + 1] = y;
      treePos[i * 3 + 2] = Math.sin(angle) * r;

      floatPos[i * 3] = (Math.random() - 0.5) * 24;
      floatPos[i * 3 + 1] = (Math.random() - 0.5) * 16;
      floatPos[i * 3 + 2] = (Math.random() - 0.5) * 20;

      currPos[i * 3] = treePos[i * 3];
      currPos[i * 3 + 1] = treePos[i * 3 + 1];
      currPos[i * 3 + 2] = treePos[i * 3 + 2];
      rotSpeeds[i] = 0.3 + Math.random() * 0.8;

      mesh.setColorAt(i, palette[i % palette.length]);
      this.dummy.position.set(currPos[i * 3], currPos[i * 3 + 1], currPos[i * 3 + 2]);
      this.dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.dummy.scale.setScalar(0.8 + Math.random() * 0.45);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
    }

    mesh.instanceColor.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
    return { count, treePos, floatPos, currPos, rotSpeeds };
  }

  _buildSpiralLights() {
    // 240 颗五圈螺旋彩灯（参考原版 JP，开启 toneMapped: false 激发 Bloom 真实星光）
    const count = 240;
    const geom = new THREE.SphereGeometry(1, 8, 8);
    const mat = new THREE.MeshBasicMaterial({ toneMapped: false });
    this.spiralMesh = new THREE.InstancedMesh(geom, mat, count);

    const positions = new Float32Array(count * 3);
    const baseColors = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    const cGold = new THREE.Color(0xffd98a);
    const cRed = new THREE.Color(0xff5964);
    const cIce = new THREE.Color(0x9fd8ff);
    const turns = 5;

    for (let i = 0; i < count; i++) {
      const t = i / count;
      const y = (t - 0.5) * (TREE_HEIGHT * 0.93);
      const r = (1 - (y + TREE_HEIGHT / 2) / TREE_HEIGHT) * TREE_RADIUS * 1.05 + 0.16;
      const angle = t * turns * Math.PI * 2;

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * r;
      phases[i] = Math.random() * Math.PI * 2;

      const roll = Math.random();
      const c = roll < 0.7 ? cGold : roll < 0.9 ? cRed : cIce;
      baseColors[i * 3] = c.r;
      baseColors[i * 3 + 1] = c.g;
      baseColors[i * 3 + 2] = c.b;

      this.dummy.position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      this.dummy.scale.setScalar(0.11);
      this.dummy.updateMatrix();
      this.spiralMesh.setMatrixAt(i, this.dummy.matrix);
      this.spiralMesh.setColorAt(i, c);
    }

    this.spiralMesh.instanceMatrix.needsUpdate = true;
    this.spiralMesh.instanceColor.needsUpdate = true;
    this.spiralData = { count, positions, baseColors, phases };
    this.treeRoot.add(this.spiralMesh);
  }

  _buildStarTopper() {
    const starShape = new THREE.Shape();
    const outerR = 0.85;
    const innerR = 0.36;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / 5 + Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(x, y);
      else starShape.lineTo(x, y);
    }
    starShape.closePath();

    const geom = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    geom.center();

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffd275,
      emissive: 0xffb338,
      emissiveIntensity: 1.35,
      metalness: 0.85,
      roughness: 0.18,
      toneMapped: false,
    });

    this.starMesh = new THREE.Mesh(geom, mat);
    this.starMesh.position.set(0, TREE_HEIGHT / 2 + 0.72, 0);
    this.treeRoot.add(this.starMesh);
  }

  _buildSnowfall() {
    const count = 1200;
    const positions = new Float32Array(count * 3);
    this.snowFlakes = [];
    const radius = 24;
    const minY = -TREE_HEIGHT / 2 - 0.5;
    const maxY = 16;

    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(Math.random()) * radius;
      const a = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = minY + Math.random() * (maxY - minY);
      positions[i * 3 + 2] = Math.sin(a) * r;
      this.snowFlakes.push({
        speed: 0.6 + Math.random() * 1.15,
        phase: Math.random() * Math.PI * 2,
        amp: 0.15 + Math.random() * 0.45,
      });
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.18,
      map: this.softTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.snowPoints = new THREE.Points(geom, mat);
    this.snowBounds = { radius, minY, maxY };
    this.scene.add(this.snowPoints);
  }

  /**
   * 切换圣诞树形态：'tree' (聚集圣诞树) | 'float' (绽放星河)
   */
  setMode(mode) {
    this.mode = mode === "float" ? "float" : "tree";
  }

  /**
   * 更新环绕圣诞树的 3D 鎏金照片相框 & 神秘发光挂件
   */
  setOrnaments(visiblePhotos = [], mysteryCount = 0) {
    while (this.ornamentGroup.children.length > 0) {
      this.ornamentGroup.remove(this.ornamentGroup.children[0]);
    }
    this.interactables = [];
    this.photoFrames = [];
    this.mysteryOrbs = [];

    const totalVisible = visiblePhotos.length;

    // 1. 可见照片：直接嵌挂在圣诞树枝表层（紧贴彩球与灯带），营造真正挂在树上的感觉
    const goldenAngle = 2.399963229728653;
    visiblePhotos.forEach((photo, idx) => {
      const t =
        totalVisible === 1
          ? 0.44
          : 0.16 + (idx / Math.max(totalVisible - 1, 1)) * 0.62;
      const y = t * TREE_HEIGHT - TREE_HEIGHT / 2;
      const coneRadius = (1 - t) * TREE_RADIUS * 1.06 + 0.18;
      const angle = idx * goldenAngle + 0.35;
      const card = this._createLuxuryPhotoFrame(photo, {
        x: Math.sin(angle) * coneRadius,
        y,
        z: Math.cos(angle) * coneRadius,
        angle,
      }, idx);
      this.ornamentGroup.add(card);
      this.photoFrames.push(card);
    });

    // 2. 访客模式下的他人神秘祝福：璀璨宝石吊坠环绕
    const cappedMystery = Math.min(mysteryCount, 24);
    for (let m = 0; m < cappedMystery; m++) {
      const angle = (m / Math.max(cappedMystery, 1)) * Math.PI * 2 + 0.35;
      const y = -3.4 + ((m * 0.618) % 1) * 7.2;
      const ringRadius = 6.2 + (m % 2) * 0.8;
      const orb = this._createMysteryJewel(
        {
          x: Math.sin(angle) * ringRadius,
          y,
          z: Math.cos(angle) * ringRadius,
        },
        m
      );
      this.ornamentGroup.add(orb);
      this.mysteryOrbs.push(orb);
    }
  }

  _createLuxuryPhotoFrame(photo, pos, idx) {
    const group = new THREE.Group();
    group.position.set(pos.x, pos.y, pos.z);
    group.lookAt(pos.x * 2, pos.y, pos.z * 2);
    // 顺着树身斜度微微后仰，像真正斜靠挂在圣诞树枝上
    group.rotateX(-0.22);
    group.userData = { baseY: pos.y, phase: idx * 0.9, photo };

    // 立体金属金框（4 条 3D 金色边框 + 顶部挂绳小金环）
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: 0x5c3d08,
      emissiveIntensity: 0.35,
      metalness: 0.95,
      roughness: 0.18,
    });

    const w = 1.25;
    const h = 1.25;
    const bar = 0.08;
    const depth = 0.07;

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(w + bar, bar, depth), goldMat);
    topBar.position.set(0, h / 2, 0);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(w + bar, bar, depth), goldMat);
    botBar.position.set(0, -h / 2, 0);
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(bar, h, depth), goldMat);
    leftBar.position.set(-w / 2, 0, 0);
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(bar, h, depth), goldMat);
    rightBar.position.set(w / 2, 0, 0);

    // 顶部小金绳挂钩
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 8), goldMat);
    hanger.position.set(0, h / 2 + 0.16, 0);
    group.add(hanger);

    [topBar, botBar, leftBar, rightBar].forEach((b) => {
      b.userData = { type: "photo", photo };
      group.add(b);
    });

    // 照片双面正显（核心修复：前后各贴一层 FrontSide 平面，无论从树外还是转到背面看，都不会出现左右镜像！）
    const photoMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.FrontSide,
    });
    const photoGeom = new THREE.PlaneGeometry(w - 0.06, h - 0.06);

    // 正面（朝向树外，正像）
    const frontMesh = new THREE.Mesh(photoGeom, photoMat);
    frontMesh.position.z = 0.022;
    frontMesh.userData = { type: "photo", photo };
    group.add(frontMesh);

    // 背面（旋转 180° 朝向另一侧，也是正像，绝不镜像！）
    const backMesh = new THREE.Mesh(photoGeom, photoMat);
    backMesh.position.z = -0.022;
    backMesh.rotation.y = Math.PI;
    backMesh.userData = { type: "photo", photo };
    group.add(backMesh);

    this.textureLoader.load(
      photo.photo_url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const img = tex.image;
        if (img && img.width && img.height) {
          const aspect = img.width / img.height;
          if (aspect > 1) {
            tex.repeat.set(1 / aspect, 1);
            tex.offset.set((1 - 1 / aspect) / 2, 0);
          } else {
            tex.repeat.set(1, aspect);
            tex.offset.set(0, (1 - aspect) / 2);
          }
        }
        photoMat.map = tex;
        photoMat.needsUpdate = true;
      },
      undefined,
      () => {
        photoMat.color.setHex(0xd4af37);
      }
    );

    this.interactables.push(frontMesh, backMesh, topBar, botBar, leftBar, rightBar);
    return group;
  }

  _createMysteryJewel(pos, idx) {
    const colors = [0xff5964, 0xffd98a, 0x8fd3ff, 0xe0aaff];
    const hex = colors[idx % colors.length];
    const group = new THREE.Group();
    group.position.set(pos.x, pos.y, pos.z);
    group.userData = { baseY: pos.y, phase: idx * 1.1 };

    const jewel = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.9,
        metalness: 0.7,
        roughness: 0.15,
        toneMapped: false,
      })
    );
    jewel.userData = { type: "mystery" };
    group.add(jewel);

    this.interactables.push(jewel);
    return group;
  }

  focusOnPhoto(photoId) {
    const target = this.photoFrames.find((c) => c.userData.photo?.id === photoId);
    if (!target) return;
    const worldPos = new THREE.Vector3();
    target.getWorldPosition(worldPos);
    const dir = new THREE.Vector3(worldPos.x, 0, worldPos.z).normalize();
    this.camera.position.set(
      worldPos.x + dir.x * 6.5,
      worldPos.y + 0.6,
      worldPos.z + dir.z * 6.5
    );
    this.controls.target.copy(worldPos);
    this.controls.update();
  }

  setAutoRotate(enabled) {
    this.autoRotateTree = enabled;
  }

  _bindEvents() {
    this.autoRotateTree = true;

    window.addEventListener("resize", () => {
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
      this.composer.setSize(width, height);
      this.bloomPass.resolution.set(width, height);
    });

    const dom = this.renderer.domElement;
    dom.addEventListener("pointerdown", (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener("pointerup", (e) => {
      if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 8) {
        return;
      }
      const rect = dom.getBoundingClientRect();
      const pointer = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactables, false);
      if (hits.length > 0) {
        const hitData = hits[0].object.userData;
        if (hitData.type === "photo" && hitData.photo) {
          this.onPhotoClick(hitData.photo);
        } else if (hitData.type === "mystery") {
          this.onMysteryClick();
        }
      }
    });
  }

  _updateMorphInstances(mesh, data, delta, elapsed, isBox) {
    const { count, treePos, floatPos, currPos, rotSpeeds } = data;
    const lerpSpeed = Math.min(1, delta * 2.4);
    const isTree = this.mode === "tree";

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const tx = isTree ? treePos[ix] : floatPos[ix];
      const ty = isTree ? treePos[ix + 1] : floatPos[ix + 1];
      const tz = isTree ? treePos[ix + 2] : floatPos[ix + 2];

      currPos[ix] += (tx - currPos[ix]) * lerpSpeed;
      currPos[ix + 1] += (ty - currPos[ix + 1]) * lerpSpeed;
      currPos[ix + 2] += (tz - currPos[ix + 2]) * lerpSpeed;

      this.dummy.position.set(
        currPos[ix],
        currPos[ix + 1] + (isTree ? 0 : Math.sin(elapsed + i) * 0.15),
        currPos[ix + 2]
      );
      if (isBox) {
        this.dummy.rotation.set(
          elapsed * rotSpeeds[i] * 0.4,
          elapsed * rotSpeeds[i] * 0.6,
          0
        );
      } else {
        this.dummy.rotation.set(0, elapsed * 0.3, 0);
      }
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    this.controls.update();

    // 树身优雅慢转
    if (this.autoRotateTree && this.mode === "tree") {
      this.treeRoot.rotation.y += delta * 0.15;
    } else if (this.autoRotateTree && this.mode === "float") {
      this.treeRoot.rotation.y += delta * 0.05;
    }

    // 树顶五角星闪烁旋转
    if (this.starMesh) {
      this.starMesh.rotation.y += delta * 0.85;
      const s = 1 + Math.sin(elapsed * 2.4) * 0.08;
      this.starMesh.scale.setScalar(s);
    }
    if (this.topLight) {
      this.topLight.intensity = 16 + Math.sin(elapsed * 2.2) * 4;
    }
    if (this.groundRingMat) {
      this.groundRingMat.opacity = 0.28 + Math.sin(elapsed * 1.2) * 0.08;
    }

    // 树身发光球体变形 + 闪烁
    const { treePos, floatPos, currPos, phases, speeds, baseScales } = this.particleData;
    const lerpSpeed = Math.min(1, delta * 2.6);
    const isTree = this.mode === "tree";

    for (let i = 0; i < this.particleCount; i++) {
      const ix = i * 3;
      const tx = isTree ? treePos[ix] : floatPos[ix];
      const ty = isTree ? treePos[ix + 1] : floatPos[ix + 1];
      const tz = isTree ? treePos[ix + 2] : floatPos[ix + 2];

      currPos[ix] += (tx - currPos[ix]) * lerpSpeed;
      currPos[ix + 1] += (ty - currPos[ix + 1]) * lerpSpeed;
      currPos[ix + 2] += (tz - currPos[ix + 2]) * lerpSpeed;

      this.dummy.position.set(
        currPos[ix] + (isTree ? 0 : Math.cos(elapsed * 0.5 + i) * 0.08),
        currPos[ix + 1] + (isTree ? 0 : Math.sin(elapsed + i) * 0.08),
        currPos[ix + 2]
      );
      const twinkle = 0.72 + 0.28 * Math.sin(elapsed * speeds[i] + phases[i]);
      this.dummy.scale.setScalar(baseScales[i] * twinkle);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    // 礼盒与金属彩球变形
    this._updateMorphInstances(this.boxMesh, this.boxData, delta, elapsed, true);
    this._updateMorphInstances(this.bellMesh, this.bellData, delta, elapsed, false);

    // 螺旋彩灯呼吸闪烁（仅在圣诞树模式完全点亮）
    this.spiralMesh.visible = this.mode === "tree";
    if (this.spiralMesh.visible) {
      const { count, positions, baseColors, phases: sPhases } = this.spiralData;
      for (let i = 0; i < count; i++) {
        const pulse = 0.55 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + sPhases[i]));
        this.tempColor.setRGB(
          baseColors[i * 3] * pulse,
          baseColors[i * 3 + 1] * pulse,
          baseColors[i * 3 + 2] * pulse
        );
        this.spiralMesh.setColorAt(i, this.tempColor);
      }
      this.spiralMesh.instanceColor.needsUpdate = true;
    }

    // 环绕相框与神秘宝石轻盈漂浮
    for (const frame of this.photoFrames) {
      frame.position.y = frame.userData.baseY + Math.sin(elapsed * 1.2 + frame.userData.phase) * 0.16;
    }
    for (const orb of this.mysteryOrbs) {
      orb.position.y = orb.userData.baseY + Math.sin(elapsed * 1.5 + orb.userData.phase) * 0.14;
      orb.rotation.y = elapsed * 0.9 + orb.userData.phase;
    }

    // 飘雪
    if (this.snowPoints) {
      const posAttr = this.snowPoints.geometry.attributes.position;
      const arr = posAttr.array;
      const { radius, minY, maxY } = this.snowBounds;
      for (let i = 0; i < this.snowFlakes.length; i++) {
        const f = this.snowFlakes[i];
        const ix = i * 3;
        arr[ix + 1] -= f.speed * delta;
        arr[ix] += Math.sin(elapsed * 0.8 + f.phase) * f.amp * delta;
        arr[ix + 2] += Math.cos(elapsed * 0.6 + f.phase) * f.amp * delta;
        if (arr[ix + 1] < minY) {
          const r = Math.sqrt(Math.random()) * radius;
          const a = Math.random() * Math.PI * 2;
          arr[ix] = Math.cos(a) * r;
          arr[ix + 1] = maxY;
          arr[ix + 2] = Math.sin(a) * r;
        }
      }
      posAttr.needsUpdate = true;
    }

    // 星空慢转
    if (this.starfield) {
      this.starfield.rotation.y += delta * 0.015;
    }

    this.composer.render();
  }
}
