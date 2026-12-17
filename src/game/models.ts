import * as THREE from 'three';
import type { EnemyKind, PickupKind } from './types';

export interface FighterRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  scarf?: THREE.Mesh;
  core?: THREE.Mesh;
  auraRing?: THREE.Mesh;
  shield?: THREE.Mesh;
  slashArc: THREE.Mesh;
  telegraph: THREE.Mesh;
  shadow: THREE.Mesh;
  accentColor: number;
  baseScale: number;
  flashMaterials: THREE.MeshStandardMaterial[];
}

export type RigPose =
  | 'idle'
  | 'run'
  | 'jump'
  | 'jab1'
  | 'jab2'
  | 'finisher'
  | 'jumpkick'
  | 'uppercut'
  | 'dashstrike'
  | 'parry'
  | 'parry_counter'
  | 'overdrive'
  | 'hurt'
  | 'stagger'
  | 'down'
  | 'enemy_windup'
  | 'enemy_attack'
  | 'shoot';

function mat(
  color: number,
  emissive = 0x000000,
  emissiveIntensity = 0,
  metalness = 0.45,
  roughness = 0.35
) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    metalness,
    roughness,
  });
}

function createSlashArc(color: number, radius = 1.25): THREE.Mesh {
  const geom = new THREE.RingGeometry(radius * 0.55, radius, 20, 1, -Math.PI * 0.55, Math.PI * 1.1);
  const material = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.set(0.4, 1.1, 0.15);
  return mesh;
}

