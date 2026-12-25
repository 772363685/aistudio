import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BoardTheme,
  CameraPreset,
  FINISH_STEP,
  GameScreen,
  PlayerState,
  SceneEvent,
  SpecialTileType,
  TOTAL_TILES,
} from '../game/types';
import {
  buildBrassMaterial,
  buildCenterDie,
  buildCloudCluster,
  buildGoalArch,
  buildPaperPlane,
  buildPlayerPawn,
  buildSpecialMarker,
  createShadowTexHelper,
  PawnRig,
  updatePawnAppearance,
} from '../game/scene/models';
import {
  createSkyGradientTexture,
  createTableClothTexture,
  createTileTexture,
  createWoodTextures,
} from '../game/scene/textures';

// Pre-allocated math helpers (zero GC in loop)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

const TILE_PITCH_X = 1.66;
const LANE_SPACING_Z = 2.02;
const BOARD_TOP_Y = 0.42;
const TILE_TOP_Y = BOARD_TOP_Y + 0.16;

const CONFETTI_COUNT = 110;
const CONFETTI_COLORS = [
  0xe5484d, 0xf59e0b, 0x22c55e, 0x2b6cb0, 0x8b5cf6, 0xec4899, 0x14b8a6, 0xfacc15,
];

function tileX(index: number): number {
  return (index - FINISH_STEP / 2) * TILE_PITCH_X;
}

