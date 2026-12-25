import * as THREE from 'three';
import { PlayerState, SpecialTileType } from '../types';
import {
  createContactShadowTexture,
  createDieFaceTexture,
  createEmojiMedallionTexture,
} from './textures';

export interface PawnRig {
  group: THREE.Group;
  body: THREE.Group;
  propeller: THREE.Group;
  turnRing: THREE.Mesh;
  shieldDome: THREE.Mesh;
  crown: THREE.Group;
  faceFrontMat: THREE.MeshStandardMaterial;
  faceBackMat: THREE.MeshStandardMaterial;
  bodyMat: THREE.MeshPhysicalMaterial;
  wingMat: THREE.MeshStandardMaterial;
  lastEmoji: string;
  lastColor: string;
}

export function buildBrassMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    metalness: 0.9,
    roughness: 0.24,
  });
}

export function buildPlayerPawn(
  player: PlayerState,
  anisotropy: number,
  shadowTex: THREE.CanvasTexture,
): PawnRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const brassMat = buildBrassMaterial();
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    roughness: 0.42,
    metalness: 0.05,
  });
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: player.hex,
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: player.accentHex,
    roughness: 0.46,
    metalness: 0.12,
  });

  // 1. Soft contact shadow directly underneath
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  group.add(shadowPlane);

  // 2. Active-turn golden halo ring
  const turnRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.59, 40),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
      roughness: 0.3,
      metalness: 0.4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  turnRing.rotation.x = -Math.PI / 2;
  turnRing.position.y = 0.03;
  turnRing.visible = false;
  group.add(turnRing);

  // 3. Weighted beveled pedestal base (LatheGeometry)
  const baseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.44, 0.06),
    new THREE.Vector2(0.39, 0.15),
    new THREE.Vector2(0.34, 0.19),
    new THREE.Vector2(0.0, 0.19),
  ];
  const baseGeo = new THREE.LatheGeometry(baseProfile, 32);
  const baseMesh = new THREE.Mesh(baseGeo, brassMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  body.add(baseMesh);

  // 4. Sculpted glossy aviator hull body (LatheGeometry)
  const hullProfile = [
    new THREE.Vector2(0.0, 0.18),
    new THREE.Vector2(0.32, 0.18),
    new THREE.Vector2(0.28, 0.36),
    new THREE.Vector2(0.2, 0.58),
    new THREE.Vector2(0.16, 0.72),
    new THREE.Vector2(0.23, 0.76),
    new THREE.Vector2(0.0, 0.76),
  ];
  const hullMesh = new THREE.Mesh(new THREE.LatheGeometry(hullProfile, 32), bodyMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  body.add(hullMesh);

  // 5. Cream aviator collar ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.045, 14, 28), creamMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.72;
  collar.castShadow = true;
  body.add(collar);

  // 6. Beveled miniature aviation wings (ExtrudeGeometry)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, -0.07);
  wingShape.lineTo(0.42, -0.02);
  wingShape.quadraticCurveTo(0.5, 0.03, 0.42, 0.11);
  wingShape.lineTo(0, 0.08);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  wingGeo.center();

  const wingLeft = new THREE.Mesh(wingGeo, wingMat);
  wingLeft.rotation.x = Math.PI / 2 - 0.15;
  wingLeft.rotation.z = Math.PI;
  wingLeft.position.set(-0.33, 0.48, -0.02);
  wingLeft.castShadow = true;
  body.add(wingLeft);

  const wingRight = new THREE.Mesh(wingGeo, wingMat);
  wingRight.rotation.x = Math.PI / 2 - 0.15;
  wingRight.position.set(0.33, 0.48, -0.02);
  wingRight.castShadow = true;
  body.add(wingRight);

  // 7. Double-sided beveled head medallion displaying crisp player emoji
  const medallionHousing = new THREE.Group();
  medallionHousing.position.y = 1.07;
  body.add(medallionHousing);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.13, 32), brassMat);
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = true;
  rim.receiveShadow = true;
  medallionHousing.add(rim);

  const faceTex = createEmojiMedallionTexture(player.emoji, player.color, anisotropy);
  const faceFrontMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.34,
    metalness: 0.04,
  });
  const faceBackMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.34,
    metalness: 0.04,
  });

  const faceDiscGeo = new THREE.CircleGeometry(0.32, 32);
  const faceFront = new THREE.Mesh(faceDiscGeo, faceFrontMat);
  faceFront.position.z = 0.068;
  medallionHousing.add(faceFront);

  const faceBack = new THREE.Mesh(faceDiscGeo, faceBackMat);
  faceBack.rotation.y = Math.PI;
  faceBack.position.z = -0.068;
  medallionHousing.add(faceBack);

  // 8. Miniature spinning brass propeller on helmet cap
  const propeller = new THREE.Group();
  propeller.position.y = 1.46;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.09, 12), brassMat);
  stem.position.y = -0.03;
  propeller.add(stem);

  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), brassMat);
  propeller.add(hub);

  const bladeGeo = new THREE.BoxGeometry(0.42, 0.018, 0.065);
  const blade1 = new THREE.Mesh(bladeGeo, creamMat);
  blade1.castShadow = true;
  propeller.add(blade1);
  body.add(propeller);

  // 9. Golden combo crown (shown on streak >= 2)
  const crown = new THREE.Group();
  crown.position.y = 1.66;
  crown.visible = false;
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.1, 16), brassMat);
  crown.add(crownBand);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 8), brassMat);
    spike.position.set(Math.cos(a) * 0.145, 0.09, Math.sin(a) * 0.145);
    crown.add(spike);
  }
  body.add(crown);

  // 10. Translucent energy shield dome (shown when hasShield)
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.76, 24, 18),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.26,
      roughness: 0.12,
      metalness: 0.1,
      depthWrite: false,
    }),
  );
  shieldDome.position.y = 0.8;
  shieldDome.renderOrder = 4;
  shieldDome.visible = false;
  group.add(shieldDome);

  return {
    group,
    body,
    propeller,
    turnRing,
    shieldDome,
    crown,
    faceFrontMat,
    faceBackMat,
    bodyMat,
    wingMat,
    lastEmoji: player.emoji,
    lastColor: player.color,
  };
}