function createTelegraphMesh(): THREE.Mesh {
  const geom = new THREE.OctahedronGeometry(0.28, 0);
  const material = new THREE.MeshBasicMaterial({
    color: 0xff2244,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.set(0.2, 2.25, 0);
  return mesh;
}

export function createFighterRig(kind: 'player' | EnemyKind): FighterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const reg = (m: THREE.MeshStandardMaterial) => {
    flashMaterials.push(m);
    return m;
  };

  let primary = 0x1d4ed8;
  let secondary = 0x0f172a;
  let accent = 0x00f0ff;
  let visorColor = 0x38f9d7;
  let scale = 1.0;

  if (kind === 'ninja') {
    primary = 0x141522;
    secondary = 0x090910;
    accent = 0xff2a55;
    visorColor = 0xff2244;
    scale = 0.96;
  } else if (kind === 'robot') {
    primary = 0x64748b;
    secondary = 0x1e293b;
    accent = 0xff3b30;
    visorColor = 0xff3b30;
    scale = 1.32;
  } else if (kind === 'gunner') {
    primary = 0x4c1d95;
    secondary = 0x17142b;
    accent = 0xd946ef;
    visorColor = 0x00f0ff;
    scale = 0.98;
  } else if (kind === 'shield') {
    primary = 0x1e3a5f;
    secondary = 0x0f172a;
    accent = 0xf59e0b;
    visorColor = 0xfacc15;
    scale = 1.12;
  } else if (kind === 'boss_shogun_ninja') {
    primary = 0x1f0b24;
    secondary = 0x09050e;
    accent = 0xff2a9d;
    visorColor = 0xfacc15;
    scale = 1.3;
  } else if (kind === 'boss_titan') {
    primary = 0x475569;
    secondary = 0x0f172a;
    accent = 0xff3b30;
    visorColor = 0xff5500;
    scale = 1.72;
  } else if (kind === 'boss_overlord') {
    primary = 0x1e1036;
    secondary = 0x080412;
    accent = 0xfacc15;
    visorColor = 0xff2a9d;
    scale = 1.48;
  }

  const mPrimary = reg(mat(primary, 0x000000, 0, 0.55, 0.3));
  const mSecondary = reg(mat(secondary, 0x000000, 0, 0.4, 0.45));
  const mAccent = reg(mat(accent, accent, 1.4, 0.3, 0.2));
  const mVisor = mat(visorColor, visorColor, 2.2, 0.2, 0.1);
  const mWhiteTrim = reg(mat(0xe2e8f0, 0x93c5fd, 0.35, 0.6, 0.25));

  const torso = new THREE.Group();
  torso.position.set(0, 1.05, 0);
  body.add(torso);

  // Chest armor / jacket
  const chestW = kind === 'robot' || kind === 'boss_titan' ? 0.68 : 0.48;
  const chestH = kind === 'robot' || kind === 'boss_titan' ? 0.68 : 0.6;
  const chestD = kind === 'robot' || kind === 'boss_titan' ? 0.46 : 0.3;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(chestW, chestH, chestD), mPrimary);
  chest.position.y = 0.24;
  chest.castShadow = true;
  torso.add(chest);

  // Waist / belt with neon buckle
  const waist = new THREE.Mesh(new THREE.BoxGeometry(chestW * 0.85, 0.16, chestD * 0.92), mSecondary);
  waist.position.y = -0.06;
  torso.add(waist);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, chestD + 0.04), mAccent);
  buckle.position.y = -0.06;
  torso.add(buckle);

  // Neon spine / chest trim
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(chestW + 0.03, 0.08, chestD + 0.03),
    kind === 'player' ? mWhiteTrim : mAccent
  );
  trim.position.y = 0.42;
  torso.add(trim);

  // Shoulder pauldrons
  for (const side of [-1, 1]) {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.2, chestD * 1.1),
      kind === 'player' ? mWhiteTrim : mSecondary
    );
    pad.position.set(side * (chestW * 0.5 + 0.08), 0.44, 0);
    torso.add(pad);
    const padGlow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, chestD * 1.14), mAccent);
    padGlow.position.set(side * (chestW * 0.5 + 0.08), 0.52, 0);
    torso.add(padGlow);
  }

  // Head + glowing cyber visor
  const head = new THREE.Group();
  head.position.set(0, 0.66, 0);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), mSecondary);
  skull.position.y = 0.16;
  skull.castShadow = true;
  head.add(skull);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.35), mVisor);
  visor.position.set(0.06, 0.18, 0);
  head.add(visor);

  // Player hair spikes / Boss samurai crest
  if (kind === 'player') {
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 5), mPrimary);
    crest.position.set(-0.04, 0.38, 0);
    crest.rotation.z = 0.4;
    head.add(crest);
  } else if (kind === 'boss_overlord' || kind === 'boss_shogun_ninja') {
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.06), mAccent);
      horn.position.set(0.05, 0.44, side * 0.14);
      horn.rotation.x = side * 0.42;
      horn.rotation.z = -0.25;
      head.add(horn);
    }
  }

  // Flowing cyber scarf for player & ninjas
  let scarf: THREE.Mesh | undefined;
  if (kind === 'player' || kind === 'ninja' || kind === 'boss_shogun_ninja' || kind === 'boss_overlord') {
    scarf = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.1, 0.18),
      mat(accent, accent, 1.1, 0.2, 0.4)
    );
    scarf.position.set(-0.34, 0.52, 0);
    torso.add(scarf);
  }

  // Reactor core for robots & Titan boss
  let core: THREE.Mesh | undefined;
  if (kind === 'robot' || kind === 'boss_titan') {
    core = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 14, 14),
      mat(0xff3b30, 0xff2200, 2.4, 0.2, 0.1)
    );
    core.position.set(0.24, 0.26, 0);
    torso.add(core);
  }

  // Floating neon halo ring for final boss
  let auraRing: THREE.Mesh | undefined;
  if (kind === 'boss_overlord') {
    auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.04, 10, 32),
      mat(0xfacc15, 0xff2a9d, 2.2, 0.2, 0.1)
    );
    auraRing.position.set(-0.22, 0.45, 0);
    auraRing.rotation.y = Math.PI * 0.5;
    torso.add(auraRing);
  }

  // Arms
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(0, 0.44, side * (chestD * 0.5 + 0.12));
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.16), mPrimary);
    upper.position.y = -0.15;
    upper.castShadow = true;
    arm.add(upper);
    const gaunt = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.3, 0.18),
      kind === 'player' ? mAccent : mSecondary
    );
    gaunt.position.y = -0.44;
    gaunt.castShadow = true;
    arm.add(gaunt);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Weapons per enemy kind
  if (kind === 'ninja' || kind === 'boss_shogun_ninja' || kind === 'boss_overlord') {
    const bladeLen = kind === 'boss_overlord' ? 1.55 : kind === 'boss_shogun_ninja' ? 1.25 : 0.95;
    const makeKatana = (targetArm: THREE.Group) => {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, bladeLen, 0.08),
        mat(0xffffff, accent, 2.4, 0.7, 0.1)
      );
      blade.position.set(0.32, -0.52, 0);
      blade.rotation.z = Math.PI * 0.45;
      targetArm.add(blade);
    };
    makeKatana(rightArm);
    if (kind === 'boss_shogun_ninja') makeKatana(leftArm);
  } else if (kind === 'gunner') {
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.12), mSecondary);
    gun.position.set(0.22, -0.5, 0);
    rightArm.add(gun);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.06), mAccent);
    barrel.position.set(0.45, -0.48, 0);
    rightArm.add(barrel);
  }

  let shield: THREE.Mesh | undefined;
  if (kind === 'shield') {
    shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 1.35, 0.85),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.2,
        transparent: true,
        opacity: 0.72,
        roughness: 0.1,
        metalness: 0.2,
      })
    );
    shield.position.set(0.36, -0.25, 0);
    leftArm.add(shield);
  }

  // Legs
  const makeLeg = (side: number) => {
    const leg = new THREE.Group();
    leg.position.set(0, 0.92, side * 0.13);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.46, 0.2), mSecondary);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.19), mPrimary);
    shin.position.y = -0.66;
    shin.castShadow = true;
    leg.add(shin);
    const bootGlow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.21), mAccent);
    bootGlow.position.set(0.05, -0.86, 0);
    leg.add(bootGlow);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  body.scale.setScalar(scale);

  // Ground contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.58 * scale, 20),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI * 0.5;
  shadow.position.y = 0.02;
  root.add(shadow);

  const slashArc = createSlashArc(accent, 1.2 * scale);
  body.add(slashArc);

  const telegraph = createTelegraphMesh();
  telegraph.position.y = 2.15 * scale;
  root.add(telegraph);

  return {
    root,
    body,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    scarf,
    core,
    auraRing,
    shield,
    slashArc,
    telegraph,
    shadow,
    accentColor: accent,
    baseScale: scale,
    flashMaterials,
  };
}