function laneZ(laneIndex: number, count: number): number {
  return (laneIndex - (count - 1) / 2) * LANE_SPACING_Z;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface PawnAnimState {
  visualX: number;
  visualZ: number;
  hopping: boolean;
  hopTime: number;
  hopDuration: number;
  hopStartX: number;
  hopEndX: number;
  hopPeak: number;
  shaking: boolean;
  shakeTime: number;
  squash: number;
}

interface ConfettiParticle {
  active: boolean;
  life: number;
  maxLife: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
}

interface RingBurst {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
}

interface TileEntry {
  laneIdx: number;
  tileIdx: number;
  mesh: THREE.Mesh;
  topMat: THREE.MeshStandardMaterial;
  lastLit: boolean;
  lastSpecial?: SpecialTileType;
  lastColor: string;
}

export interface BoardScene3DProps {
  players: PlayerState[];
  turnIndex: number;
  screen: GameScreen;
  theme: BoardTheme;
  cameraPreset: CameraPreset;
  resetCamSeq: number;
  specialTiles: Record<number, SpecialTileType>;
  lastEvent: SceneEvent | null;
}

export const BoardScene3D: React.FC<BoardScene3DProps> = ({
  players,
  turnIndex,
  screen,
  theme,
  cameraPreset,
  resetCamSeq,
  specialTiles,
  lastEvent,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  // Store latest props in refs so the WebGL scene never re-initializes
  const propsRef = useRef({
    players,
    turnIndex,
    screen,
    theme,
    cameraPreset,
    specialTiles,
  });
  propsRef.current = {
    players,
    turnIndex,
    screen,
    theme,
    cameraPreset,
    specialTiles,
  };

  // Hooks to trigger updates inside the running Three.js closure
  const apiRef = useRef<{
    rebuildBoard: () => void;
    syncPlayers: () => void;
    applyTheme: (t: BoardTheme) => void;
    handleEvent: (ev: SceneEvent) => void;
    triggerCameraPreset: (preset: CameraPreset) => void;
  } | null>(null);

  const lastSeqRef = useRef<number>(-1);
  const prevCountRef = useRef<number>(players.length);
  const prevSpecialKeyRef = useRef<string>('');

  // React to theme changes
  useEffect(() => {
    apiRef.current?.applyTheme(theme);
    apiRef.current?.rebuildBoard();
  }, [theme]);

  // React to player count or special tiles changes
  useEffect(() => {
    const specialKey = JSON.stringify(specialTiles);
    if (prevCountRef.current !== players.length || prevSpecialKeyRef.current !== specialKey) {
      prevCountRef.current = players.length;
      prevSpecialKeyRef.current = specialKey;
      apiRef.current?.rebuildBoard();
    }
    apiRef.current?.syncPlayers();
  }, [players, turnIndex, specialTiles]);

  // React to camera preset & reset triggers
  useEffect(() => {
    apiRef.current?.triggerCameraPreset(cameraPreset);
  }, [cameraPreset, resetCamSeq, turnIndex, screen]);

  // React to discrete gameplay animation events
  useEffect(() => {
    if (!lastEvent || lastEvent.seq === lastSeqRef.current) return;
    lastSeqRef.current = lastEvent.seq;
    apiRef.current?.handleEvent(lastEvent);
  }, [lastEvent]);

  // Main Three.js setup (runs once)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      // Scene resources remain valid in most modern drivers
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 180);
    camera.position.set(-1.5, 11.2, 17.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 8.5;
    controls.maxDistance = 30;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI / 2 - 0.12;
    controls.target.set(0, 0.4, 0.9);
    controls.update();

    let camTransitionActive = false;
    controls.addEventListener('start', () => {
      camTransitionActive = false;
    });

    // Lighting rig (warm key + cool sky/ground fill + rim)
    const hemiLight = new THREE.HemisphereLight(0xdff1ff, 0xe8d5b7, 0.92);
    hemiLight.position.set(0, 30, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    keyLight.position.set(11, 20, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 48;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9ec5fe, 0.65);
    rimLight.position.set(-14, 9, -12);
    scene.add(rimLight);

    const goalPointLight = new THREE.PointLight(0xffd166, 1.4, 16, 1.6);
    goalPointLight.position.set(tileX(FINISH_STEP), 3.4, 0);
    scene.add(goalPointLight);

    // Sky gradient dome
    const skyGeo = new THREE.SphereGeometry(95, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: createSkyGradientTexture(propsRef.current.theme),
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Subtle tabletop studio surface below the board
    const floorMat = new THREE.MeshStandardMaterial({
      map: createTableClothTexture(propsRef.current.theme, maxAnisotropy),
      roughness: 0.9,
      metalness: 0.0,
    });
    const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(68, 48), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.02;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const shadowTex = createShadowTexHelper();

    // Dynamic board container
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    const pawnsGroup = new THREE.Group();
    scene.add(pawnsGroup);

    // Ambient clouds & paper planes
    const skyPropsGroup = new THREE.Group();
    scene.add(skyPropsGroup);
    const clouds: Array<{ group: THREE.Group; baseX: number; speed: number; phase: number }> = [];
    const cloudPositions: Array<[number, number, number, number]> = [
      [-18, 6.2, -16, 1.5],
      [-5, 7.6, -21, 1.9],
      [12, 6.6, -18, 1.6],
      [21, 5.8, -11, 1.3],
      [-23, 5.4, -7, 1.2],
    ];
    for (let i = 0; i < cloudPositions.length; i++) {
      const [cx, cy, cz, sc] = cloudPositions[i];
      const cluster = buildCloudCluster(propsRef.current.theme === 'sunset');
      cluster.position.set(cx, cy, cz);
      cluster.scale.setScalar(sc);
      skyPropsGroup.add(cluster);
      clouds.push({ group: cluster, baseX: cx, speed: 0.14 + (i % 3) * 0.06, phase: i * 1.4 });
    }

    const planes: Array<{ group: THREE.Group; radius: number; height: number; speed: number; phase: number }> = [
      { group: buildPaperPlane(0xe5484d), radius: 13.5, height: 5.0, speed: 0.24, phase: 0 },
      { group: buildPaperPlane(0x2b6cb0), radius: 16.0, height: 6.2, speed: -0.19, phase: Math.PI },
    ];
    for (const pl of planes) {
      pl.group.scale.setScalar(1.05);
      skyPropsGroup.add(pl.group);
    }

    // Center floating 3D Die (used during Dice Mode rolls)
    const dieObj = buildCenterDie(maxAnisotropy);
    dieObj.visible = false;
    dieObj.position.set(0, 2.8, 0);
    scene.add(dieObj);
    let dieAnim = {
      active: false,
      time: 0,
      duration: 1.05,
      targetRotX: 0,
      targetRotY: 0,
      targetRotZ: 0,
      holdTime: 0,
    };

    // InstancedMesh 3D confetti
    const confettiGeo = new THREE.BoxGeometry(0.16, 0.04, 0.24);
    const confettiMat = new THREE.MeshStandardMaterial({
      roughness: 0.35,
      metalness: 0.18,
    });
    const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, CONFETTI_COUNT);
    confettiMesh.frustumCulled = false;
    confettiMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      _color.setHex(CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
      confettiMesh.setColorAt(i, _color);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      confettiMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (confettiMesh.instanceColor) confettiMesh.instanceColor.needsUpdate = true;
    confettiMesh.instanceMatrix.needsUpdate = true;
    scene.add(confettiMesh);

    const particles: ConfettiParticle[] = Array.from({ length: CONFETTI_COUNT }, () => ({
      active: false,
      life: 0,
      maxLife: 1.8,
      px: 0, py: -10, pz: 0,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      vrx: 0, vry: 0, vrz: 0,
      scale: 1,
    }));

    function spawnConfettiBurst(originX: number, originY: number, originZ: number, count: number, power = 1) {
      let spawned = 0;
      for (let i = 0; i < CONFETTI_COUNT && spawned < count; i++) {
        const p = particles[i];
        if (!p.active) {
          p.active = true;
          p.life = 0;
          p.maxLife = 1.4 + Math.random() * 1.1;
          const angle = Math.random() * Math.PI * 2;
          const speed = (1.6 + Math.random() * 3.8) * power;
          p.px = originX + (Math.random() - 0.5) * 0.4;
          p.py = originY + Math.random() * 0.3;
          p.pz = originZ + (Math.random() - 0.5) * 0.4;
          p.vx = Math.cos(angle) * speed;
          p.vy = (4.2 + Math.random() * 4.5) * power;
          p.vz = Math.sin(angle) * speed;
          p.rx = Math.random() * Math.PI;
          p.ry = Math.random() * Math.PI;
          p.rz = Math.random() * Math.PI;
          p.vrx = (Math.random() - 0.5) * 12;
          p.vry = (Math.random() - 0.5) * 12;
          p.vrz = (Math.random() - 0.5) * 12;
          p.scale = 0.8 + Math.random() * 0.65;
          spawned++;
        }
      }
    }

    // Expanding shockwave rings pool
    const ringPool: RingBurst[] = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.58, 36),
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      scene.add(m);
      ringPool.push({ mesh: m, active: false, life: 0, maxLife: 0.65 });
    }

    function spawnRingBurst(x: number, y: number, z: number, colorHex: number, maxLife = 0.65) {
      const r = ringPool.find((item) => !item.active) || ringPool[0];
      r.active = true;
      r.life = 0;
      r.maxLife = maxLife;
      r.mesh.position.set(x, y + 0.05, z);
      r.mesh.scale.setScalar(0.5);
      (r.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92;
      r.mesh.visible = true;
    }

    // Scene state refs for dynamic elements
    let tileEntries: TileEntry[] = [];
    let specialMarkers: THREE.Group[] = [];
    let goalTrophy: THREE.Group | null = null;
    let lanternBulbs: THREE.MeshStandardMaterial[] = [];
    let pawns: PawnRig[] = [];
    let pawnAnims: PawnAnimState[] = [];
    const tileTextureCache = new Map<string, THREE.CanvasTexture>();

    function getTileTex(
      idx: number,
      lit: boolean,
      laneColor: string,
      special: SpecialTileType | undefined,
      curTheme: BoardTheme,
    ): THREE.CanvasTexture {
      const isStart = idx === 0;
      const isGoal = idx === FINISH_STEP;
      const key = `${curTheme}_${idx}_${isStart}_${isGoal}_${lit}_${laneColor}_${special || 'none'}`;
      let tex = tileTextureCache.get(key);
      if (!tex) {
        tex = createTileTexture({
          index: idx,
          isStart,
          isGoal,
          lit,
          laneColor,
          special,
          theme: curTheme,
          anisotropy: maxAnisotropy,
        });
        tileTextureCache.set(key, tex);
      }
      return tex;
    }

    function clearGroup(grp: THREE.Group) {
      while (grp.children.length > 0) {
        const ch = grp.children[0];
        grp.remove(ch);
      }
    }

    function applyTheme(t: BoardTheme) {
      const isSunset = t === 'sunset';
      const fogColor = isSunset ? 0x3b3158 : 0xeaf0f6;
      scene.background = new THREE.Color(fogColor);
      scene.fog = new THREE.Fog(fogColor, 26, 78);

      if (skyMat.map) skyMat.map.dispose();
      skyMat.map = createSkyGradientTexture(t);
      skyMat.needsUpdate = true;

      if (floorMat.map) floorMat.map.dispose();
      floorMat.map = createTableClothTexture(t, maxAnisotropy);
      floorMat.needsUpdate = true;

      hemiLight.color.setHex(isSunset ? 0xffcaa6 : 0xdff1ff);
      hemiLight.groundColor.setHex(isSunset ? 0x2f2544 : 0xe8d5b7);
      hemiLight.intensity = isSunset ? 0.68 : 0.92;

      keyLight.color.setHex(isSunset ? 0xffb37a : 0xfff1d6);
      keyLight.intensity = isSunset ? 1.35 : 1.55;

      rimLight.color.setHex(isSunset ? 0x7c8cf8 : 0x9ec5fe);
      rimLight.intensity = isSunset ? 0.78 : 0.65;

      // Update cloud tint
      for (const c of clouds) {
        c.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
            obj.material.color.setHex(isSunset ? 0xe8ad95 : 0xffffff);
          }
        });
      }
    }

    function rebuildBoard() {
      clearGroup(boardGroup);
      tileEntries = [];
      specialMarkers = [];
      lanternBulbs = [];
      goalTrophy = null;

      const { players: curPlayers, theme: curTheme, specialTiles: curSpecials } = propsRef.current;
      const count = Math.max(2, curPlayers.length);
      const boardW = TOTAL_TILES * TILE_PITCH_X + 1.5;
      const boardD = count * LANE_SPACING_Z + 1.55;

      // 1. Beveled wooden board base
      const wood = createWoodTextures(curTheme, maxAnisotropy);
      const deckMat = new THREE.MeshStandardMaterial({
        map: wood.map,
        roughnessMap: wood.roughnessMap,
        roughness: 0.78,
        metalness: 0.04,
      });

      const deckShape = new THREE.Shape();
      const hw = boardW / 2;
      const hd = boardD / 2;
      const rad = 0.65;
      deckShape.moveTo(-hw + rad, -hd);
      deckShape.lineTo(hw - rad, -hd);
      deckShape.quadraticCurveTo(hw, -hd, hw, -hd + rad);
      deckShape.lineTo(hw, hd - rad);
      deckShape.quadraticCurveTo(hw, hd, hw - rad, hd);
      deckShape.lineTo(-hw + rad, hd);
      deckShape.quadraticCurveTo(-hw, hd, -hw, hd - rad);
      deckShape.lineTo(-hw, -hd + rad);
      deckShape.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);

      const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
        depth: BOARD_TOP_Y,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.06,
        bevelSegments: 3,
      });
      deckGeo.rotateX(Math.PI / 2);
      const deckMesh = new THREE.Mesh(deckGeo, deckMat);
      deckMesh.position.y = BOARD_TOP_Y - 0.06;
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      boardGroup.add(deckMesh);

      // 2. Brass corner studs & subtle outer trim
      const brassMat = buildBrassMaterial();
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.08, 16), brassMat);
          stud.position.set(sx * (hw - 0.42), BOARD_TOP_Y + 0.03, sz * (hd - 0.42));
          stud.castShadow = true;
          boardGroup.add(stud);
        }
      }

      // 3. Soft ambient warm track lanterns (especially gorgeous in Sunset mode!)
      const lanternPosts = [-6.5, 0, 6.5];
      for (const lx of lanternPosts) {
        const pz = -hd + 0.36;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.3, 12), brassMat);
        post.position.set(lx, BOARD_TOP_Y + 0.65, pz);
        post.castShadow = true;
        boardGroup.add(post);

        const bulbMat = new THREE.MeshStandardMaterial({
          color: 0xfff6d6,
          emissive: 0xffb74d,
          emissiveIntensity: curTheme === 'sunset' ? 1.85 : 0.25,
          roughness: 0.2,
        });
        lanternBulbs.push(bulbMat);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), bulbMat);
        bulb.position.set(lx, BOARD_TOP_Y + 1.36, pz);
        boardGroup.add(bulb);
      }

      // 4. Lanes & beveled tiles
      const tileGeo = new THREE.BoxGeometry(1.42, 0.16, 1.56);
      const tileSideMat = new THREE.MeshStandardMaterial({
        color: curTheme === 'daylight' ? 0xe6dfd3 : 0x323750,
        roughness: 0.52,
        metalness: 0.05,
      });

      for (let li = 0; li < count; li++) {
        const p = curPlayers[li];
        const z = laneZ(li, count);

        // Recessed colored lane rail stripe
        const railMat = new THREE.MeshStandardMaterial({
          color: p.hex,
          roughness: 0.48,
          metalness: 0.08,
        });
        const rail = new THREE.Mesh(new THREE.BoxGeometry(TOTAL_TILES * TILE_PITCH_X - 0.8, 0.04, 1.72), railMat);
        rail.position.set(0, BOARD_TOP_Y + 0.015, z);
        rail.receiveShadow = true;
        boardGroup.add(rail);

        for (let ti = 0; ti < TOTAL_TILES; ti++) {
          const x = tileX(ti);
          const lit = ti <= p.pos;
          const special = curSpecials[ti];
          const topTex = getTileTex(ti, lit, p.color, special, curTheme);
          const topMat = new THREE.MeshStandardMaterial({
            map: topTex,
            roughness: ti === FINISH_STEP ? 0.28 : 0.34,
            metalness: ti === FINISH_STEP ? 0.12 : 0.04,
          });
          // BoxGeometry face order: +x, -x, +y, -y, +z, -z
          const mesh = new THREE.Mesh(tileGeo, [
            tileSideMat, tileSideMat, topMat, tileSideMat, tileSideMat, tileSideMat,
          ]);
          mesh.position.set(x, BOARD_TOP_Y + 0.08, z);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          boardGroup.add(mesh);

          tileEntries.push({
            laneIdx: li,
            tileIdx: ti,
            mesh,
            topMat,
            lastLit: lit,
            lastSpecial: special,
            lastColor: p.color,
          });

          // 3D miniature special marker sitting slightly off-center at back edge of special tile
          if (special && ti > 0 && ti < FINISH_STEP) {
            const marker = buildSpecialMarker(special);
            marker.position.set(x, TILE_TOP_Y + 0.02, z - 0.56);
            marker.scale.setScalar(0.76);
            boardGroup.add(marker);
            specialMarkers.push(marker);
          }
        }
      }

      // 5. Grand Goal Arch + Golden Trophy
      const spanZ = (count - 1) * LANE_SPACING_Z + 1.56;
      const arch = buildGoalArch(spanZ);
      arch.group.position.set(tileX(FINISH_STEP) + 0.58, BOARD_TOP_Y, 0);
      boardGroup.add(arch.group);
      goalTrophy = arch.trophy;

      rebuildPawns();
    }

    function rebuildPawns() {
      clearGroup(pawnsGroup);
      pawns = [];
      pawnAnims = [];
      const { players: curPlayers } = propsRef.current;
      const count = curPlayers.length;

      for (let i = 0; i < count; i++) {
        const p = curPlayers[i];
        const rig = buildPlayerPawn(p, maxAnisotropy, shadowTex);
        const startX = tileX(p.pos);
        const startZ = laneZ(i, count);
        rig.group.position.set(startX, TILE_TOP_Y, startZ);
        pawnsGroup.add(rig.group);
        pawns.push(rig);
        pawnAnims.push({
          visualX: startX,
          visualZ: startZ,
          hopping: false,
          hopTime: 0,
          hopDuration: 0.42,
          hopStartX: startX,
          hopEndX: startX,
          hopPeak: 1.05,
          shaking: false,
          shakeTime: 0,
          squash: 1,
        });
      }
      syncPlayers();
    }

    function syncPlayers() {
      const { players: curPlayers, turnIndex: activeIdx, screen: curScreen, theme: curTheme, specialTiles: curSpecials } = propsRef.current;
      if (pawns.length !== curPlayers.length) {
        rebuildPawns();
        return;
      }

      // Update pawn visual states (emoji, color, turn halo, shield, combo crown)
      for (let i = 0; i < curPlayers.length; i++) {
        const p = curPlayers[i];
        const rig = pawns[i];
        updatePawnAppearance(rig, p, maxAnisotropy);
        rig.turnRing.visible = curScreen === 'game' && i === activeIdx;

        // If pawn is not currently animating, keep X aligned with player pos
        const anim = pawnAnims[i];
        const targetX = tileX(p.pos);
        const targetZ = laneZ(i, curPlayers.length);
        if (!anim.hopping && Math.abs(anim.visualX - targetX) > 0.05) {
          anim.visualX = targetX;
          rig.group.position.x = targetX;
        }
        anim.visualZ = targetZ;
      }

      // Update lit state on tiles
      for (const entry of tileEntries) {
        const p = curPlayers[entry.laneIdx];
        if (!p) continue;
        const lit = entry.tileIdx <= p.pos;
        const special = curSpecials[entry.tileIdx];
        if (
          entry.lastLit !== lit ||
          entry.lastSpecial !== special ||
          entry.lastColor !== p.color
        ) {
          entry.topMat.map = getTileTex(entry.tileIdx, lit, p.color, special, curTheme);
          entry.topMat.needsUpdate = true;
          entry.lastLit = lit;
          entry.lastSpecial = special;
          entry.lastColor = p.color;
        }
      }
    }

    function computeCameraGoal(preset: CameraPreset) {
      const { players: curPlayers, turnIndex: activeIdx, screen: curScreen } = propsRef.current;
      const count = Math.max(2, curPlayers.length);
      const isMobile = (container?.clientWidth || window.innerWidth) < 760;

      if (curScreen === 'setup') {
        _camGoalTarget.set(0, 0.2, 1.8);
        _camGoalPos.set(-1.8, isMobile ? 14.5 : 10.6, isMobile ? 22.0 : 16.6);
        return;
      }

      if (curScreen === 'over') {
        _camGoalTarget.set(tileX(FINISH_STEP) - 1.5, 1.2, 0.5);
        _camGoalPos.set(tileX(FINISH_STEP) + 2.5, 8.2, 13.5);
        return;
      }

      if (preset === 'top') {
        _camGoalTarget.set(0, 0.2, 1.0);
        _camGoalPos.set(0, isMobile ? 24.5 : 20.5, isMobile ? 9.5 : 7.0);
      } else if (preset === 'follow' && curPlayers[activeIdx]) {
        const p = curPlayers[activeIdx];
        const px = tileX(p.pos);
        const pz = laneZ(activeIdx, count);
        _camGoalTarget.set(px + 1.0, 0.5, pz + 0.8);
        _camGoalPos.set(px - 3.6, 7.6, pz + 11.4);
      } else {
        // Overview isometric tabletop framing with space for bottom dock
        _camGoalTarget.set(0, 0.2, 1.4);
        _camGoalPos.set(-0.6, isMobile ? 14.2 : 11.2, isMobile ? 23.0 : 17.6);
      }
    }

    function triggerCameraPreset(preset: CameraPreset) {
      computeCameraGoal(preset);
      camTransitionActive = true;
    }

    function handleEvent(ev: SceneEvent) {
      const { players: curPlayers } = propsRef.current;
      if (ev.type === 'reset') {
        rebuildBoard();
        return;
      }
      if (ev.type === 'dice') {
        dieObj.visible = true;
        // Map die target top face (+y=1, +x=2, +z=3)
        let rx = 0;
        let rz = 0;
        if (ev.value === 1) {
          rx = 0;
          rz = 0;
        } else if (ev.value === 2) {
          rx = 0;
          rz = Math.PI / 2;
        } else {
          rx = -Math.PI / 2;
          rz = 0;
        }
        dieAnim = {
          active: true,
          time: 0,
          duration: 0.9,
          targetRotX: rx + Math.PI * 4,
          targetRotY: Math.PI * 2,
          targetRotZ: rz + Math.PI * 2,
          holdTime: 1.5,
        };
        return;
      }

      const pIdx = curPlayers.findIndex((p) => p.id === ev.playerId);
      if (pIdx < 0 || !pawns[pIdx]) return;
      const anim = pawnAnims[pIdx];
      const pz = laneZ(pIdx, curPlayers.length);

      if (ev.type === 'hop') {
        anim.hopping = true;
        anim.hopTime = 0;
        const steps = Math.max(1, ev.to - ev.from);
        anim.hopDuration = Math.min(0.85, 0.34 + steps * 0.14);
        anim.hopStartX = tileX(ev.from);
        anim.hopEndX = tileX(ev.to);
        anim.hopPeak = 0.85 + steps * 0.25;
        spawnConfettiBurst(tileX(ev.to), TILE_TOP_Y + 1.1, pz, 18, 0.95);
        spawnRingBurst(tileX(ev.to), TILE_TOP_Y, pz, curPlayers[pIdx].hex);
      } else if (ev.type === 'back') {
        anim.hopping = true;
        anim.hopTime = 0;
        anim.hopDuration = 0.42;
        anim.hopStartX = tileX(ev.from);
        anim.hopEndX = tileX(ev.to);
        anim.hopPeak = 0.55;
        anim.shaking = true;
        anim.shakeTime = 0;
      } else if (ev.type === 'shake') {
        anim.shaking = true;
        anim.shakeTime = 0;
      } else if (ev.type === 'boost') {
        spawnRingBurst(tileX(ev.tile), TILE_TOP_Y, pz, 0xf97316, 0.85);
        spawnConfettiBurst(tileX(ev.tile), TILE_TOP_Y + 0.9, pz, 22, 1.15);
      } else if (ev.type === 'star') {
        spawnRingBurst(tileX(ev.tile), TILE_TOP_Y, pz, 0xfacc15, 0.85);
        spawnConfettiBurst(tileX(ev.tile), TILE_TOP_Y + 1.2, pz, 24, 1.05);
      } else if (ev.type === 'shieldPickup' || ev.type === 'shieldBlock') {
        spawnRingBurst(tileX(ev.tile), TILE_TOP_Y, pz, 0x0ea5e9, 0.8);
      } else if (ev.type === 'combo') {
        spawnRingBurst(tileX(curPlayers[pIdx].pos), TILE_TOP_Y, pz, 0xfacc15, 0.95);
        spawnConfettiBurst(tileX(curPlayers[pIdx].pos), TILE_TOP_Y + 1.4, pz, 26, 1.15);
      } else if (ev.type === 'win') {
        const wx = tileX(FINISH_STEP);
        spawnConfettiBurst(wx, TILE_TOP_Y + 1.8, pz, 60, 1.35);
        spawnConfettiBurst(wx, TILE_TOP_Y + 2.8, 0, 48, 1.4);
        spawnRingBurst(wx, TILE_TOP_Y, pz, 0xfacc15, 1.1);
      }
    }

    // Initialize theme and board
    applyTheme(propsRef.current.theme);
    rebuildBoard();
    computeCameraGoal(propsRef.current.cameraPreset);
    camera.position.copy(_camGoalPos);
    controls.target.copy(_camGoalTarget);
    controls.update();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    apiRef.current = {
      rebuildBoard,
      syncPlayers,
      applyTheme,
      handleEvent,
      triggerCameraPreset,
    };

    // Handle resize
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop with software WebGL pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const { players: curPlayers, turnIndex: activeIdx, screen: curScreen } = propsRef.current;

      // Subtle gentle camera sway on setup screen if user isn't dragging
      if (camTransitionActive) {
        const lambda = isSoftwareGl ? 10 : 5.2;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, lambda, dt);
        if (
          camera.position.distanceTo(_camGoalPos) < 0.04 &&
          controls.target.distanceTo(_camGoalTarget) < 0.04
        ) {
          camTransitionActive = false;
        }
      }
      controls.update();

      // Rotate goal trophy gently
      if (goalTrophy) {
        goalTrophy.rotation.y = elapsed * 0.9;
        goalTrophy.position.y = 2.94 + Math.sin(elapsed * 2.2) * 0.06;
      }

      // Gently animate special tile markers
      for (let i = 0; i < specialMarkers.length; i++) {
        const m = specialMarkers[i];
        m.rotation.y = Math.sin(elapsed * 1.6 + i) * 0.55;
        m.position.y = TILE_TOP_Y + 0.02 + Math.sin(elapsed * 2.6 + i) * 0.06;
      }

      // Drift ambient clouds & circle paper airplanes
      for (const c of clouds) {
        c.group.position.x = c.baseX + Math.sin(elapsed * c.speed + c.phase) * 2.4;
      }
      for (const pl of planes) {
        const a = elapsed * pl.speed + pl.phase;
        pl.group.position.set(
          Math.cos(a) * pl.radius,
          pl.height + Math.sin(elapsed * 1.8 + pl.phase) * 0.45,
          Math.sin(a) * (pl.radius * 0.65) - 3.0,
        );
        const dir = pl.speed > 0 ? 1 : -1;
        pl.group.rotation.y = Math.atan2(
          -Math.sin(a) * dir * pl.radius,
          Math.cos(a) * dir * pl.radius * 0.65,
        );
        pl.group.rotation.z = dir * 0.24;
      }

      // Animate player figurines
      for (let i = 0; i < pawns.length && i < curPlayers.length; i++) {
        const rig = pawns[i];
        const anim = pawnAnims[i];
        const isActive = curScreen === 'game' && i === activeIdx;

        // Spin propeller faster when active or hopping
        rig.propeller.rotation.y += dt * (anim.hopping ? 22 : isActive ? 9 : 2.8);

        if (rig.turnRing.visible) {
          const s = 1 + Math.sin(elapsed * 4.2) * 0.06;
          rig.turnRing.scale.setScalar(s);
        }
        if (rig.crown.visible) {
          rig.crown.rotation.y = elapsed * 1.8;
        }
        if (rig.shieldDome.visible) {
          rig.shieldDome.rotation.y = -elapsed * 0.9;
        }

        let py = TILE_TOP_Y;
        let offsetX = 0;
        let rotZ = 0;
        let scaleXZ = 1;
        let scaleY = 1;

        if (anim.hopping) {
          anim.hopTime += dt;
          const u = Math.min(1, anim.hopTime / anim.hopDuration);
          const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          anim.visualX = THREE.MathUtils.lerp(anim.hopStartX, anim.hopEndX, ease);
          py = TILE_TOP_Y + Math.sin(u * Math.PI) * anim.hopPeak;
          // Subtle stretch in air
          scaleY = 1 + Math.sin(u * Math.PI) * 0.16;
          scaleXZ = 1 / Math.sqrt(scaleY);
          if (u >= 1) {
            anim.hopping = false;
            anim.squash = 0.78;
          }
        } else if (isActive) {
          py = TILE_TOP_Y + Math.abs(Math.sin(elapsed * 3.1)) * 0.1;
        }

        if (anim.shaking) {
          anim.shakeTime += dt;
          const u = anim.shakeTime / 0.5;
          if (u >= 1) {
            anim.shaking = false;
          } else {
            const decay = 1 - u;
            offsetX = Math.sin(u * Math.PI * 6) * 0.24 * decay;
            rotZ = Math.sin(u * Math.PI * 6) * 0.22 * decay;
          }
        }

        // Landing squash recovery
        anim.squash = THREE.MathUtils.damp(anim.squash, 1, 14, dt);
        if (!anim.hopping) {
          scaleY = anim.squash;
          scaleXZ = 1 / Math.sqrt(Math.max(0.5, anim.squash));
        }

        rig.group.position.set(anim.visualX + offsetX, py, anim.visualZ);
        rig.body.rotation.z = rotZ;
        rig.body.scale.set(scaleXZ, scaleY, scaleXZ);
      }

      // Animate 3D center die
      if (dieObj.visible) {
        if (dieAnim.active) {
          dieAnim.time += dt;
          const u = Math.min(1, dieAnim.time / dieAnim.duration);
          const ease = 1 - Math.pow(1 - u, 3);
          dieObj.position.y = 1.65 + Math.sin(u * Math.PI) * 3.1;
          dieObj.rotation.set(
            dieAnim.targetRotX * ease,
            dieAnim.targetRotY * ease,
            dieAnim.targetRotZ * ease,
          );
          if (u >= 1) {
            dieAnim.active = false;
          }
        } else {
          dieAnim.holdTime -= dt;
          dieObj.position.y = 1.65 + Math.sin(elapsed * 3.5) * 0.08;
          if (dieAnim.holdTime <= 0) {
            dieObj.visible = false;
          }
        }
      }

      // Update 3D confetti particles
      let confettiDirty = false;
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const p = particles[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          confettiMesh.setMatrixAt(i, _dummy.matrix);
          confettiDirty = true;
          continue;
        }
        p.vy -= 9.5 * dt;
        p.vx *= 0.99;
        p.vz *= 0.99;
        p.px += p.vx * dt;
        p.py += p.vy * dt;
        p.pz += p.vz * dt;
        if (p.py < BOARD_TOP_Y + 0.06) {
          p.py = BOARD_TOP_Y + 0.06;
          p.vy *= -0.35;
          p.vx *= 0.7;
          p.vz *= 0.7;
        }
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;
        const fade = p.life > p.maxLife * 0.7 ? 1 - (p.life - p.maxLife * 0.7) / (p.maxLife * 0.3) : 1;
        _dummy.position.set(p.px, p.py, p.pz);
        _dummy.rotation.set(p.rx, p.ry, p.rz);
        _dummy.scale.setScalar(p.scale * Math.max(0.01, fade));
        _dummy.updateMatrix();
        confettiMesh.setMatrixAt(i, _dummy.matrix);
        confettiDirty = true;
      }
      if (confettiDirty) {
        confettiMesh.instanceMatrix.needsUpdate = true;
      }

      // Update expanding shockwave rings
      for (const r of ringPool) {
        if (!r.active) continue;
        r.life += dt;
        const u = Math.min(1, r.life / r.maxLife);
        r.mesh.scale.setScalar(0.5 + u * 2.4);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.85;
        if (u >= 1) {
          r.active = false;
          r.mesh.visible = false;
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      tileTextureCache.forEach((tex) => tex.dispose());
      shadowTex.dispose();
      envRT.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      apiRef.current = null;
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#eaf0f6] text-slate-700">
        <div className="max-w-sm rounded-2xl bg-white p-6 text-center shadow-lg">
          <p className="text-lg font-bold">当前环境暂不支持 3D 视图</p>
          <p className="mt-2 text-sm text-slate-500">请使用支持 WebGL 的现代浏览器以体验完整立体效果。</p>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="h-full w-full" />;
};