export function updatePawnAppearance(
  rig: PawnRig,
  player: PlayerState,
  anisotropy: number,
): void {
  if (rig.lastEmoji !== player.emoji || rig.lastColor !== player.color) {
    const oldMap = rig.faceFrontMat.map;
    const nextTex = createEmojiMedallionTexture(player.emoji, player.color, anisotropy);
    rig.faceFrontMat.map = nextTex;
    rig.faceBackMat.map = nextTex;
    rig.faceFrontMat.needsUpdate = true;
    rig.faceBackMat.needsUpdate = true;
    if (oldMap) oldMap.dispose();
    rig.bodyMat.color.setHex(player.hex);
    rig.wingMat.color.setHex(player.accentHex);
    rig.lastEmoji = player.emoji;
    rig.lastColor = player.color;
  }
  rig.shieldDome.visible = player.hasShield;
  rig.crown.visible = player.streak >= 2;
}

export function buildSpecialMarker(type: SpecialTileType): THREE.Group {
  const g = new THREE.Group();
  const brassMat = buildBrassMaterial();

  if (type === 'star') {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.22 : 0.095;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    starGeo.center();
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      metalness: 0.72,
      roughness: 0.24,
    });
    const mesh = new THREE.Mesh(starGeo, starMat);
    mesh.position.y = 0.42;
    mesh.castShadow = true;
    g.add(mesh);
  } else if (type === 'shield') {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.24);
    shape.lineTo(0.18, 0.14);
    shape.lineTo(0.15, -0.06);
    shape.quadraticCurveTo(0.08, -0.18, 0, -0.24);
    shape.quadraticCurveTo(-0.08, -0.18, -0.15, -0.06);
    shape.lineTo(-0.18, 0.14);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    geo.center();
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.22,
      metalness: 0.35,
      clearcoat: 0.8,
    });
    const shield = new THREE.Mesh(geo, mat);
    shield.position.y = 0.42;
    shield.castShadow = true;
    g.add(shield);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 10, 20), brassMat);
    rim.position.set(0, 0.43, 0.05);
    g.add(rim);
  } else {
    // Turbo boost arrow marker
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(-0.15, -0.12);
    arrowShape.lineTo(0.0, 0.14);
    arrowShape.lineTo(0.15, -0.12);
    arrowShape.lineTo(0.06, -0.12);
    arrowShape.lineTo(0.0, -0.02);
    arrowShape.lineTo(-0.06, -0.12);
    arrowShape.closePath();

    const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 1,
    });
    arrowGeo.center();

    const boostMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.25,
    });
    const a1 = new THREE.Mesh(arrowGeo, boostMat);
    a1.position.set(-0.08, 0.36, 0);
    a1.rotation.z = -Math.PI / 2;
    a1.castShadow = true;
    g.add(a1);

    const a2 = new THREE.Mesh(arrowGeo, boostMat);
    a2.position.set(0.1, 0.36, 0);
    a2.rotation.z = -Math.PI / 2;
    a2.castShadow = true;
    g.add(a2);
  }

  return g;
}