export function animateFighterRig(
  rig: FighterRig,
  pose: RigPose,
  poseProgress: number,
  time: number,
  facing: number,
  heightY: number
) {
  // Orient body left or right smoothly
  rig.body.scale.set(rig.baseScale, rig.baseScale, rig.baseScale);
  rig.body.rotation.y = facing >= 0 ? 0 : Math.PI;
  rig.body.position.y = heightY;

  // Ground shadow shrinks slightly with height
  const shadowScale = Math.max(0.45, 1 - heightY * 0.12);
  rig.shadow.scale.setScalar(shadowScale);

  // Reset rotations
  rig.torso.rotation.set(0, 0, 0);
  rig.torso.position.y = 1.05;
  rig.leftArm.rotation.set(0, 0, 0);
  rig.rightArm.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);

  const slashMat = rig.slashArc.material as THREE.MeshBasicMaterial;
  slashMat.opacity = 0;

  if (rig.scarf) {
    rig.scarf.rotation.z = Math.sin(time * 9) * 0.18 - 0.12;
    rig.scarf.rotation.y = Math.cos(time * 7) * 0.15;
  }
  if (rig.auraRing) {
    rig.auraRing.rotation.z = time * 2.4;
  }

  switch (pose) {
    case 'idle': {
      const bob = Math.sin(time * 4.5) * 0.04;
      rig.torso.position.y = 1.05 + bob;
      rig.leftArm.rotation.z = 0.55;
      rig.rightArm.rotation.z = 0.78;
      rig.leftLeg.rotation.z = -0.14;
      rig.rightLeg.rotation.z = 0.14;
      break;
    }
    case 'run': {
      const s = Math.sin(time * 15);
      rig.torso.rotation.z = -0.22;
      rig.torso.position.y = 1.04 + Math.abs(s) * 0.07;
      rig.leftLeg.rotation.z = s * 0.75;
      rig.rightLeg.rotation.z = -s * 0.75;
      rig.leftArm.rotation.z = -s * 0.68 + 0.2;
      rig.rightArm.rotation.z = s * 0.68 + 0.2;
      break;
    }
    case 'jump': {
      rig.torso.rotation.z = -0.15;
      rig.leftLeg.rotation.z = 0.45;
      rig.rightLeg.rotation.z = -0.55;
      rig.leftArm.rotation.z = 0.9;
      rig.rightArm.rotation.z = 1.2;
      break;
    }
    case 'jab1': {
      const p = Math.sin(poseProgress * Math.PI);
      rig.torso.rotation.y = -0.4 * p;
      rig.rightArm.rotation.z = 1.55 * p + 0.3;
      rig.leftArm.rotation.z = -0.35;
      slashMat.opacity = p * 0.85;
      rig.slashArc.rotation.set(0, 0, -0.3 + poseProgress * 1.4);
      break;
    }
    case 'jab2': {
      const p = Math.sin(poseProgress * Math.PI);
      rig.torso.rotation.y = 0.55 * p;
      rig.leftArm.rotation.z = 1.7 * p + 0.3;
      rig.rightArm.rotation.z = -0.5;
      slashMat.opacity = p * 0.9;
      rig.slashArc.rotation.set(0.3, 0, 0.5 - poseProgress * 1.6);
      break;
    }
    case 'finisher': {
      const p = Math.sin(poseProgress * Math.PI);
      rig.torso.rotation.y = poseProgress * Math.PI * 2;
      rig.torso.rotation.z = -0.35 * p;
      rig.rightLeg.rotation.z = 1.55 * p;
      rig.leftLeg.rotation.z = -0.35 * p;
      slashMat.opacity = p * 0.95;
      rig.slashArc.rotation.set(Math.PI * 0.45, 0, poseProgress * Math.PI * 2);
      break;
    }
    case 'jumpkick': {
      rig.torso.rotation.z = 0.45;
      rig.rightLeg.rotation.z = 1.45;
      rig.leftLeg.rotation.z = -0.7;
      rig.leftArm.rotation.z = -0.6;
      rig.rightArm.rotation.z = 0.8;
      slashMat.opacity = 0.75;
      rig.slashArc.rotation.set(0, 0, -0.4);
      break;
    }
    case 'uppercut': {
      const p = Math.sin(poseProgress * Math.PI);
      rig.torso.rotation.z = 0.25 * p;
      rig.torso.rotation.y = -0.6 * p;
      rig.rightArm.rotation.z = 2.8 * p;
      rig.leftArm.rotation.z = -0.6;
      rig.rightLeg.rotation.z = -0.3;
      slashMat.opacity = p * 0.95;
      rig.slashArc.rotation.set(0, 0.2, -0.9 + poseProgress * 2.1);
      break;
    }
    case 'dashstrike': {
      rig.torso.rotation.z = -0.65;
      rig.rightArm.rotation.z = 1.65;
      rig.leftArm.rotation.z = -0.9;
      rig.leftLeg.rotation.z = -0.6;
      rig.rightLeg.rotation.z = 0.55;
      slashMat.opacity = 0.9;
      rig.slashArc.rotation.set(Math.PI * 0.45, 0, 0);
      break;
    }
    case 'parry': {
      rig.torso.rotation.z = 0.12;
      rig.leftArm.rotation.z = 1.25;
      rig.rightArm.rotation.z = 1.35;
      rig.leftLeg.rotation.z = -0.25;
      rig.rightLeg.rotation.z = 0.35;
      break;
    }
    case 'parry_counter': {
      const p = Math.sin(poseProgress * Math.PI);
      rig.torso.rotation.y = -0.8 * p;
      rig.rightArm.rotation.z = 2.1 * p;
      rig.leftArm.rotation.z = 1.5 * p;
      slashMat.opacity = p;
      rig.slashArc.rotation.set(0.2, 0, -0.7 + poseProgress * 2.5);
      break;
    }
    case 'overdrive': {
      rig.torso.rotation.y = poseProgress * Math.PI * 6;
      rig.leftArm.rotation.z = 1.6;
      rig.rightArm.rotation.z = 1.6;
      slashMat.opacity = 1;
      rig.slashArc.rotation.set(Math.PI * 0.5, 0, poseProgress * Math.PI * 8);
      break;
    }
    case 'hurt': {
      rig.torso.rotation.z = 0.45;
      rig.leftArm.rotation.z = -0.5;
      rig.rightArm.rotation.z = -0.4;
      break;
    }
    case 'stagger': {
      const wobble = Math.sin(time * 22) * 0.16;
      rig.torso.rotation.z = 0.38 + wobble;
      rig.leftArm.rotation.z = -0.3 + wobble;
      rig.rightArm.rotation.z = -0.2 - wobble;
      break;
    }
    case 'down': {
      rig.torso.rotation.z = Math.PI * 0.48;
      rig.torso.position.y = 0.3;
      rig.leftLeg.rotation.z = Math.PI * 0.45;
      rig.rightLeg.rotation.z = Math.PI * 0.4;
      break;
    }
    case 'enemy_windup': {
      rig.torso.rotation.z = 0.32;
      rig.rightArm.rotation.z = 2.4;
      rig.leftArm.rotation.z = -0.4;
      break;
    }
    case 'enemy_attack': {
      const p = Math.sin(poseProgress * Math.PI);
      rig.torso.rotation.z = -0.35 * p;
      rig.rightArm.rotation.z = 1.75 * p;
      slashMat.opacity = p * 0.85;
      rig.slashArc.rotation.set(0.15, 0, -0.6 + poseProgress * 2.2);
      break;
    }
    case 'shoot': {
      rig.torso.rotation.z = -0.05;
      rig.rightArm.rotation.z = 1.57;
      rig.leftArm.rotation.z = 1.3;
      break;
    }
  }
}