export function buildGoalArch(spanZ: number): { group: THREE.Group; trophy: THREE.Group } {
  const group = new THREE.Group();
  const brassMat = buildBrassMaterial();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.45, metalness: 0.05 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.12 });
  const half = spanZ / 2 + 0.55;

  const archH = 2.7;

  // Left & Right columns
  for (const side of [-1, 1]) {
    const colGroup = new THREE.Group();
    colGroup.position.z = side * half;

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.24, 16), darkMat);
    plinth.position.y = 0.12;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    colGroup.add(plinth);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, archH, 16), brassMat);
    pillar.position.y = archH / 2 + 0.12;
    pillar.castShadow = true;
    colGroup.add(pillar);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), brassMat);
    finial.position.y = archH + 0.26;
    finial.castShadow = true;
    colGroup.add(finial);

    // Checkered pennant flag
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8), brassMat);
    pole.position.set(0, archH + 0.65, 0);
    colGroup.add(pole);

    const flagMat = new THREE.MeshStandardMaterial({
      color: side === -1 ? 0xe5484d : 0x2b6cb0,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    const flagShape = new THREE.Shape();
    flagShape.moveTo(0, 0);
    flagShape.lineTo(0.65, -0.16);
    flagShape.lineTo(0, -0.34);
    flagShape.closePath();
    const flag = new THREE.Mesh(new THREE.ShapeGeometry(flagShape), flagMat);
    flag.position.set(0, archH + 1.05, 0);
    colGroup.add(flag);

    group.add(colGroup);
  }

  // Checkered overhead banner beam
  const segCount = 10;
  const beamLen = half * 2;
  const segLen = beamLen / segCount;
  for (let i = 0; i < segCount; i++) {
    const z = -half + segLen * (i + 0.5);
    const topBlk = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.2, segLen - 0.01),
      i % 2 === 0 ? whiteMat : darkMat,
    );
    topBlk.position.set(0, archH + 0.12, z);
    topBlk.castShadow = true;
    group.add(topBlk);

    const botBlk = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.2, segLen - 0.01),
      i % 2 === 1 ? whiteMat : darkMat,
    );
    botBlk.position.set(0, archH - 0.08, z);
    botBlk.castShadow = true;
    group.add(botBlk);
  }

  // Central Golden Trophy Cup on top of the arch
  const trophy = new THREE.Group();
  trophy.position.set(0, archH + 0.24, 0);

  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.31, 0.16, 20), darkMat);
  tBase.position.y = 0.08;
  tBase.castShadow = true;
  trophy.add(tBase);

  const tProfile = [
    new THREE.Vector2(0.0, 0.16),
    new THREE.Vector2(0.18, 0.16),
    new THREE.Vector2(0.09, 0.28),
    new THREE.Vector2(0.08, 0.42),
    new THREE.Vector2(0.22, 0.52),
    new THREE.Vector2(0.32, 0.78),
    new THREE.Vector2(0.34, 0.9),
    new THREE.Vector2(0.28, 0.9),
    new THREE.Vector2(0.25, 0.62),
    new THREE.Vector2(0.0, 0.52),
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(tProfile, 28), brassMat);
  cup.castShadow = true;
  trophy.add(cup);

  for (const s of [-1, 1]) {
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.032, 10, 20, Math.PI * 1.1),
      brassMat,
    );
    handle.position.set(0, 0.7, s * 0.28);
    handle.rotation.y = Math.PI / 2;
    handle.rotation.z = s === 1 ? -Math.PI * 0.55 : Math.PI * 0.45;
    trophy.add(handle);
  }

  group.add(trophy);
  return { group, trophy };
}

export function buildCenterDie(anisotropy: number): THREE.Group {
  const die = new THREE.Group();
  const face1 = new THREE.MeshStandardMaterial({ map: createDieFaceTexture(1, anisotropy), roughness: 0.35, metalness: 0.05 });
  const face2 = new THREE.MeshStandardMaterial({ map: createDieFaceTexture(2, anisotropy), roughness: 0.35, metalness: 0.05 });
  const face3 = new THREE.MeshStandardMaterial({ map: createDieFaceTexture(3, anisotropy), roughness: 0.35, metalness: 0.05 });

  // BoxGeometry face order: +x, -x, +y, -y, +z, -z
  // Map opposite faces to same value (1, 2, 3) so tumbling cleanly lands on 1..3
  const mats = [face2, face2, face1, face1, face3, face3];
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), mats);
  core.castShadow = true;
  core.receiveShadow = true;
  die.add(core);
  return die;
}

export function buildPaperPlane(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.65,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const bodyGeo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    // Right wing
    0, 0, 0.55,
    0.45, 0.06, -0.38,
    0, 0.02, -0.26,
    // Left wing
    0, 0, 0.55,
    0, 0.02, -0.26,
    -0.45, 0.06, -0.38,
    // Keel right
    0, 0, 0.55,
    0, 0.02, -0.26,
    0, -0.18, -0.28,
  ]);
  bodyGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  bodyGeo.computeVertexNormals();
  const mesh = new THREE.Mesh(bodyGeo, mat);
  mesh.castShadow = true;
  g.add(mesh);
  return g;
}

export function buildCloudCluster(isSunset: boolean): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: isSunset ? 0xf6c1a2 : 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
  });
  const puffs: Array<[number, number, number, number]> = [
    [0, 0, 0, 1.05],
    [-0.85, -0.15, 0.1, 0.78],
    [0.88, -0.18, -0.05, 0.82],
    [0.2, 0.35, -0.2, 0.72],
    [-0.35, -0.22, -0.35, 0.65],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), mat);
    m.position.set(x, y, z);
    m.scale.set(1.15, 0.72, 0.95);
    g.add(m);
  }
  return g;
}

export function createShadowTexHelper(): THREE.CanvasTexture {
  return createContactShadowTexture();
}