export function createPropMesh(kind: 'barrel' | 'crate'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'barrel') {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 1.05, 14),
      mat(0x1e293b, 0x000000, 0, 0.7, 0.3)
    );
    cyl.position.y = 0.525;
    cyl.castShadow = true;
    g.add(cyl);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 0.16, 14),
      mat(0xff2a9d, 0xff2a9d, 1.6, 0.2, 0.2)
    );
    band.position.y = 0.55;
    g.add(band);
  } else {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.95),
      mat(0x1f2937, 0x000000, 0, 0.4, 0.5)
    );
    box.position.y = 0.475;
    box.castShadow = true;
    g.add(box);
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.12, 0.98),
      mat(0x00f0ff, 0x00f0ff, 1.5, 0.2, 0.2)
    );
    edge.position.y = 0.5;
    g.add(edge);
  }
  return g;
}

export function createPickupMesh(kind: PickupKind): THREE.Group {
  const g = new THREE.Group();
  const color = kind === 'ramen' ? 0x22c55e : kind === 'cell' ? 0x00f0ff : 0xfacc15;
  const geom =
    kind === 'ramen'
      ? new THREE.CylinderGeometry(0.32, 0.2, 0.26, 12)
      : kind === 'cell'
        ? new THREE.OctahedronGeometry(0.28, 0)
        : new THREE.TorusKnotGeometry(0.22, 0.06, 36, 6);
  const mesh = new THREE.Mesh(geom, mat(color, color, 2.0, 0.3, 0.15));
  mesh.position.y = 0.55;
  g.add(mesh);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.45, 20),
    new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
    })
  );
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.04;
  g.add(ring);
  return g;
}
