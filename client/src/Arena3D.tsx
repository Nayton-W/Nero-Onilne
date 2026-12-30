import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/* ============================================================
   GOD NERO 3D — personagens low-poly detalhados em three.js.
   Herói caçador, sombras e chefões modelados em código, com
   volume, iluminação, sombra projetada e câmera 3D.
   Combate hack and slash estilo hack and slash estiloso: idle, dash,
   ataque por arma, launcher/juggle, sombras e ultimate.
   Lobby universo próprio de caçadores: herói em destaque, Legião do Véu
   e portal gigante ao fundo. Leve: poucos milhares de triângulos.
   ============================================================ */

export type BossKind = "beast" | "knight" | "queen" | "angel" | "demon" | "dragon" | "golem" | "serpent" | "reaper";

export interface Arena3DProps {
  mode: "lobby" | "battle";
  weaponId?: string;
  heroAnim?: string;
  heroAnimKey?: number;
  enemyAnim?: string;
  enemyAnimKey?: number;
  shadowAnimKey?: number;
  shadowCount?: number;
  /** lobby limpo por padrão: sombras só na batalha ou quando isto é true (aba Legião) */
  showShadows?: boolean;
  /** câmera perto do herói (aba Equipamentos: ver cada peça no corpo) */
  focusHero?: boolean;
  bossKind?: BossKind;
  bossColor?: string;
  airborne?: boolean;
  telegraph?: boolean;
  cinematic?: boolean;
  phase?: string;
  combo?: number;
  /** lobby: direção do joystick/teclado (-1..1) */
  moveX?: number;
  moveZ?: number;
  /** skin equipada: cores do modelo 3D do herói */
  skinId?: string;
  skin?: { coat: number; trim: number; accent: number; hair: number };
  /** lobby-cidade: ponto de interação próximo (ferreiro/loja/guilda/portal/legiao) */
  onNearPoi?: (id: string | null) => void;
  /** visual dos equipamentos/classe equipados no modelo 3D */
  equipKey?: string;
  equipVisual?: { coat?: number; accent?: number; wings?: boolean; crown?: boolean; horned?: boolean; shield?: boolean; armorId?: string | null; helmetId?: string | null; bootsId?: string | null; ringId?: string | null; wingsId?: string | null; accessoryId?: string | null };
  /** arena de batalha: cores do cenário 3D */
  arenaId?: string;
  arena?: { sky: number; fog: number; ground: number; accent: number; accent2: number };
  className?: string;
  ariaLabel?: string;
}

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function std(color: number, rough = 0.72, metal = 0.08, emissive = 0x000000, emissiveIntensity = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color, roughness: rough, metalness: metal, flatShading: true,
    emissive, emissiveIntensity,
  });
}
function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const cone = (r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 7) =>
  mesh(new THREE.ConeGeometry(r, h, seg), mat, x, y, z);
const ball = (r: number, mat: THREE.Material, x = 0, y = 0, z = 0, w = 12, h = 10) =>
  mesh(new THREE.SphereGeometry(r, w, h), mat, x, y, z);
const cyl = (rt: number, rb: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 9) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);
const capsule = (r: number, len: number, mat: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.CapsuleGeometry(r, len, 3, 8), mat, x, y, z);

/* ---------------- armas 3D ---------------- */
interface WeaponSet { right: Record<string, THREE.Group>; left: Record<string, THREE.Group> }
function blade(len: number, width: number, mat: THREE.Material, edge: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const body = box(width, len, 0.035, mat, 0, len / 2, 0);
  const tip = cone(width * 0.72, len * 0.22, mat, 0, len + len * 0.1, 0, 4);
  tip.scale.z = 0.32;
  tip.rotation.y = Math.PI / 4;
  const glow = box(width * 0.34, len * 0.96, 0.05, edge, 0, len / 2, 0);
  g.add(body, tip, glow);
  return g;
}
function buildWeapons(accent: number): WeaponSet {
  const steel = std(0xb9c4d8, 0.28, 0.9);
  const darkSteel = std(0x2a2438, 0.38, 0.75);
  const edge = std(accent, 0.3, 0.2, accent, 1.6);
  const grip = std(0x14101f, 0.85, 0.05);
  const gold = std(0xd9a83c, 0.32, 0.9);

  const dagger = () => {
    const g = new THREE.Group();
    g.add(cyl(0.028, 0.032, 0.17, grip, 0, -0.06, 0));
    g.add(box(0.17, 0.035, 0.06, gold, 0, 0.04, 0));
    const b = blade(0.44, 0.072, darkSteel, edge);
    b.position.y = 0.06;
    b.rotation.z = 0.1;
    g.add(b);
    return g;
  };
  const katana = new THREE.Group();
  katana.add(cyl(0.03, 0.03, 0.3, grip, 0, -0.12, 0));
  katana.add(cyl(0.085, 0.085, 0.03, gold, 0, 0.05, 0));
  const kb = blade(1.18, 0.06, steel, std(0x38e1ff, 0.3, 0.2, 0x38e1ff, 1.5));
  kb.position.y = 0.07;
  katana.add(kb);

  const great = new THREE.Group();
  great.add(cyl(0.04, 0.045, 0.42, grip, 0, -0.18, 0));
  great.add(box(0.42, 0.07, 0.1, gold, 0, 0.06, 0));
  const gb = blade(1.5, 0.21, darkSteel, std(0xffc93c, 0.3, 0.2, 0xffc93c, 1.2));
  gb.position.y = 0.1;
  great.add(gb);
  great.add(ball(0.07, edge, 0, -0.42, 0));

  const scythe = new THREE.Group();
  const pole = cyl(0.032, 0.038, 1.85, grip, 0, 0.55, 0);
  scythe.add(pole);
  const arc = mesh(new THREE.TorusGeometry(0.62, 0.045, 6, 18, 2.0), darkSteel, 0.1, 1.5, 0);
  arc.scale.z = 0.4;
  arc.rotation.z = 2.35;
  const arcGlow = mesh(new THREE.TorusGeometry(0.62, 0.02, 6, 18, 2.0), std(0x4ade80, 0.3, 0.2, 0x4ade80, 1.6), 0.1, 1.5, 0.02);
  arcGlow.scale.z = 0.4;
  arcGlow.rotation.z = 2.35;
  scythe.add(arc, arcGlow, ball(0.08, std(0xe8e4d8, 0.6, 0.05), 0, 1.52, 0));

  const fist = () => {
    const g = new THREE.Group();
    const gauntlet = ball(0.14, darkSteel, 0, -0.05, 0.03);
    gauntlet.scale.set(1, 0.9, 1.15);
    g.add(gauntlet);
    for (let i = -1; i <= 1; i += 1) {
      const spike = cone(0.035, 0.17, std(0xff2ea6, 0.3, 0.2, 0xff2ea6, 1.7), i * 0.08, -0.04, 0.2);
      spike.rotation.x = Math.PI / 2;
      g.add(spike);
    }
    return g;
  };

  const bow = new THREE.Group();
  const bowArc = mesh(new THREE.TorusGeometry(0.62, 0.035, 6, 24, Math.PI * 1.15), darkSteel, 0, 0.35, 0);
  bowArc.rotation.z = Math.PI * 0.92;
  bow.add(bowArc);
  const string = cyl(0.008, 0.008, 1.18, std(0xe9d5ff, 0.5, 0.1, 0xc084fc, 0.8), -0.18, 0.35, 0, 5);
  bow.add(string);
  const arrow = cyl(0.016, 0.016, 0.85, grip, 0.05, 0.35, 0.02, 6);
  arrow.rotation.z = Math.PI / 2;
  bow.add(arrow);
  const arrowTip = cone(0.045, 0.18, edge, 0.52, 0.35, 0.02, 6);
  arrowTip.rotation.z = -Math.PI / 2;
  bow.add(arrowTip);
  const staffW = new THREE.Group();
  staffW.add(cyl(0.032, 0.04, 1.9, grip, 0, 0.5, 0));
  staffW.add(ball(0.14, edge, 0, 1.55, 0));
  const staffRing = mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 20), gold, 0, 1.55, 0);
  staffW.add(staffRing);
  const shield = new THREE.Group();
  const shieldBody = cyl(0.42, 0.3, 0.09, darkSteel, 0, -0.1, 0.16, 8);
  shieldBody.rotation.x = Math.PI / 2;
  shieldBody.scale.y = 1;
  shield.add(shieldBody);
  shield.add(ball(0.13, edge, 0, -0.1, 0.24));
  const shadowSword = new THREE.Group();
  shadowSword.add(cyl(0.04, 0.045, 0.42, grip, 0, -0.18, 0));
  shadowSword.add(box(0.4, 0.07, 0.1, darkSteel, 0, 0.06, 0));
  const sb = blade(1.45, 0.19, darkSteel, edge);
  sb.position.y = 0.1;
  shadowSword.add(sb);
  return {
    right: { adagas: dagger(), katana, "espada-grande": great, foice: scythe, punhos: fist(), sombra: shadowSword, arco: bow, cajado: staffW },
    left: { adagas: dagger(), punhos: fist(), escudo: shield },
  };
}

/* ---------------- humanoide articulado ---------------- */
interface Rig {
  group: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group; armR: THREE.Group;
  foreL: THREE.Group; foreR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  shinL: THREE.Group; shinR: THREE.Group;
  tailL: THREE.Mesh; tailR: THREE.Mesh;
  wingL: THREE.Group | null; wingR: THREE.Group | null;
  weapons: WeaponSet;
  mats: THREE.MeshStandardMaterial[];
}
interface HumanoidOpts {
  coat: number; trim: number; skin: number; hair: number; accent: number;
  hero?: boolean; shadow?: boolean; horned?: boolean; winged?: boolean;
  crown?: boolean; halo?: boolean; robe?: boolean; bulky?: number; staff?: boolean;
  equip?: { armorId?: string | null; helmetId?: string | null; bootsId?: string | null; ringId?: string | null; wingsId?: string | null; accessoryId?: string | null };
}
function buildHumanoid(o: HumanoidOpts): Rig {
  const mats: THREE.MeshStandardMaterial[] = [];
  const M = (m: THREE.MeshStandardMaterial) => { mats.push(m); return m; };
  const coat = M(std(o.coat, 0.78, 0.06));
  const coatDark = M(std(new THREE.Color(o.coat).multiplyScalar(0.55).getHex(), 0.85, 0.04));
  const trim = M(std(o.trim, 0.4, 0.35, o.trim, 0.45));
  const skin = M(std(o.skin, 0.62, 0.02));
  const hairM = M(std(o.hair, 0.82, 0.05));
  const armor = M(std(0x181126, 0.42, 0.72));
  const eyeM = M(std(o.accent, 0.25, 0.1, o.accent, 1.55));
  const bulky = o.bulky ?? 1;

  const group = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 1.04;
  group.add(hips);

  /* pernas */
  const makeLeg = (side: number) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.155 * bulky, -0.02, 0);
    leg.add(capsule(0.105 * bulky, 0.38, coatDark, 0, -0.26, 0));
    leg.add(box(0.23 * bulky, 0.07, 0.23 * bulky, armor, 0, -0.34, 0));
    const shin = new THREE.Group();
    shin.position.y = -0.54;
    shin.add(capsule(0.082 * bulky, 0.34, coatDark, 0, -0.24, 0));
    if (o.hero) {
      /* calça street preta: barra afunilada + tênis preto de sola clara */
      shin.add(cyl(0.092, 0.078, 0.24, coatDark, 0, -0.38, 0, 9));
      shin.add(box(0.028, 0.34, 0.02, trim, side * 0.085, -0.22, 0.02));
      const sole = box(0.17, 0.045, 0.38, M(std(0xe8e6df, 0.55, 0.05)), 0, -0.545, 0.09);
      const shoe = box(0.155, 0.1, 0.36, M(std(0x0b0b12, 0.6, 0.1)), 0, -0.49, 0.09);
      const toe = ball(0.082, M(std(0x14141f, 0.55, 0.1)), 0, -0.5, 0.26, 9, 7);
      toe.scale.set(0.95, 0.62, 1);
      shin.add(sole, shoe, toe);
      for (let i = 0; i < 3; i += 1) shin.add(box(0.1, 0.016, 0.03, M(std(0xcfd2dc, 0.6, 0.05)), 0, -0.435, 0.1 + i * 0.07));
    } else {
      shin.add(cyl(0.105 * bulky, 0.09 * bulky, 0.22, armor, 0, -0.4, 0, 8));
      const boot = box(0.15, 0.11, 0.34, armor, 0, -0.5, 0.08);
      const bootTrim = box(0.16, 0.035, 0.2, trim, 0, -0.44, 0.06);
      shin.add(boot, bootTrim);
    }
    leg.add(shin);
    hips.add(leg);
    return { leg, shin };
  };
  const lL = makeLeg(-1);
  const lR = makeLeg(1);

  /* torso + casaco */
  const torso = new THREE.Group();
  torso.position.y = 0.02;
  hips.add(torso);
  const chest = cyl((o.hero ? 0.265 : 0.245) * bulky, (o.hero ? 0.175 : 0.185) * bulky, 0.74, coat, 0, 0.4, 0, 12);
  chest.scale.z = 0.7;
  torso.add(chest);
  if (o.hero) {
    /* jaqueta street preta aberta sobre camiseta escura, gola alta e zíper */
    const shirt = box(0.27, 0.56, 0.07, M(std(0x1b1b24, 0.85, 0.03)), 0, 0.44, 0.145);
    shirt.rotation.x = -0.05;
    torso.add(shirt);
    torso.add(box(0.16, 0.05, 0.03, trim, 0, 0.52, 0.19));
    for (const side of [-1, 1]) {
      const lapel = box(0.17, 0.62, 0.055, coat, side * 0.19, 0.42, 0.155);
      lapel.rotation.set(-0.04, side * -0.32, side * 0.06);
      torso.add(lapel);
      const zip = box(0.022, 0.58, 0.025, M(std(0xb9c4d8, 0.3, 0.9)), side * 0.125, 0.42, 0.2);
      zip.rotation.z = side * 0.05;
      torso.add(zip);
      const collar = box(0.16, 0.17, 0.05, coatDark, side * 0.13, 0.8, 0.1);
      collar.rotation.set(-0.35, side * -0.45, side * 0.18);
      torso.add(collar);
      torso.add(box(0.11, 0.035, 0.03, trim, side * 0.21, 0.24, 0.19));
    }
    const collarBack = cyl(0.19, 0.22, 0.16, coatDark, 0, 0.8, -0.04, 11);
    collarBack.scale.z = 0.78;
    torso.add(collarBack);
  } else {
    const chestPlate = box(0.34 * bulky, 0.42, 0.09, armor, 0, 0.48, 0.145);
    chestPlate.rotation.x = -0.08;
    torso.add(chestPlate);
    torso.add(box(0.055, 0.42, 0.035, trim, 0, 0.48, 0.2));
  }
  /* corrente diagonal + colar (visual da prévia) */
  if (o.hero) {
    const silver = M(std(0xc7cede, 0.3, 0.92));
    for (let i = 0; i < 8; i += 1) {
      const link = mesh(new THREE.TorusGeometry(0.032, 0.009, 5, 10), silver, -0.16 + i * 0.045, 0.62 - i * 0.055, 0.21);
      link.rotation.y = i % 2 ? 0.7 : -0.2;
      torso.add(link);
    }
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 6 - 0.5) * 1.5;
      const link = mesh(new THREE.TorusGeometry(0.03, 0.008, 5, 10), silver, Math.sin(a) * 0.24, 0.02 - Math.cos(a) * 0.07 + 0.07, 0.2);
      torso.add(link);
    }
    const necklace = mesh(new THREE.TorusGeometry(0.13, 0.014, 5, 18), silver, 0, 0.72, 0.1);
    necklace.rotation.x = 1.15;
    torso.add(necklace);
    torso.add(cone(0.04, 0.11, trim, 0, 0.58, 0.21, 6));
  }
  torso.add(cyl(0.24 * bulky, 0.26 * bulky, 0.12, armor, 0, 0.05, 0, 10));
  torso.add(box(0.14, 0.1, 0.05, trim, 0, 0.05, 0.24));
  if (o.robe) {
    const skirt = cyl(0.3, 0.62, 1.0, coat, 0, -0.42, 0, 12);
    skirt.scale.z = 0.82;
    torso.add(skirt);
  } else {
    const skirt = cyl(0.27 * bulky, 0.35 * bulky, 0.36, coat, 0, -0.12, -0.04, 10);
    skirt.scale.z = 0.8;
    torso.add(skirt);
  }
  const tailLen = o.hero ? 0.72 : 1.2;
  const tailL = box(o.hero ? 0.17 : 0.24, tailLen, 0.045, coatDark, -0.15, o.hero ? -0.3 : -0.52, -0.24);
  tailL.rotation.x = 0.16;
  const tailR = box(o.hero ? 0.17 : 0.24, tailLen, 0.045, coatDark, 0.15, o.hero ? -0.3 : -0.52, -0.24);
  tailR.rotation.x = 0.16;
  torso.add(tailL, tailR);
  for (const side of [-1, 1]) {
    const panel = box(o.hero ? 0.14 : 0.19, o.hero ? 0.58 : 1.05, 0.04, coat, side * (o.hero ? 0.22 : 0.2), o.hero ? -0.16 : -0.38, 0.16);
    panel.rotation.set(0.06, side * -0.14, side * 0.07);
    torso.add(panel);
    if (!o.hero) {
      for (let i = 0; i < 3; i += 1) {
        const strip = box(0.085, 0.72 + i * 0.22, 0.035, coatDark, side * (0.3 + i * 0.09), -0.62 - i * 0.08, -0.14 - i * 0.05);
        strip.rotation.set(0.3, 0, side * (0.16 + i * 0.1));
        torso.add(strip);
      }
    }
  }
  /* ombreiras */
  for (const side of [-1, 1]) {
    const pauldron = ball((o.hero ? 0.125 : 0.17) * bulky, o.hero ? coat : armor, side * 0.34 * bulky, 0.68, 0);
    pauldron.scale.set(1, 0.72, 1);
    torso.add(pauldron);
    const spike = cone(0.045, o.hero ? 0.1 : 0.26, trim, side * 0.42 * bulky, 0.8, 0);
    spike.rotation.z = side * -0.5;
    torso.add(spike);
  }
  /* capuz atrás do pescoço */
  const hood = cone(0.27, 0.46, coatDark, 0, 0.74, -0.19, 9);
  hood.rotation.x = 0.7;
  torso.add(hood);

  /* cabeça */
  const head = new THREE.Group();
  head.position.y = 0.98;
  torso.add(head);
  head.add(capsule(0.09, 0.08, skin, 0, -0.1, 0));
  const skull = ball(0.178, o.shadow ? coatDark : skin, 0, 0.1, 0, 14, 12);
  skull.scale.set(0.88, 1.12, 0.94);
  if (!o.shadow) {
    const jaw = cone(0.09, 0.13, skin, 0, -0.05, 0.03, 8);
    jaw.rotation.x = Math.PI;
    jaw.scale.z = 0.8;
    head.add(jaw);
  }
  head.add(skull);
  if (o.shadow && !o.horned) {
    const hoodTop = ball(0.23, coatDark, 0, 0.16, -0.06, 12, 10);
    hoodTop.scale.set(1, 1.15, 1);
    head.add(hoodTop);
    head.add(cone(0.16, 0.42, coatDark, 0, 0.34, -0.14, 8));
  } else if (!o.shadow) {
    /* cabelo preto em camadas: volume atrás, pontas pra cima, franja e laterais */
    const hairTop = ball(0.195, hairM, 0, 0.22, -0.055, 14, 11);
    hairTop.scale.set(1.04, 0.94, 1.04);
    head.add(hairTop);
    const spikeCount = o.hero ? 13 : 10;
    for (let i = 0; i < spikeCount; i += 1) {
      const a = (i / spikeCount) * Math.PI * 2;
      if (Math.cos(a) > 0.72) continue; /* frente fica pra franja, sem espeto no rosto */
      const len = (o.hero ? 0.34 : 0.28) + ((i * 37) % 5) * 0.045;
      const s = cone(0.05, len, hairM, Math.sin(a) * 0.145, 0.34 - Math.abs(Math.sin(a)) * 0.09, Math.cos(a) * 0.125 - 0.045);
      s.scale.z = 0.62;
      s.rotation.set(Math.cos(a) * 0.62 - 0.18, 0, -Math.sin(a) * 0.78);
      head.add(s);
    }
    const fringeSpots: [number, number][] = o.hero
      ? [[-0.125, 0.2], [-0.07, 0.27], [-0.015, 0.31], [0.045, 0.26], [0.105, 0.21], [0.145, 0.16]]
      : [[-0.11, 0.22], [-0.04, 0.26], [0.05, 0.24], [0.12, 0.2]];
    for (const [fx, fl] of fringeSpots) {
      const fringe = cone(0.042, fl, hairM, fx, 0.245 - fl * 0.22, 0.145);
      fringe.rotation.x = Math.PI - 0.32;
      fringe.rotation.z = fx * 0.9;
      fringe.scale.z = 0.42;
      head.add(fringe);
    }
    if (o.hero) {
      for (const side of [-1, 1]) {
        const lock = cone(0.05, 0.34, hairM, side * 0.165, 0.08, 0.045, 7);
        lock.rotation.x = Math.PI - 0.12;
        lock.scale.z = 0.55;
        head.add(lock);
        const ear = ball(0.045, skin, side * 0.16, 0.08, 0.01, 8, 7);
        ear.scale.set(0.45, 1, 0.7);
        head.add(ear);
      }
      const backHair = box(0.27, 0.34, 0.07, hairM, 0, 0.02, -0.165);
      backHair.rotation.x = 0.1;
      head.add(backHair);
      /* rosto adulto: nariz, boca e sobrancelhas */
      const nose = cone(0.028, 0.09, skin, 0, 0.045, 0.175, 6);
      nose.rotation.x = Math.PI / 2.25;
      head.add(nose);
      head.add(box(0.075, 0.014, 0.02, M(std(0x7a4636, 0.7, 0.02)), 0, -0.045, 0.148));
      for (const side of [-1, 1]) {
        const brow = box(0.085, 0.018, 0.02, hairM, side * 0.068, 0.205, 0.152);
        brow.rotation.z = side * -0.12;
        head.add(brow);
      }
    }
    if (o.robe) {
      const longHair = box(0.34, 0.85, 0.1, hairM, 0, -0.25, -0.2);
      longHair.rotation.x = 0.1;
      head.add(longHair);
    }
  }
  for (const side of [-1, 1]) {
    if (o.hero) {
      /* olhos castanhos do Nero, visíveis atrás das lentes */
      const white = ball(0.032, M(std(0xf5efe6, 0.35, 0.02)), side * 0.064, 0.13, 0.152, 9, 8);
      white.scale.set(1.15, 0.82, 0.55);
      head.add(white);
      head.add(ball(0.018, M(std(0x4a2a16, 0.3, 0.05, 0x2a1408, 0.35)), side * 0.064, 0.13, 0.172, 8, 8));
    } else {
      head.add(ball(0.026, eyeM, side * 0.064, 0.13, 0.155, 8, 8));
    }
  }
  if (o.hero) {
    /* óculos escuros de armação: lentes fumê translúcidas, ponte e hastes */
    const frameM = M(std(0x0a0a12, 0.25, 0.7));
    const lensM = new THREE.MeshStandardMaterial({ color: 0x1a1030, roughness: 0.12, metalness: 0.4, transparent: true, opacity: 0.42, emissive: 0xa855f7, emissiveIntensity: 0.18 });
    mats.push(lensM);
    for (const side of [-1, 1]) {
      const lens = box(0.118, 0.088, 0.016, lensM, side * 0.07, 0.132, 0.178);
      lens.rotation.y = side * -0.1;
      head.add(lens);
      head.add(box(0.128, 0.016, 0.024, frameM, side * 0.07, 0.182, 0.18));
      head.add(box(0.128, 0.013, 0.024, frameM, side * 0.07, 0.085, 0.176));
      head.add(box(0.014, 0.09, 0.024, frameM, side * 0.134, 0.132, 0.172));
      const temple = box(0.02, 0.02, 0.26, frameM, side * 0.152, 0.168, 0.045);
      head.add(temple);
      head.add(box(0.05, 0.012, 0.012, eyeM, side * 0.07, 0.19, 0.192));
    }
    head.add(box(0.045, 0.015, 0.024, frameM, 0, 0.165, 0.182));
  }
  if (o.horned) {
    for (const side of [-1, 1]) {
      const horn = cone(0.09, 0.62, armor, side * 0.2, 0.42, -0.04, 7);
      horn.rotation.z = side * -0.55;
      horn.rotation.x = -0.25;
      head.add(horn);
    }
    head.add(box(0.34, 0.16, 0.3, armor, 0, 0.3, -0.02));
  }
  if (o.crown) {
    head.add(cyl(0.17, 0.19, 0.1, M(std(0xd9a83c, 0.3, 0.9)), 0, 0.34, 0, 9));
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      head.add(cone(0.028, 0.12, trim, Math.sin(a) * 0.15, 0.43, Math.cos(a) * 0.15, 5));
    }
  }
  if (o.halo) {
    const halo = mesh(new THREE.TorusGeometry(0.26, 0.028, 8, 28), M(std(0xffc93c, 0.3, 0.4, 0xffc93c, 1.8)), 0, 0.52, 0);
    halo.rotation.x = Math.PI / 2.25;
    head.add(halo);
  }

  /* asas */
  let wingL: THREE.Group | null = null;
  let wingR: THREE.Group | null = null;
  if (o.winged) {
    const makeWing = (side: number) => {
      const wing = new THREE.Group();
      wing.position.set(side * 0.22, 0.58, -0.2);
      wing.rotation.y = side * 0.6;
      for (let i = 0; i < 4; i += 1) {
        const wid = o.equip?.wingsId;
        const abismo = wid === "asas-abismo" || wid === "asas-dragao";
        const wingMat = wid === "asas-gelo" ? M(std(0x7dd3fc, 0.25, 0.35, 0x38e1ff, 0.55))
          : wid === "asas-douradas" ? M(std(0xd9a83c, 0.32, 0.9))
          : wid === "asas-dragao" ? M(std(0x4a2410, 0.55, 0.3))
          : abismo ? M(std(0x2b0a1e, 0.7, 0.15)) : coatDark;
        const feather = cone((abismo ? 0.12 : 0.09) - i * 0.01, (abismo ? 0.84 : 0.74) - i * 0.08, wingMat, side * (0.26 + i * 0.13), 0.27 - i * 0.16, -0.05 - i * 0.03, 6);
        feather.scale.z = 0.28;
        feather.rotation.z = side * (1.15 + i * 0.24);
        wing.add(feather);
        const tipGlow = cone(0.04, 0.24, trim, side * (0.6 + i * 0.15), 0.48 - i * 0.26, -0.06 - i * 0.03, 5);
        tipGlow.scale.z = 0.3;
        tipGlow.rotation.z = side * (1.15 + i * 0.24);
        wing.add(tipGlow);
      }
      torso.add(wing);
      return wing;
    };
    wingL = makeWing(-1);
    wingR = makeWing(1);
  }

  /* braços + armas */
  const weapons = buildWeapons(o.accent);
  const makeArm = (side: number, weaponSide: Record<string, THREE.Group>) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.35 * bulky, 0.66, 0);
    arm.add(capsule(0.095 * bulky, 0.32, coat, 0, -0.22, 0));
    arm.add(box(0.21 * bulky, 0.06, 0.21 * bulky, armor, 0, -0.3, 0));
    const fore = new THREE.Group();
    fore.position.y = -0.46;
    fore.add(capsule(0.08 * bulky, 0.3, coatDark, 0, -0.2, 0));
    fore.add(cyl(0.1 * bulky, 0.088 * bulky, 0.18, o.hero ? coatDark : armor, 0, -0.38, 0, 8));
    if (o.hero) {
      fore.add(box(0.03, 0.42, 0.02, trim, side * 0.085, -0.2, 0.02));
      const handBall = ball(0.072, skin, 0, -0.52, 0.02, 9, 8);
      handBall.scale.set(0.9, 1.12, 0.95);
      fore.add(handBall);
      fore.add(cyl(0.082, 0.082, 0.07, armor, 0, -0.45, 0.01, 9)); /* luva sem dedos */
    } else {
      fore.add(ball(0.078, armor, 0, -0.5, 0.01));
    }
    const hand = new THREE.Group();
    hand.position.set(0, -0.52, 0.03);
    hand.rotation.x = Math.PI;
    for (const w of Object.values(weaponSide)) {
      w.visible = false;
      hand.add(w);
    }
    fore.add(hand);
    arm.add(fore);
    torso.add(arm);
    return { arm, fore };
  };
  const aL = makeArm(-1, weapons.left);
  const aR = makeArm(1, weapons.right);
  if (o.staff) {
    const staff = new THREE.Group();
    staff.add(cyl(0.032, 0.04, 1.9, armor, 0, 0.5, 0));
    staff.add(ball(0.13, eyeM, 0, 1.52, 0));
    const ringTop = mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 20), trim, 0, 1.52, 0);
    staff.add(ringTop);
    staff.visible = true;
    weapons.right = { cajado: staff };
    /* recoloca na mão direita */
    aR.fore.children.forEach((c) => { if (c.type === "Group") c.add(staff); });
  }

  /* ---- equipamentos equipados: modelo 3D de cada peça no corpo ---- */
  if (o.hero && o.equip) {
    const eq = o.equip;
    const glowMat = (color: number, i = 1.7) => M(std(color, 0.3, 0.25, color, i));
    if (eq.armorId === "armadura-abismo") {
      for (let i = 0; i < 3; i += 1) {
        const plate = box(0.42 - i * 0.04, 0.13, 0.07, armor, 0, 0.62 - i * 0.17, 0.19);
        plate.rotation.x = -0.1 + i * 0.06;
        torso.add(plate);
      }
      torso.add(ball(0.07, glowMat(0xa855f7, 2), 0, 0.52, 0.24, 10, 8));
      for (const side of [-1, 1]) {
        const pauldron = ball(0.19, armor, side * 0.37, 0.72, 0, 11, 9);
        pauldron.scale.set(1, 0.75, 1);
        torso.add(pauldron);
        for (let i = 0; i < 3; i += 1) {
          const spike = cone(0.04, 0.24, trim, side * (0.42 + i * 0.05), 0.86 - i * 0.04, -0.05 + i * 0.05, 6);
          spike.rotation.z = side * -0.55;
          torso.add(spike);
        }
        const skirtPlate = box(0.2, 0.34, 0.05, armor, side * 0.17, -0.14, 0.18);
        skirtPlate.rotation.set(0.14, side * -0.18, side * 0.08);
        torso.add(skirtPlate);
      }
    } else if (eq.armorId === "peitoral-dragao") {
      const scaleM = M(std(0x4a2410, 0.45, 0.55));
      const goldM = M(std(0xd9a83c, 0.3, 0.9));
      for (let row = 0; row < 4; row += 1) {
        for (let col = -2; col <= 2; col += 1) {
          const sc = cone(0.075, 0.16, (row + col) % 2 ? scaleM : goldM, col * 0.1, 0.66 - row * 0.14, 0.2, 6);
          sc.rotation.x = Math.PI - 0.35;
          sc.scale.z = 0.45;
          torso.add(sc);
        }
      }
      torso.add(ball(0.075, glowMat(0xff8a3c, 2.2), 0, 0.5, 0.25, 10, 8));
      for (const side of [-1, 1]) {
        const pauldron = ball(0.18, scaleM, side * 0.37, 0.72, 0, 11, 9);
        pauldron.scale.set(1, 0.78, 1);
        torso.add(pauldron);
        const horn = cone(0.05, 0.34, goldM, side * 0.46, 0.88, -0.02, 6);
        horn.rotation.z = side * -0.7;
        torso.add(horn);
      }
    } else if (eq.armorId === "manto-monarca") {
      const cape = box(0.52, 0.95, 0.04, coatDark, 0, 0.12, -0.3);
      cape.rotation.x = 0.13;
      torso.add(cape);
      torso.add(box(0.52, 0.045, 0.045, trim, 0, -0.34, -0.36));
      for (const side of [-1, 1]) torso.add(ball(0.05, glowMat(0xa855f7, 1.6), side * 0.24, 0.7, 0.16, 8, 8));
    } else if (eq.armorId === "manto-eclipse") {
      const cape = box(0.6, 1.25, 0.04, M(std(0x3d0a18, 0.8, 0.1)), 0, -0.02, -0.32);
      cape.rotation.x = 0.16;
      torso.add(cape);
      torso.add(box(0.6, 0.05, 0.05, glowMat(0xff2e4d, 1.5), 0, -0.62, -0.42));
      const collar = cyl(0.3, 0.2, 0.3, M(std(0x2b0a1e, 0.75, 0.15)), 0, 0.82, -0.06, 9);
      torso.add(collar);
      torso.add(ball(0.065, glowMat(0xff2e4d, 2.2), 0, 0.55, 0.24, 10, 8));
    } else if (eq.armorId === "couraca-gelo") {
      const iceM = M(std(0x7dd3fc, 0.25, 0.35, 0x38e1ff, 0.5));
      torso.add(box(0.44, 0.5, 0.08, iceM, 0, 0.42, 0.18));
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i += 1) {
          const crystal = cone(0.07 - i * 0.012, 0.42 - i * 0.07, iceM, side * (0.36 + i * 0.07), 0.86 - i * 0.05, -0.04 + i * 0.04, 6);
          crystal.rotation.z = side * -0.5;
          torso.add(crystal);
        }
      }
      torso.add(ball(0.07, glowMat(0x38e1ff, 2.2), 0, 0.5, 0.26, 10, 8));
    } else if (eq.armorId === "tunica-arcana") {
      const robe = cyl(0.3, 0.52, 1.05, M(std(0x12275e, 0.8, 0.1)), 0, -0.05, 0, 10);
      torso.add(robe);
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        torso.add(ball(0.04, glowMat(0x38b6ff, 1.9), Math.sin(a) * 0.34, 0.18, Math.cos(a) * 0.34, 8, 8));
      }
      torso.add(box(0.5, 0.07, 0.4, glowMat(0x38b6ff, 1.1), 0, 0.3, 0));
    } else if (eq.armorId === "armadura-dourada") {
      const goldM = M(std(0xd9a83c, 0.3, 0.9));
      torso.add(box(0.48, 0.55, 0.1, goldM, 0, 0.42, 0.18));
      torso.add(ball(0.08, glowMat(0xffc93c, 2.2), 0, 0.52, 0.27, 10, 8));
      for (const side of [-1, 1]) {
        const pauldron = ball(0.21, goldM, side * 0.4, 0.74, 0, 11, 9);
        pauldron.scale.set(1, 0.72, 1);
        torso.add(pauldron);
        const fin = cone(0.05, 0.36, goldM, side * 0.52, 0.92, -0.02, 6);
        fin.rotation.z = side * -0.65;
        torso.add(fin);
      }
    }
    if (eq.helmetId === "oculos-nero") {
      head.add(box(0.3, 0.02, 0.02, glowMat(0xc084fc, 2.2), 0, 0.2, 0.19));
      for (const side of [-1, 1]) head.add(ball(0.028, glowMat(0xc084fc, 2), side * 0.16, 0.17, 0.1, 8, 8));
    } else if (eq.helmetId === "elmo-comandante") {
      const dome = ball(0.215, armor, 0, 0.17, -0.03, 13, 10);
      dome.scale.set(1, 0.92, 1.02);
      head.add(dome);
      head.add(box(0.3, 0.05, 0.05, trim, 0, 0.2, 0.16));
      for (let i = -2; i <= 2; i += 1) head.add(box(0.028, 0.17, 0.03, armor, i * 0.055, -0.02, 0.165));
      head.add(cone(0.045, 0.24, trim, 0, 0.42, -0.04, 6));
    } else if (eq.helmetId === "capuz-veu") {
      const hood = cone(0.27, 0.55, coatDark, 0, 0.3, -0.05, 9);
      hood.rotation.x = -0.18;
      head.add(hood);
      head.add(box(0.34, 0.04, 0.04, trim, 0, 0.12, 0.17));
    } else if (eq.helmetId === "mascara-eclipse") {
      const mask = box(0.24, 0.3, 0.05, M(std(0x2b0a1e, 0.5, 0.4)), 0.07, 0.05, 0.17);
      mask.rotation.y = 0.12;
      head.add(mask);
      head.add(ball(0.032, glowMat(0xff2e4d, 2.6), 0.09, 0.12, 0.21, 8, 8));
      head.add(box(0.3, 0.025, 0.025, glowMat(0xff2e4d, 1.6), 0, 0.24, 0.16));
    } else if (eq.helmetId === "tiara-gelo") {
      const iceM = M(std(0x7dd3fc, 0.25, 0.35, 0x38e1ff, 0.6));
      for (let i = -2; i <= 2; i += 1) {
        const crystal = cone(0.04, 0.3 - Math.abs(i) * 0.05, iceM, i * 0.09, 0.38, 0.08 - Math.abs(i) * 0.03, 6);
        crystal.rotation.z = i * -0.16;
        head.add(crystal);
      }
      head.add(ball(0.045, glowMat(0x38e1ff, 2.2), 0, 0.26, 0.18, 9, 8));
    } else if (eq.helmetId === "elmo-dragao") {
      const scaleM = M(std(0x4a2410, 0.45, 0.55));
      const dome = ball(0.22, scaleM, 0, 0.16, -0.03, 13, 10);
      dome.scale.set(1, 0.92, 1.05);
      head.add(dome);
      for (const side of [-1, 1]) {
        const horn = cone(0.055, 0.52, M(std(0xd9a83c, 0.32, 0.9)), side * 0.24, 0.42, -0.06, 6);
        horn.rotation.z = side * -0.85;
        head.add(horn);
        head.add(ball(0.03, glowMat(0xff8a3c, 2.4), side * 0.1, 0.14, 0.19, 8, 8));
      }
      head.add(box(0.26, 0.06, 0.06, glowMat(0xff8a3c, 1.4), 0, -0.04, 0.17));
    }
    for (const shin of [lL.shin, lR.shin]) {
      if (eq.bootsId === "botas-passo") {
        shin.add(cyl(0.115, 0.1, 0.34, armor, 0, -0.32, 0, 9));
        shin.add(box(0.04, 0.3, 0.03, glowMat(0xa855f7, 1.5), 0, -0.32, 0.11));
        shin.add(box(0.19, 0.05, 0.42, armor, 0, -0.53, 0.1));
      } else if (eq.bootsId === "botas-vento") {
        shin.add(cyl(0.11, 0.095, 0.3, M(std(0x10263d, 0.5, 0.4)), 0, -0.34, 0, 9));
        for (const side of [-1, 1]) {
          const fin = cone(0.06, 0.34, glowMat(0x38e1ff, 1.5), side * 0.14, -0.3, -0.08, 6);
          fin.scale.z = 0.35;
          fin.rotation.z = side * 1.15;
          shin.add(fin);
        }
        shin.add(box(0.18, 0.035, 0.4, glowMat(0x38e1ff, 1.2), 0, -0.555, 0.1));
      } else if (eq.bootsId === "grevas-douradas") {
        const goldM = M(std(0xd9a83c, 0.3, 0.9));
        shin.add(cyl(0.125, 0.105, 0.38, goldM, 0, -0.3, 0, 9));
        const knee = cone(0.07, 0.22, goldM, 0, -0.14, 0.14, 6);
        knee.rotation.x = Math.PI / 2.4;
        shin.add(knee);
        shin.add(box(0.19, 0.05, 0.42, goldM, 0, -0.53, 0.1));
      } else if (eq.bootsId === "botas-chamas") {
        shin.add(cyl(0.115, 0.1, 0.32, M(std(0x2b1010, 0.6, 0.3)), 0, -0.33, 0, 9));
        for (let i = 0; i < 3; i += 1) {
          const flame = cone(0.055 - i * 0.01, 0.34 - i * 0.05, glowMat(i === 1 ? 0xffc93c : 0xff8a3c, 1.8), (i - 1) * 0.08, -0.18, -0.1, 6);
          flame.rotation.x = 0.35;
          shin.add(flame);
        }
        shin.add(box(0.18, 0.04, 0.4, glowMat(0xff8a3c, 1.3), 0, -0.555, 0.1));
      } else if (eq.bootsId === "botas-gelo") {
        const iceM = M(std(0x7dd3fc, 0.25, 0.35, 0x38e1ff, 0.5));
        shin.add(cyl(0.115, 0.1, 0.34, iceM, 0, -0.32, 0, 9));
        const crystal = cone(0.06, 0.3, iceM, 0, -0.2, -0.13, 6);
        crystal.rotation.x = -0.4;
        shin.add(crystal);
        shin.add(box(0.18, 0.035, 0.42, glowMat(0x38e1ff, 1.2), 0, -0.555, 0.1));
      }
    }
    if (eq.ringId) {
      const soberano = eq.ringId === "anel-soberano" || eq.ringId === "anel-eclipse";
      const ringGlow = eq.ringId === "anel-gelo" ? 0x38e1ff : eq.ringId === "anel-eclipse" ? 0xff2e4d : 0xc084fc;
      const band = mesh(new THREE.TorusGeometry(soberano ? 0.055 : 0.042, 0.014, 6, 16), M(std(soberano ? 0xd9a83c : 0xb9c4d8, 0.3, 0.9)), 0.045, -0.56, 0.06);
      band.rotation.x = Math.PI / 2.4;
      aR.fore.add(band);
      aR.fore.add(ball(soberano ? 0.05 : 0.036, glowMat(ringGlow, 2.4), 0.045, -0.5, 0.1, 9, 8));
      if (soberano) aR.fore.add(ball(0.028, glowMat(ringGlow, 2), 0.12, -0.42, 0.08, 8, 8));
    }
    if (eq.accessoryId === "amuleto-sistema") {
      const gem = mesh(new THREE.OctahedronGeometry(0.075), glowMat(0x38b6ff, 2), 0, 0.46, 0.24);
      gem.scale.y = 1.45;
      torso.add(gem);
    } else if (eq.accessoryId === "coracao-portal") {
      const gem = mesh(new THREE.OctahedronGeometry(0.08), glowMat(0xa855f7, 2.4), 0, 0.44, 0.25);
      gem.scale.y = 1.35;
      torso.add(gem);
      const haloRing = mesh(new THREE.TorusGeometry(0.115, 0.013, 6, 24), glowMat(0xff2ea6, 1.6), 0, 0.44, 0.25);
      haloRing.rotation.x = 0.5;
      torso.add(haloRing);
    } else if (eq.accessoryId === "colar-lua") {
      const moon = mesh(new THREE.TorusGeometry(0.09, 0.028, 6, 20, Math.PI * 1.35), glowMat(0xe9d5ff, 1.7), 0, 0.46, 0.24);
      moon.rotation.z = Math.PI * 0.82;
      torso.add(moon);
      torso.add(ball(0.032, glowMat(0xc084fc, 2.2), 0.07, 0.4, 0.25, 8, 8));
    } else if (eq.accessoryId === "olho-vazio") {
      torso.add(ball(0.085, M(std(0xf3efff, 0.35, 0.1)), 0.3, 0.78, 0.22, 12, 10));
      torso.add(ball(0.042, glowMat(0xff2ea6, 2.6), 0.3, 0.78, 0.29, 10, 8));
      torso.add(ball(0.02, M(std(0x0a0a12, 0.4, 0.2)), 0.3, 0.78, 0.325, 8, 8));
    } else if (eq.accessoryId === "chave-portal") {
      const goldM = M(std(0xd9a83c, 0.3, 0.9));
      const bow = mesh(new THREE.TorusGeometry(0.07, 0.02, 6, 18), goldM, 0, 0.56, 0.25);
      torso.add(bow);
      torso.add(cyl(0.018, 0.018, 0.24, goldM, 0, 0.38, 0.25, 7));
      torso.add(box(0.07, 0.03, 0.03, goldM, 0.04, 0.3, 0.25));
      torso.add(ball(0.035, glowMat(0xffc93c, 2.2), 0, 0.56, 0.26, 8, 8));
    } else if (eq.accessoryId === "escama-dragao") {
      const scale = cone(0.11, 0.24, M(std(0x4a2410, 0.45, 0.55)), 0, 0.44, 0.24, 7);
      scale.rotation.x = Math.PI - 0.3;
      scale.scale.z = 0.45;
      torso.add(scale);
      torso.add(ball(0.05, glowMat(0xff8a3c, 2.4), 0, 0.44, 0.29, 9, 8));
    }
  }

  return {
    group, hips, torso, head,
    armL: aL.arm, armR: aR.arm, foreL: aL.fore, foreR: aR.fore,
    legL: lL.leg, legR: lR.leg, shinL: lL.shin, shinR: lR.shin,
    tailL, tailR, wingL, wingR, weapons, mats,
  };
}
function showWeapon(rig: Rig, weaponId: string) {
  for (const [id, w] of Object.entries(rig.weapons.right)) w.visible = id === weaponId;
  for (const [id, w] of Object.entries(rig.weapons.left)) w.visible = id === weaponId;
}

/* ---------------- quadrúpedes: fera e dragão ---------------- */
interface Quad {
  group: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Mesh;
  tail: THREE.Group;
  legs: THREE.Group[];
  wingL: THREE.Group | null;
  wingR: THREE.Group | null;
  mats: THREE.MeshStandardMaterial[];
}
function buildQuad(kind: "beast" | "dragon", accent: number): Quad {
  const mats: THREE.MeshStandardMaterial[] = [];
  const M = (m: THREE.MeshStandardMaterial) => { mats.push(m); return m; };
  const fur = M(std(kind === "dragon" ? 0x1c1430 : 0x161126, 0.85, 0.05));
  const armor = M(std(0x2c2145, 0.45, 0.65));
  const trim = M(std(accent, 0.4, 0.3, accent, 1.1));
  const eyeM = M(std(accent, 0.25, 0.1, accent, 2.8));
  const bone = M(std(0xe6e0ce, 0.55, 0.05));

  const group = new THREE.Group();
  const body = ball(0.72, fur, 0, 1.05, 0, 14, 11);
  body.scale.set(0.92, 0.88, 1.5);
  group.add(body);
  const chest = ball(0.58, fur, 0, 1.12, 0.62, 12, 10);
  group.add(chest);
  /* espinhos nas costas */
  for (let i = 0; i < 6; i += 1) {
    const s = cone(0.11, 0.5 - Math.abs(i - 2) * 0.05, armor, 0, 1.72 - Math.abs(i - 2.5) * 0.07, 0.75 - i * 0.34, 6);
    s.rotation.x = -0.45;
    group.add(s);
    group.add(cone(0.05, 0.26, trim, 0, 1.86 - Math.abs(i - 2.5) * 0.07, 0.66 - i * 0.34, 5));
  }
  /* cabeça */
  const head = new THREE.Group();
  head.position.set(0, kind === "dragon" ? 1.72 : 1.38, kind === "dragon" ? 1.25 : 1.15);
  group.add(head);
  if (kind === "dragon") {
    const neck = cyl(0.26, 0.4, 0.95, fur, 0, -0.42, -0.28);
    neck.rotation.x = 0.65;
    head.add(neck);
  }
  const skull = ball(0.42, fur, 0, 0, 0, 12, 10);
  skull.scale.set(0.9, 0.85, 1.15);
  head.add(skull);
  const snout = box(0.44, 0.3, 0.62, fur, 0, -0.1, 0.48);
  head.add(snout);
  const jaw = box(0.38, 0.13, 0.58, armor, 0, -0.3, 0.46);
  head.add(jaw);
  for (const side of [-1, 1]) {
    head.add(ball(0.055, eyeM, side * 0.2, 0.12, 0.34, 8, 8));
    const ear = cone(0.13, kind === "dragon" ? 0.62 : 0.44, armor, side * 0.24, 0.42, -0.12, 6);
    ear.rotation.z = side * -0.35;
    ear.rotation.x = -0.3;
    head.add(ear);
    const fang = cone(0.045, 0.3, bone, side * 0.16, -0.34, 0.72, 6);
    fang.rotation.x = Math.PI;
    head.add(fang);
    const fang2 = cone(0.035, 0.2, bone, side * 0.17, -0.3, 0.45, 6);
    fang2.rotation.x = Math.PI;
    head.add(fang2);
    if (kind === "dragon") {
      const horn = cone(0.08, 0.7, bone, side * 0.3, 0.34, -0.3, 6);
      horn.rotation.x = -1.05;
      horn.rotation.z = side * -0.3;
      head.add(horn);
    }
  }
  head.add(cone(0.07, 0.34, trim, 0, 0.42, 0.08, 6));
  /* pernas */
  const legs: THREE.Group[] = [];
  for (const [lx, lz] of [[-0.42, 0.68], [0.42, 0.68], [-0.44, -0.72], [0.44, -0.72]] as [number, number][]) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.92, lz);
    leg.add(capsule(0.17, 0.42, fur, 0, -0.34, 0));
    leg.add(capsule(0.12, 0.3, armor, 0, -0.72, 0.03));
    for (let c = -1; c <= 1; c += 1) {
      const claw = cone(0.04, 0.24, bone, c * 0.1, -0.94, 0.18, 5);
      claw.rotation.x = Math.PI / 2.3;
      leg.add(claw);
    }
    group.add(leg);
    legs.push(leg);
  }
  /* cauda segmentada */
  const tail = new THREE.Group();
  tail.position.set(0, 1.18, -1.05);
  let parent: THREE.Group = tail;
  for (let i = 0; i < 4; i += 1) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0 : 0.05, i === 0 ? -0.2 : -0.42);
    const part = cone(0.24 - i * 0.045, 0.55, i % 2 ? armor : fur, 0, 0, -0.2, 7);
    part.rotation.x = -Math.PI / 2.15;
    seg.add(part);
    parent.add(seg);
    parent = seg;
  }
  const tailFlame = cone(0.16, 0.55, trim, 0, 0.12, -0.55, 7);
  tailFlame.rotation.x = -0.9;
  parent.add(tailFlame);
  group.add(tail);
  /* asas do dragão */
  let wingL: THREE.Group | null = null;
  let wingR: THREE.Group | null = null;
  if (kind === "dragon") {
    const makeWing = (side: number) => {
      const wing = new THREE.Group();
      wing.position.set(side * 0.4, 1.62, 0.15);
      for (let i = 0; i < 3; i += 1) {
        const membrane = cone(0.42 - i * 0.08, 1.7 - i * 0.28, armor, side * (0.65 + i * 0.42), 0.42 - i * 0.3, -0.15 - i * 0.18, 6);
        membrane.scale.z = 0.16;
        membrane.rotation.z = side * (1.25 + i * 0.3);
        wing.add(membrane);
      }
      group.add(wing);
      return wing;
    };
    wingL = makeWing(-1);
    wingR = makeWing(1);
  }
  return { group, head, jaw, tail, legs, wingL, wingR, mats };
}

/* ---------------- cenário ---------------- */
function softCircleTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(216,180,254,0.8)");
  grad.addColorStop(1, "rgba(168,85,247,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function portalTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d")!;
  const bg = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  bg.addColorStop(0, "#341163");
  bg.addColorStop(0.45, "#1d0638");
  bg.addColorStop(0.8, "#160530");
  bg.addColorStop(1, "#070213");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(256, 256, 256, 0, Math.PI * 2);
  ctx.fill();
  /* nebulosa roxa */
  for (let i = 0; i < 46; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 215;
    const x = 256 + Math.cos(a) * r;
    const y = 256 + Math.sin(a) * r;
    const rad = 26 + Math.random() * 74;
    const blob = ctx.createRadialGradient(x, y, 2, x, y, rad);
    blob.addColorStop(0, i % 3 ? "rgba(124,58,237,0.30)" : "rgba(168,85,247,0.22)");
    blob.addColorStop(1, "rgba(88,28,135,0)");
    ctx.fillStyle = blob;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  /* braços da espiral */
  ctx.shadowColor = "rgba(192,132,252,0.95)";
  ctx.shadowBlur = 17;
  for (let arm = 0; arm < 3; arm += 1) {
    ctx.beginPath();
    for (let i = 0; i <= 110; i += 1) {
      const t = i / 110;
      const angle = arm * ((Math.PI * 2) / 3) + t * Math.PI * 4.6;
      const r = 14 + t * 218;
      const x = 256 + Math.cos(angle) * r;
      const y = 256 + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = arm === 0 ? "rgba(216,180,254,0.62)" : "rgba(147,51,234,0.55)";
    ctx.lineWidth = arm === 0 ? 6 : 10;
    ctx.lineCap = "round";
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  /* anel de runas */
  ctx.strokeStyle = "rgba(216,180,254,0.9)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(256, 256, 238, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(256, 256, 218, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "rgba(233,213,255,0.95)";
  for (let i = 0; i < 44; i += 1) {
    const a = (i / 44) * Math.PI * 2;
    ctx.save();
    ctx.translate(256 + Math.cos(a) * 228, 256 + Math.sin(a) * 228);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillRect(-2.4, -6 - (i % 3) * 2.4, 4.8, 12 + (i % 3) * 4.8);
    if (i % 2) ctx.fillRect(-6, -1.6, 12, 3.2);
    ctx.restore();
  }
  const core = ctx.createRadialGradient(256, 256, 2, 256, 256, 92);
  core.addColorStop(0, "rgba(233,213,255,0.72)");
  core.addColorStop(0.35, "rgba(147,51,234,0.42)");
  core.addColorStop(1, "rgba(88,28,135,0)");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(256, 256, 64, 0, Math.PI * 2);
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

function facadeTexture(base: string, lit: string): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 512;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, base);
  grad.addColorStop(1, "#07040f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let y = 0; y < 512; y += 64) ctx.fillRect(0, y, 256, 2);
  for (let row = 0; row < 11; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const x = 18 + col * 47;
      const y = 22 + row * 40;
      const on = ((row * 11 + col * 17) % 9) < 4;
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(x - 3, y - 3, 34, 28);
      ctx.fillStyle = on ? lit : "rgba(16,12,34,0.95)";
      ctx.globalAlpha = on ? 0.5 + ((row * 3 + col) % 4) * 0.14 : 1;
      ctx.fillRect(x, y, 28, 22);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(x + 13, y, 2, 22);
    }
  }
  /* térreo: vitrine acesa */
  ctx.fillStyle = "rgba(0,0,0,0.7)";
  ctx.fillRect(0, 462, 256, 50);
  ctx.fillStyle = lit;
  ctx.globalAlpha = 0.75;
  ctx.fillRect(22, 472, 92, 34);
  ctx.fillRect(142, 472, 92, 34);
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function pavementTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#17102c";
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y += 1) {
    for (let x = 0; x < 4; x += 1) {
      ctx.fillStyle = (x + y) % 2 ? "#1a1233" : "#150e29";
      ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    }
  }
  ctx.strokeStyle = "rgba(168,85,247,0.16)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i += 1) {
    ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * 64); ctx.lineTo(256, i * 64); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function signTexture(text: string, color: string): THREE.Texture {
  const vertical = text.includes("\n");
  const c = document.createElement("canvas");
  c.width = vertical ? 128 : 512;
  c.height = vertical ? 512 : 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgba(5,8,28,0.94)";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  ctx.font = "900 58px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = color;
  ctx.shadowBlur = 22;
  ctx.fillStyle = "#ffffff";
  if (vertical) {
    const letters = text.split("\n");
    letters.forEach((ch, i) => ctx.fillText(ch, 64, 64 + i * ((512 - 110) / Math.max(1, letters.length - 1 || 1))));
  } else {
    ctx.fillText(text, 256, 68);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface Action { type: string; start: number; weapon: string; combo: number }

export function Arena3D(props: Arena3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const heroActionRef = useRef<Action>({ type: "idle", start: 0, weapon: "adagas", combo: 0 });
  const enemyActionRef = useRef<Action>({ type: "idle", start: 0, weapon: "", combo: 0 });
  const shadowActionRef = useRef<number>(-10000);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (props.heroAnimKey && props.heroAnim && props.heroAnim !== "idle") {
      heroActionRef.current = { type: props.heroAnim, start: performance.now(), weapon: props.weaponId ?? "adagas", combo: props.combo ?? 0 };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.heroAnimKey]);
  useEffect(() => {
    if (props.enemyAnimKey && props.enemyAnim && props.enemyAnim !== "idle") {
      enemyActionRef.current = { type: props.enemyAnim, start: performance.now(), weapon: "", combo: 0 };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.enemyAnimKey]);
  useEffect(() => {
    if (props.shadowAnimKey) shadowActionRef.current = performance.now();
  }, [props.shadowAnimKey]);

  const { mode, bossKind = "knight", shadowCount = 0, skinId = "street", equipKey = "", showShadows = false, focusHero = false, arenaId = "" } = props;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      setError("WebGL indisponível neste aparelho.");
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const weakDevice = (navigator.hardwareConcurrency || 8) <= 4 || window.innerWidth < 640;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, weakDevice ? 1.3 : 1.6));
    host.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";

    const scene = new THREE.Scene();
    const arenaColors = mode === "battle" ? propsRef.current.arena : undefined;
    scene.background = new THREE.Color(mode === "lobby" ? 0x0b0620 : arenaColors?.sky ?? 0x07030f);
    scene.fog = new THREE.Fog(mode === "lobby" ? 0x120a2c : arenaColors?.fog ?? 0x0a0518, mode === "lobby" ? 13 : 9, mode === "lobby" ? 30 : 22);
    const camera = new THREE.PerspectiveCamera(41, 1, 0.1, 60);

    /* luzes */
    scene.add(new THREE.HemisphereLight(0x8a76d8, 0x140a2a, mode === "lobby" ? 0.95 : 0.62));
    const key = new THREE.DirectionalLight(0xf0eaff, mode === "lobby" ? 2.7 : 2.35);
    key.position.set(-4, 7, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(weakDevice ? 512 : 1024, weakDevice ? 512 : 1024);
    key.shadow.camera.left = -7; key.shadow.camera.right = 7;
    key.shadow.camera.top = 7; key.shadow.camera.bottom = -4;
    key.shadow.bias = -0.0006;
    scene.add(key);
    const rim = new THREE.PointLight(0x38e1ff, 13, 16, 1.8);
    rim.position.set(-5, 3.2, -3.5);
    scene.add(rim);
    const portalLight = new THREE.PointLight(0xa855f7, 42, 18, 1.7);
    portalLight.position.set(mode === "lobby" ? 0 : 2.4, 3.2, mode === "lobby" ? -4.2 : -3.4);
    scene.add(portalLight);
    const heroLight = new THREE.PointLight(0xc084fc, 13, 7, 1.9);
    scene.add(heroLight);

    /* chão da arena (só batalha; no lobby quem manda é a cidade) */
    const stone = std(0x241a3d, 0.92, 0.05);
    const stoneDark = std(0x170f2b, 0.95, 0.04);
    let runeRing: THREE.Mesh | null = null;
    let runeRing2: THREE.Mesh | null = null;
    if (mode === "battle") {
    const floor = mesh(new THREE.CylinderGeometry(5.6, 6.1, 0.32, 36), std(arenaColors?.ground ?? 0x150d2b, 0.34, 0.58), 0, -0.16, 0);
    floor.castShadow = false;
    scene.add(floor);
    runeRing = mesh(
      new THREE.TorusGeometry(3.55, 0.035, 6, 72),
      std(arenaColors?.accent ?? 0xa855f7, 0.4, 0.2, arenaColors?.accent ?? 0xa855f7, 1.7), 0, 0.02, 0,
    );
    runeRing.rotation.x = Math.PI / 2;
    runeRing.castShadow = false;
    scene.add(runeRing);
    runeRing2 = mesh(
      new THREE.TorusGeometry(2.35, 0.022, 6, 60),
      std(arenaColors?.accent2 ?? 0x8b5cf6, 0.4, 0.2, arenaColors?.accent2 ?? 0x8b5cf6, 0.9), 0, 0.02, 0,
    );
    runeRing2.rotation.x = Math.PI / 2;
    runeRing2.castShadow = false;
    scene.add(runeRing2);
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const glyph = box(0.09, 0.03, 0.34, std(arenaColors?.accent2 ?? 0xc084fc, 0.4, 0.2, arenaColors?.accent2 ?? 0xc084fc, 1.4), Math.cos(a) * 2.95, 0.02, Math.sin(a) * 2.95);
      glyph.rotation.y = -a;
      glyph.castShadow = false;
      scene.add(glyph);
    }
    /* pilares quebrados e rochas */
    const pillarSpots: [number, number, number][] = [[-4.6, -2.6, 3.4], [4.7, -2.4, 2.6], [-3.9, -4.2, 4.6], [4.0, -4.4, 5.0], [-5.4, 0.4, 1.7], [5.5, 0.6, 2.1]];
    for (const [px, pz, ph] of pillarSpots) {
      const pillar = box(0.62, ph, 0.62, stone, px, ph / 2 - 0.1, pz);
      pillar.rotation.y = px * 0.12;
      scene.add(pillar);
      scene.add(box(0.86, 0.3, 0.86, stoneDark, px, 0.08, pz));
      const cap = box(0.8, 0.26, 0.8, stone, px + 0.08, ph - 0.02, pz);
      cap.rotation.z = 0.07;
      scene.add(cap);
      const glowLine = box(0.05, ph * 0.8, 0.05, std(arenaColors?.accent ?? 0xa855f7, 0.4, 0.2, arenaColors?.accent ?? 0xa855f7, 1.3), px + 0.33, ph / 2, pz + 0.2);
      glowLine.castShadow = false;
      scene.add(glowLine);
    }
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2 + 0.3;
      const r = 4.4 + (i % 3) * 0.55;
      const rock = mesh(new THREE.DodecahedronGeometry(0.22 + (i % 4) * 0.09, 0), stoneDark, Math.cos(a) * r, 0.12, Math.sin(a) * r - 0.6);
      rock.rotation.set(i, i * 1.7, i * 0.6);
      scene.add(rock);
    }
    }
    /* portal gigante */
    const portal = new THREE.Group();
    portal.position.set(mode === "lobby" ? 0 : 2.55, mode === "lobby" ? 3.35 : 3.05, mode === "lobby" ? -5.1 : -4.3);
    const portalDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.3, 44),
      new THREE.MeshBasicMaterial({ map: portalTexture(), color: 0xb794ff, transparent: true, opacity: 0.97, depthWrite: false, side: THREE.DoubleSide }),
    );
    portal.add(portalDisc);
    const portalRing = mesh(new THREE.TorusGeometry(2.34, 0.08, 8, 60), std(0x9333ea, 0.35, 0.3, 0xa855f7, 1.9));
    portalRing.castShadow = false;
    portal.add(portalRing);
    const portalRing2 = mesh(new THREE.TorusGeometry(2.62, 0.035, 6, 60), std(0xc084fc, 0.35, 0.3, 0xc084fc, 1.5));
    portalRing2.castShadow = false;
    portal.add(portalRing2);
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const shard = cone(0.13, 0.78, stoneDark, Math.cos(a) * 2.85, Math.sin(a) * 2.85, 0.1, 5);
      shard.rotation.z = a - Math.PI / 2;
      portal.add(shard);
    }
    scene.add(portal);

    /* castelo sombrio ao fundo (só batalha) */
    if (mode === "battle") {
    const spireMat = std(0x0d0721, 0.95, 0.04);
    const windowMat = std(0xc084fc, 0.4, 0.1, 0xc084fc, 1.6);
    for (let i = 0; i < 11; i += 1) {
      const sx = -6.4 + i * 1.28;
      const sh2 = 2.6 + ((i * 53) % 5) * 0.85;
      const tower = box(0.72, sh2, 0.72, spireMat, sx, sh2 / 2 - 0.2, -6.1 - (i % 3) * 0.5);
      tower.castShadow = false;
      scene.add(tower);
      const roof = cone(0.58, 1.15, spireMat, sx, sh2 + 0.32, -6.1 - (i % 3) * 0.5, 6);
      roof.castShadow = false;
      scene.add(roof);
      for (let wnd = 0; wnd < 3; wnd += 1) {
        const win = box(0.09, 0.16, 0.03, windowMat, sx + ((wnd % 2) - 0.5) * 0.3, 0.9 + wnd * (sh2 / 3.4), -5.72 - (i % 3) * 0.5);
        win.castShadow = false;
        scene.add(win);
      }
    }
    }
    const floatRocks: THREE.Mesh[] = [];
    for (let i = 0; i < (mode === "lobby" ? 5 : 9); i += 1) {
      const a = (i / 9) * Math.PI * 2 + 0.4;
      const rock = mesh(new THREE.DodecahedronGeometry(0.2 + (i % 3) * 0.13, 0), stoneDark,
        (mode === "lobby" ? 0 : 2.55) + Math.cos(a) * 3.4, (mode === "lobby" ? 3.35 : 3.05) + Math.sin(a) * 2.85, mode === "lobby" ? -4.5 : -3.6);
      rock.rotation.set(i, i * 2.1, i * 0.7);
      scene.add(rock);
      floatRocks.push(rock);
    }
    /* partículas de sombra subindo */
    const pCount = mode === "lobby" ? 90 : 240;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i += 1) {
      pPos[i * 3] = (Math.random() - 0.5) * 11;
      pPos[i * 3 + 1] = Math.random() * 5.2;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 7 - 0.8;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
      size: mode === "lobby" ? 0.08 : 0.11, map: softCircleTexture(), transparent: true, opacity: mode === "lobby" ? 0.45 : 0.75,
      depthWrite: false, blending: THREE.AdditiveBlending, color: 0xc084fc,
    }));
    scene.add(particles);

    /* ---- Cidade das Sombras (lobby explorável) ---- */
    interface Walker { group: THREE.Group; legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number; dir: number }
    const npcs: Walker[] = [];
    const mobs: { group: THREE.Group; head: THREE.Group; cx: number; cz: number; r: number; speed: number; phase: number }[] = [];
    const poiRings: THREE.Mesh[] = [];
    const POIS = [
      { id: "ferreiro", x: -4.6, z: -1.7 },
      { id: "loja", x: 4.6, z: -1.7 },
      { id: "guilda", x: -4.6, z: 2.9 },
      { id: "portal", x: 0, z: -3.5 },
      { id: "legiao", x: 4.6, z: 2.9 },
    ];
    if (mode === "lobby") {
      /* céu: lua e estrelas */
      const moon = new THREE.Mesh(new THREE.CircleGeometry(1.15, 36), new THREE.MeshBasicMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0.92, fog: false }));
      moon.position.set(-7.5, 8.6, -14);
      scene.add(moon);
      const moonGlow = new THREE.Mesh(new THREE.CircleGeometry(1.9, 36), new THREE.MeshBasicMaterial({ map: softCircleTexture(), color: 0xa855f7, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
      moonGlow.position.set(-7.5, 8.6, -14.2);
      scene.add(moonGlow);
      const starPos = new Float32Array(260 * 3);
      for (let i = 0; i < 260; i += 1) {
        starPos[i * 3] = (Math.random() - 0.5) * 34;
        starPos[i * 3 + 1] = 4.5 + Math.random() * 9;
        starPos[i * 3 + 2] = -13 - Math.random() * 4;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
      scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.07, color: 0xdbeafe, transparent: true, opacity: 0.85, fog: false })));

      /* chão: praça de pedra + avenida central até o portal */
      const ground = mesh(new THREE.BoxGeometry(26, 0.18, 18), new THREE.MeshStandardMaterial({ map: pavementTexture(), roughness: 0.5, metalness: 0.3 }), 0, -0.1, -0.6);
      ground.castShadow = false;
      scene.add(ground);
      const avenue = mesh(new THREE.BoxGeometry(3.6, 0.045, 13.5), std(0x0d0820, 0.35, 0.5), 0, 0.02, -0.4);
      avenue.castShadow = false;
      scene.add(avenue);
      const crossStreet = mesh(new THREE.BoxGeometry(19, 0.04, 2.6), std(0x0d0820, 0.4, 0.45), 0, 0.015, 1.1);
      crossStreet.castShadow = false;
      scene.add(crossStreet);
      const curbMat = std(0x2c1e52, 0.7, 0.25);
      for (const side of [-1, 1]) {
        const curb = box(0.22, 0.1, 13.5, curbMat, side * 1.92, 0.05, -0.4);
        curb.castShadow = false;
        scene.add(curb);
        const glowEdge = box(0.07, 0.035, 13.5, std(0xa855f7, 0.4, 0.2, 0xa855f7, 1.25), side * 1.78, 0.055, -0.4);
        glowEdge.castShadow = false;
        scene.add(glowEdge);
      }
      /* faixa central tracejada + faixa de pedestres */
      const dashMat = std(0xe9d5ff, 0.5, 0.1, 0xc084fc, 0.55);
      for (let i = 0; i < 7; i += 1) {
        const dash = box(0.16, 0.025, 0.85, dashMat, 0, 0.05, 4.6 - i * 1.45);
        dash.castShadow = false;
        scene.add(dash);
      }
      for (let i = 0; i < 5; i += 1) {
        const stripe = box(0.5, 0.025, 1.9, dashMat, -1.35 + i * 0.68, 0.05, 1.1);
        stripe.castShadow = false;
        scene.add(stripe);
      }
      /* praça do portal: plataforma em degraus + anel de runas no chão */
      const plaza = mesh(new THREE.CylinderGeometry(3.1, 3.45, 0.22, 40), std(0x1d133d, 0.4, 0.5), 0, 0.08, -4.7);
      plaza.castShadow = false;
      scene.add(plaza);
      const plazaStep = mesh(new THREE.CylinderGeometry(3.65, 3.9, 0.12, 40), std(0x160e30, 0.5, 0.4), 0, 0.03, -4.7);
      plazaStep.castShadow = false;
      scene.add(plazaStep);
      const plazaRing = mesh(new THREE.TorusGeometry(2.55, 0.04, 6, 64), std(0xa855f7, 0.4, 0.2, 0xa855f7, 1.7), 0, 0.21, -4.7);
      plazaRing.rotation.x = Math.PI / 2;
      plazaRing.castShadow = false;
      scene.add(plazaRing);
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const glyph = box(0.1, 0.03, 0.4, std(0xc084fc, 0.4, 0.2, 0xc084fc, 1.5), Math.cos(a) * 2.15, 0.2, -4.7 + Math.sin(a) * 2.15);
        glyph.rotation.y = -a;
        glyph.castShadow = false;
        scene.add(glyph);
      }
      /* obeliscos flanqueando o portal */
      for (const side of [-1, 1]) {
        const ob = box(0.55, 4.4, 0.55, stone, side * 3.35, 2.2, -4.9);
        ob.rotation.y = side * 0.12;
        scene.add(ob);
        scene.add(cone(0.42, 0.85, stoneDark, side * 3.35, 4.8, -4.9, 4));
        scene.add(ball(0.14, std(0xc084fc, 0.35, 0.2, 0xa855f7, 2.1), side * 3.35, 5.35, -4.9, 10, 8));
        const runeLine = box(0.07, 3.6, 0.07, std(0xa855f7, 0.4, 0.2, 0xa855f7, 1.5), side * 3.35, 2.2, -4.6);
        runeLine.castShadow = false;
        scene.add(runeLine);
        scene.add(box(0.95, 0.4, 0.95, stoneDark, side * 3.35, 0.2, -4.9));
      }

      /* prédios alinhados dos dois lados da avenida, com cornija e telhado */
      const facades = [
        new THREE.MeshStandardMaterial({ map: facadeTexture("#1c1338", "#d8b4fe"), roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ map: facadeTexture("#12203d", "#7dd3fc"), roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ map: facadeTexture("#251233", "#f0abfc"), roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ map: facadeTexture("#171233", "#fde68a"), roughness: 0.85 }),
      ];
      const roofMat = std(0x0d0721, 0.95, 0.04);
      const buildingSpots: [number, number, number, number][] = [
        [-8.8, -6.4, 3.0, 7.6], [-5.7, -6.7, 2.6, 5.6], [5.7, -6.7, 2.6, 6.4], [8.8, -6.4, 3.0, 8.4],
        [-8.9, -2.9, 2.8, 6.0], [8.9, -2.9, 2.8, 5.4], [-9.0, 0.6, 2.9, 4.8], [9.0, 0.6, 2.9, 5.2],
        [-8.8, 4.2, 3.1, 4.0], [8.8, 4.2, 3.1, 4.4], [-5.9, 5.6, 2.7, 3.4], [5.9, 5.6, 2.7, 3.7],
      ];
      buildingSpots.forEach(([bx, bz, bw, bh], i) => {
        const b = mesh(new THREE.BoxGeometry(bw, bh, bw), facades[i % facades.length]!, bx, bh / 2 - 0.05, bz);
        scene.add(b);
        const cornice = box(bw + 0.28, 0.22, bw + 0.28, stone, bx, bh + 0.02, bz);
        scene.add(cornice);
        const roof = cone(bw * 0.72, 1.15, roofMat, bx, bh + 0.68, bz, 4);
        roof.rotation.y = Math.PI / 4;
        scene.add(roof);
        scene.add(ball(0.085, std(0xc084fc, 0.4, 0.2, 0xc084fc, 1.9), bx, bh + 1.32, bz, 8, 8));
        if (i % 3 === 0) scene.add(cyl(0.03, 0.03, 1.1, stoneDark, bx + bw * 0.3, bh + 0.7, bz, 6));
      });
      /* letreiros neon verticais nos prédios da avenida */
      const neonSigns: [number, number, string, string][] = [
        [-7.35, -2.9, "HOTEL", "#ff2ea6"], [7.35, -2.9, "BAR", "#38e1ff"],
        [-7.4, 0.6, "FORJA", "#ff8a3c"], [7.4, 0.6, "LOJA", "#ffc93c"],
      ];
      for (const [nx, nz, label, color] of neonSigns) {
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(0.62, 2.5),
          new THREE.MeshBasicMaterial({ map: signTexture(label.split("").join("\n"), color), transparent: true }),
        );
        sign.position.set(nx, 3.1, nz);
        sign.rotation.y = nx < 0 ? 0.5 : -0.5;
        scene.add(sign);
      }

      /* postes com braço e globo luminoso, em fileira organizada */
      const lampSpots: [number, number][] = [[-2.6, -2.6], [2.6, -2.6], [-2.6, 0.4], [2.6, 0.4], [-2.6, 3.6], [2.6, 3.6], [-6.6, 1.1], [6.6, 1.1]];
      for (const [lx, lz] of lampSpots) {
        scene.add(cyl(0.05, 0.075, 2.7, stoneDark, lx, 1.35, lz, 8));
        scene.add(cyl(0.16, 0.2, 0.22, stone, lx, 0.11, lz, 8));
        const armDir = lx < 0 ? 1 : -1;
        const arm = box(0.72, 0.06, 0.06, stoneDark, lx + armDir * 0.32, 2.72, lz);
        scene.add(arm);
        const lamp = ball(0.16, std(0xe9d5ff, 0.3, 0.1, 0xa855f7, 2.4), lx + armDir * 0.66, 2.58, lz, 11, 9);
        lamp.castShadow = false;
        scene.add(lamp);
        const glow = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), new THREE.MeshBasicMaterial({ map: softCircleTexture(), color: 0xa855f7, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
        glow.position.set(lx + armDir * 0.66, 2.58, lz + 0.05);
        scene.add(glow);
      }
      /* árvores sombrias em canteiros + bancos ao longo da avenida */
      for (const [tx, tz] of [[-3.4, -3.9], [3.4, -3.9], [-3.4, 2.1], [3.4, 2.1], [-6.8, -0.6], [6.8, -0.6]] as [number, number][]) {
        scene.add(cyl(0.55, 0.65, 0.42, stone, tx, 0.21, tz, 10));
        const trunk = cyl(0.09, 0.14, 1.5, std(0x1c1026, 0.9, 0.05), tx, 1.1, tz, 7);
        trunk.rotation.z = tx < 0 ? 0.07 : -0.07;
        scene.add(trunk);
        const canopyM = std(0x2a1450, 0.85, 0.08, 0x581c87, 0.35);
        const c1 = ball(0.72, canopyM, tx, 2.25, tz, 11, 9);
        c1.scale.y = 1.15;
        const c2 = ball(0.5, canopyM, tx + 0.42, 1.95, tz + 0.15, 10, 8);
        const c3 = ball(0.46, canopyM, tx - 0.4, 2.0, tz - 0.12, 10, 8);
        scene.add(c1, c2, c3);
        scene.add(ball(0.07, std(0xc084fc, 0.4, 0.1, 0xa855f7, 1.8), tx + 0.3, 2.5, tz + 0.45, 7, 7));
      }
      for (const [bx2, bz2] of [[-3.1, -0.9], [3.1, -0.9], [-3.1, 4.6], [3.1, 4.6]] as [number, number][]) {
        const bench = new THREE.Group();
        bench.position.set(bx2, 0, bz2);
        bench.rotation.y = bx2 < 0 ? Math.PI / 2 : -Math.PI / 2;
        bench.add(box(1.5, 0.09, 0.45, std(0x33204f, 0.8, 0.15), 0, 0.48, 0));
        bench.add(box(1.5, 0.4, 0.08, std(0x2a1a45, 0.8, 0.15), 0, 0.78, -0.22));
        for (const px of [-0.62, 0.62]) bench.add(box(0.09, 0.48, 0.42, stoneDark, px, 0.24, 0));
        scene.add(bench);
      }

      /* pontos de interação: ferreiro, loja, guilda, legião (simétricos) */
      const stall = (x: number, z: number, label: string, color: string, awning: number, rotY = 0) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = rotY;
        g.add(box(2.5, 1.0, 1.15, std(0x241636, 0.85, 0.1), 0, 0.5, 0.3));
        g.add(box(2.7, 0.12, 1.35, std(0x3b2158, 0.7, 0.2), 0, 1.05, 0.3));
        g.add(box(2.5, 1.9, 0.14, std(0x1a1030, 0.9, 0.08), 0, 1.55, -0.45));
        for (const px of [-1.18, 1.18]) g.add(cyl(0.06, 0.06, 2.5, stoneDark, px, 1.25, 0.88, 7));
        const canopy = box(2.95, 0.1, 1.85, std(awning, 0.75, 0.08), 0, 2.56, 0.4);
        canopy.rotation.x = 0.2;
        g.add(canopy);
        for (let i = 0; i < 5; i += 1) {
          const stripe = box(0.3, 0.11, 1.86, std(0xe9d5ff, 0.8, 0.05), -1.18 + i * 0.59, 2.57, 0.4);
          stripe.rotation.x = 0.2;
          g.add(stripe);
        }
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(2.45, 0.6),
          new THREE.MeshBasicMaterial({ map: signTexture(label, color), transparent: true }),
        );
        sign.position.set(0, 3.12, 0.72);
        g.add(sign);
        g.add(cyl(0.3, 0.34, 0.72, std(0x2c1a45, 0.85, 0.1), -1.6, 0.36, 0.7, 9));
        g.add(box(0.55, 0.55, 0.55, std(0x33204f, 0.85, 0.1), 1.6, 0.28, 0.7));
        scene.add(g);
        return g;
      };
      const forge = stall(-4.6, -2.6, "FERREIRO", "#ff8a3c", 0x4a1d12, 0.32);
      const anvil = box(0.62, 0.3, 0.3, std(0x3a3f52, 0.35, 0.85), 0, 1.28, 0.3);
      forge.add(anvil);
      const anvilTip = cone(0.16, 0.42, std(0x3a3f52, 0.35, 0.85), 0.42, 1.28, 0.3, 6);
      anvilTip.rotation.z = -Math.PI / 2;
      forge.add(anvilTip);
      const coals = ball(0.34, std(0xff6a00, 0.5, 0.1, 0xff6a00, 2.4), -0.78, 1.18, 0.3, 10, 8);
      coals.scale.y = 0.55;
      forge.add(coals);
      for (let i = 0; i < 3; i += 1) {
        const sword = box(0.05, 0.85, 0.03, std(0xb9c4d8, 0.3, 0.9), 0.65 + i * 0.22, 1.55, 0.28);
        sword.rotation.z = 0.22;
        forge.add(sword);
      }
      const shop = stall(4.6, -2.6, "LOJA · SKINS", "#38e1ff", 0x12314d, -0.32);
      for (let i = 0; i < 3; i += 1) {
        shop.add(ball(0.17, std([0xa855f7, 0xff2ea6, 0xffc93c][i]!, 0.3, 0.3, [0xa855f7, 0xff2ea6, 0xffc93c][i]!, 1.5), -0.6 + i * 0.6, 1.36, 0.3, 10, 8));
        shop.add(cyl(0.05, 0.07, 0.22, stoneDark, -0.6 + i * 0.6, 1.16, 0.3, 7));
      }
      const guildHall = stall(-4.6, 3.8, "GUILDA", "#ffc93c", 0x2e2410, 0.55);
      guildHall.add(box(0.08, 1.5, 0.08, stoneDark, 0, 2.2, -0.3));
      const banner = box(0.85, 1.05, 0.04, std(0x4a3410, 0.85, 0.1), 0.45, 2.35, -0.3);
      guildHall.add(banner);
      guildHall.add(ball(0.16, std(0xffc93c, 0.4, 0.3, 0xffc93c, 1.2), 0.45, 2.45, -0.26, 9, 8));
      const legionPost = stall(4.6, 3.8, "LEGIÃO", "#c084fc", 0x2a1450, -0.55);
      for (const side of [-1, 1]) {
        const statue = cone(0.34, 1.5, std(0x140b28, 0.9, 0.1), side * 1.05, 0.95, 0.55, 8);
        legionPost.add(statue);
        legionPost.add(ball(0.2, std(0x140b28, 0.9, 0.1), side * 1.05, 1.82, 0.55, 9, 8));
        legionPost.add(ball(0.035, std(0xc084fc, 0.3, 0.1, 0xc084fc, 2.2), side * 1.05 - 0.07, 1.84, 0.72, 6, 6));
        legionPost.add(ball(0.035, std(0xc084fc, 0.3, 0.1, 0xc084fc, 2.2), side * 1.05 + 0.07, 1.84, 0.72, 6, 6));
      }
      for (const poi of POIS) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.6, 0.78, 36),
          new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(poi.x, 0.07, poi.z);
        scene.add(ring);
        poiRings.push(ring);
      }
      /* vida na cidade, sem poluir: 3 caçadores nas calçadas, 2 mobs longe nas bordas */
      const npcColors: [number, number][] = [
        [0x1d2b4d, 0x38b6ff], [0x33162b, 0xff2ea6], [0x123324, 0x4ade80],
      ];
      npcColors.forEach(([coatColor, accentColor], i) => {
        const rig = buildHumanoid({
          coat: coatColor, trim: accentColor, skin: 0xd9a37e, hair: i % 2 ? 0x2a1a12 : 0x0d0d1c, accent: accentColor,
        });
        rig.group.scale.setScalar(0.96);
        showWeapon(rig, i === 0 ? "katana" : "adagas");
        scene.add(rig.group);
        npcs.push({
          group: rig.group, legL: rig.legL, legR: rig.legR, armL: rig.armL, armR: rig.armR,
          cx: i === 1 ? 0 : (i === 0 ? -6.4 : 6.4), cz: i === 1 ? 1.1 : -0.4,
          rx: i === 1 ? 5.8 : 0.01, rz: i === 1 ? 0.01 : 3.6,
          speed: 0.13 + i * 0.02, phase: i * 2.2, dir: i % 2 ? 1 : -1,
        });
      });
      for (let i = 0; i < 2; i += 1) {
        const beast = buildQuad("beast", i % 2 ? 0xff2ea6 : 0xa855f7);
        beast.group.scale.setScalar(0.46);
        scene.add(beast.group);
        mobs.push({
          group: beast.group, head: beast.head,
          cx: i === 0 ? -7.2 : 7.2, cz: -4.6,
          r: 0.95, speed: 0.4 + i * 0.08, phase: i * 2.6,
        });
      }
    }

    /* ---- personagens ---- */
    const skinColors = propsRef.current.skin ?? { coat: 0x100d1e, trim: 0xa855f7, accent: 0xc084fc, hair: 0x07070f };
    const equipVisual = propsRef.current.equipVisual ?? {};
    const hero = buildHumanoid({
      coat: equipVisual.coat ?? skinColors.coat, trim: equipVisual.accent ?? skinColors.trim, skin: 0xc98d64, hair: skinColors.hair, accent: equipVisual.accent ?? skinColors.accent, hero: true,
      winged: !!equipVisual.wings, crown: !!equipVisual.crown, horned: !!equipVisual.horned, equip: equipVisual,
    });
    const heroBase = mode === "lobby"
      ? { x: 0, z: 2.05, rotY: 0.22, scale: 1.16 }
      : { x: -1.72, z: 0.25, rotY: 1.08, scale: 1.12 };
    hero.group.position.set(heroBase.x, 0, heroBase.z);
    hero.group.rotation.y = heroBase.rotY;
    hero.group.scale.setScalar(heroBase.scale);
    scene.add(hero.group);
    const auraFlames: THREE.Mesh[] = [];
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.72, 6),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0xa855f7 : 0xd946ef, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      flame.position.set(Math.cos(a) * 0.42, 0.42, Math.sin(a) * 0.34);
      flame.rotation.z = Math.cos(a) * 0.42;
      flame.rotation.x = -Math.sin(a) * 0.42;
      hero.group.add(flame);
      auraFlames.push(flame);
    }

    const shadows: Rig[] = [];
    const shadowSpots = mode === "lobby"
      ? [[-1.7, 0.9, 1.0], [1.7, 0.9, 1.05], [0, 0.35, 0.94]]
      : [[-2.85, -0.75, 0.92], [-2.6, 0.95, 0.84], [-3.3, 0.1, 0.78]];
    /* cidade limpa: exército só na batalha e na aba Legião */
    const shownShadows = mode === "battle" || propsRef.current.showShadows ? Math.min(3, shadowCount) : 0;
    for (let i = 0; i < shownShadows; i += 1) {
      const sh = buildHumanoid({
        coat: 0x0b0817, trim: 0xa855f7, skin: 0x0b0817, hair: 0x0b0817, accent: 0xc084fc, shadow: true, horned: true, bulky: 1.24,
      });
      const spot = shadowSpots[i] ?? shadowSpots[0]!;
      sh.group.position.set(spot[0]!, 0, spot[1]!);
      sh.group.rotation.y = mode === "lobby" ? 0.38 : 1.05;
      sh.group.scale.setScalar(spot[2]!);
      showWeapon(sh, "sombra");
      scene.add(sh.group);
      shadows.push(sh);
    }
    /* chefão */
    let bossRig: Rig | null = null;
    let bossQuad: Quad | null = null;
    const bossAccent = new THREE.Color(propsRef.current.bossColor ?? "#a855f7").getHex();
    if (mode === "battle") {
      if (bossKind === "beast" || bossKind === "dragon" || bossKind === "serpent") {
        bossQuad = buildQuad(bossKind === "serpent" ? "beast" : bossKind, bossAccent);
        bossQuad.group.scale.set(bossKind === "serpent" ? 1.5 : bossKind === "dragon" ? 1.18 : 1.22, bossKind === "serpent" ? 0.82 : bossKind === "dragon" ? 1.18 : 1.22, bossKind === "serpent" ? 0.9 : bossKind === "dragon" ? 1.18 : 1.22);
      } else {
        bossRig = buildHumanoid({
          coat: bossKind === "queen" ? 0x12314d : bossKind === "angel" ? 0x2a2140 : bossKind === "golem" ? 0x3a332a : bossKind === "reaper" ? 0x12081f : 0x1c1030,
          trim: bossAccent,
          skin: bossKind === "demon" ? 0x8a4a52 : bossKind === "golem" ? 0x6b5f4c : bossKind === "reaper" ? 0xd8d2e8 : 0xe8d8c8,
          hair: bossKind === "queen" ? 0xbfe9ff : 0x14101f,
          accent: bossAccent,
          horned: bossKind === "knight" || bossKind === "demon" || bossKind === "golem",
          winged: bossKind === "angel" || bossKind === "demon" || bossKind === "reaper",
          crown: bossKind === "queen",
          halo: bossKind === "angel" || bossKind === "reaper",
          robe: bossKind === "queen" || bossKind === "angel" || bossKind === "reaper",
          bulky: bossKind === "golem" ? 1.55 : bossKind === "demon" ? 1.32 : bossKind === "knight" ? 1.22 : bossKind === "reaper" ? 0.92 : 1.02,
          staff: bossKind === "queen" || bossKind === "angel" || bossKind === "reaper",
          shadow: bossKind === "knight" || bossKind === "reaper",
        });
        bossRig.group.scale.setScalar(bossKind === "golem" ? 1.58 : bossKind === "demon" ? 1.42 : bossKind === "reaper" ? 1.46 : 1.34);
        if (!bossRig.weapons.right.cajado) showWeapon(bossRig, "sombra");
      }
      const bossGroup = bossRig ? bossRig.group : bossQuad!.group;
      bossGroup.position.set(1.78, 0, -0.15);
      bossGroup.rotation.y = bossQuad ? -Math.PI / 2 - 0.28 : -1.08;
      scene.add(bossGroup);
    }
    const bossGroup = bossRig?.group ?? bossQuad?.group ?? null;
    const bossMats = bossRig?.mats ?? bossQuad?.mats ?? [];
    const bossEmissive = bossMats.map((m) => ({ hex: m.emissive.getHex(), intensity: m.emissiveIntensity }));

    /* anel de aviso do golpe pesado */
    const warnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.05, 40),
      new THREE.MeshBasicMaterial({ color: 0xff2e4d, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.position.set(1.78, 0.04, -0.15);
    scene.add(warnRing);
    /* aura sob o herói */
    const heroAura = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 36),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
    );
    heroAura.rotation.x = -Math.PI / 2;
    heroAura.position.set(heroBase.x, 0.035, heroBase.z);
    scene.add(heroAura);

    /* arcos de corte */
    interface Slash { mesh: THREE.Mesh; start: number; dur: number }
    const slashes: Slash[] = [];
    const slashColors: Record<string, number> = {
      adagas: 0xc084fc, katana: 0x38e1ff, "espada-grande": 0xffc93c, foice: 0x4ade80, punhos: 0xff2ea6, arco: 0x7dd3fc, cajado: 0xe879f9,
    };
    function spawnSlash(x: number, y: number, color: number, big = 1) {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(0.95 * big, 0.055 * big, 6, 30, 2.2),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      m.position.set(x, y, 0.55);
      m.rotation.z = Math.random() * 2.4 - 1.2;
      m.rotation.y = -0.35;
      scene.add(m);
      slashes.push({ mesh: m, start: performance.now(), dur: 300 });
    }
    /* faíscas de impacto */
    const sparkCount = 42;
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkVel = new Float32Array(sparkCount * 3);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
    const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
      size: 0.09, map: softCircleTexture(), transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe9a8,
    }));
    scene.add(sparks);
    let sparkStart = -10000;
    function burst(x: number, y: number) {
      for (let i = 0; i < sparkCount; i += 1) {
        sparkPos[i * 3] = x; sparkPos[i * 3 + 1] = y; sparkPos[i * 3 + 2] = 0.5;
        sparkVel[i * 3] = (Math.random() - 0.25) * 4.4;
        sparkVel[i * 3 + 1] = Math.random() * 3.6 - 0.6;
        sparkVel[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
      }
      sparkGeo.attributes.position!.needsUpdate = true;
      sparkStart = performance.now();
    }

    /* pose base + idle de um humanoide */
    function poseIdle(rig: Rig, t: number, phaseOff: number, aggressive = false, relaxed = false) {
      const bob = Math.sin(t * 2.1 + phaseOff) * 0.035;
      rig.hips.position.y = 1.04 + bob;
      rig.hips.rotation.y = Math.sin(t * 1.1 + phaseOff) * 0.08;
      rig.torso.rotation.x = aggressive ? 0.16 : 0.06 + Math.sin(t * 2.1 + phaseOff) * 0.03;
      rig.torso.rotation.y = Math.sin(t * 1.3 + phaseOff) * 0.1;
      rig.head.rotation.y = Math.sin(t * 0.9 + phaseOff) * 0.14;
      rig.head.rotation.x = aggressive ? 0.14 : 0.02;
      const sway = Math.sin(t * 2.1 + phaseOff) * 0.14;
      if (relaxed) {
        /* postura adulta e confiante na cidade: ereto, braços soltos, pernas firmes */
        rig.torso.rotation.x = 0.03;
        rig.head.rotation.x = -0.03;
        rig.armL.rotation.set(-0.1 + sway * 0.4, 0, 0.16);
        rig.armR.rotation.set(-0.14 - sway * 0.4, 0, -0.16);
        rig.foreL.rotation.set(-0.32, 0, 0.05);
        rig.foreR.rotation.set(-0.4, 0, -0.05);
        rig.legL.rotation.set(0.1, 0, 0.05);
        rig.legR.rotation.set(-0.12, 0, -0.05);
        rig.shinL.rotation.x = -0.12;
        rig.shinR.rotation.x = -0.08;
      } else {
        rig.armL.rotation.set(aggressive ? -0.85 : -0.32 + sway, 0, 0.34);
        rig.armR.rotation.set(aggressive ? -0.55 : -0.5 - sway, 0, -0.34);
        rig.foreL.rotation.set(-0.75, 0, 0.1);
        rig.foreR.rotation.set(-0.95, 0, -0.1);
        rig.legL.rotation.set(0.34, 0, 0.07);
        rig.legR.rotation.set(-0.4, 0, -0.07);
        rig.shinL.rotation.x = -0.42;
        rig.shinR.rotation.x = -0.3;
      }
      rig.tailL.rotation.x = 0.24 + Math.sin(t * 2.4 + phaseOff) * 0.1;
      rig.tailR.rotation.x = 0.24 + Math.cos(t * 2.2 + phaseOff) * 0.1;
      if (rig.wingL && rig.wingR) {
        const flap = Math.sin(t * 1.7 + phaseOff) * 0.16;
        rig.wingL.rotation.z = 0.22 + flap;
        rig.wingR.rotation.z = -0.22 - flap;
      }
    }

    /* andar pelo lobby */
    const heroPos = { x: heroBase.x, z: heroBase.z };
    let heroFacing = heroBase.rotY;
    let walkPhase = 0;
    let walking = false;
    const shadowPos = shadows.map((sh) => ({ x: sh.group.position.x, z: sh.group.position.z }));
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => { keys.add(e.key.toLowerCase()); };
    const onKeyUp = (e: KeyboardEvent) => { keys.delete(e.key.toLowerCase()); };
    if (mode === "lobby") {
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("keyup", onKeyUp);
    }
    let lastPoi: string | null = null;
    let lastHeroKey = 0;
    let lastEnemyKey = 0;
    let lastShadowAt = -10000;
    let lobbySlashAt = performance.now() + 2600;
    let shake = 0;
    let flashUntil = 0;
    const clock = new THREE.Clock();
    let raf = 0;
    let disposed = false;

    function resize() {
      const w = host!.clientWidth || 360;
      const h = host!.clientHeight || 320;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    function frame() {
      if (disposed) return;
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      try {
        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.elapsedTime;
        const now = performance.now();
        const p = propsRef.current;
        const weaponId = p.weaponId ?? "adagas";
        showWeapon(hero, weaponId);
        if (p.equipVisual?.shield && hero.weapons.left.escudo) hero.weapons.left.escudo.visible = true;

        /* cenário vivo */
        portalDisc.rotation.z -= dt * (p.cinematic ? 2.6 : 0.55);
        portalRing.rotation.z += dt * 0.35;
        portalRing2.rotation.z -= dt * 0.22;
        const portalPulse = 1 + Math.sin(t * 2.2) * 0.03 + (p.cinematic ? 0.16 : 0);
        portal.scale.setScalar(portalPulse);
        floatRocks.forEach((rock, i) => {
          rock.position.y += Math.sin(t * 0.9 + i * 1.7) * dt * 0.16;
          rock.rotation.y += dt * 0.24;
          rock.rotation.x += dt * 0.11;
        });
        if (runeRing) runeRing.rotation.z += dt * 0.18;
        if (runeRing2) runeRing2.rotation.z -= dt * 0.26;
        portalLight.intensity = 40 + Math.sin(t * 3.1) * 9 + (p.cinematic ? 55 : 0);
        const pos = pGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pCount; i += 1) {
          let y = pos.getY(i) + dt * (0.32 + (i % 5) * 0.07);
          if (y > 5.4) y = 0.05;
          pos.setY(i, y);
          pos.setX(i, pos.getX(i) + Math.sin(t * 1.4 + i) * dt * 0.12);
        }
        pos.needsUpdate = true;

        /* lobby: herói treina sozinho de tempos em tempos */
        if (mode === "lobby" && !walking && now > lobbySlashAt) {
          heroActionRef.current = { type: "attack", start: now, weapon: "adagas", combo: Math.floor(Math.random() * 4) };
          lobbySlashAt = now + 4200 + Math.random() * 2200;
          spawnSlash(heroPos.x + 1.2, 2.0, 0xc084fc, 1.1);
        }

        /* ---- herói ---- */
        poseIdle(hero, t, 0, mode === "battle" && p.phase === "fight", mode === "lobby" && !walking);
        let heroX = heroBase.x;
        let heroY = 0;
        let heroRotY = heroBase.rotY;
        const ha = heroActionRef.current;
        const durations: Record<string, number> = {
          adagas: 300, katana: 420, "espada-grande": 620, foice: 560, punhos: 380, arco: 460, cajado: 520,
        };
        let dur = durations[ha.weapon] ?? 380;
        if (ha.type === "air") dur = 640;
        if (ha.type === "dash") dur = 420;
        if (ha.type === "hurt") dur = 420;
        const hp2 = clamp((now - ha.start) / dur, 0, 1);
        const swing = Math.sin(hp2 * Math.PI);
        if (hp2 < 1 && ha.type !== "idle") {
          if (ha.type === "attack") {
            heroX += swing * (ha.weapon === "espada-grande" ? 1.55 : 1.85);
            if (ha.weapon === "adagas") {
              const first = ha.combo % 2 === 0;
              hero.armR.rotation.x = first ? lerp(-2.7, 0.7, easeOut(hp2)) : -0.5;
              hero.armL.rotation.x = first ? -0.6 : lerp(-2.7, 0.7, easeOut(hp2));
              hero.foreR.rotation.x = -0.4 - swing * 0.7;
              hero.foreL.rotation.x = -0.4 - swing * 0.7;
              hero.torso.rotation.y = (first ? -0.65 : 0.65) * swing;
            } else if (ha.weapon === "katana") {
              const chop = hp2 < 0.4 ? lerp(-0.5, -3.0, hp2 / 0.4) : lerp(-3.0, 0.55, easeOut((hp2 - 0.4) / 0.6));
              hero.armR.rotation.x = chop;
              hero.armL.rotation.x = chop + 0.25;
              hero.foreR.rotation.x = -0.25;
              hero.foreL.rotation.x = -0.45;
              hero.torso.rotation.x = 0.12 + swing * 0.42;
            } else if (ha.weapon === "espada-grande") {
              const chop = hp2 < 0.45 ? lerp(-0.5, -3.25, hp2 / 0.45) : lerp(-3.25, 0.8, easeOut((hp2 - 0.45) / 0.55));
              hero.armR.rotation.x = chop;
              hero.armL.rotation.x = chop + 0.3;
              heroY += Math.sin(clamp(hp2 * 1.15, 0, 1) * Math.PI) * 0.55;
              hero.torso.rotation.x = 0.1 + swing * 0.55;
              if (hp2 > 0.68 && hp2 < 0.8) shake = Math.max(shake, 0.16);
            } else if (ha.weapon === "foice") {
              heroRotY += easeOut(hp2) * Math.PI * 2;
              hero.armR.rotation.set(-1.5, 0, -1.25);
              hero.armL.rotation.set(-1.5, 0, 1.25);
              hero.foreR.rotation.x = -0.15;
              hero.foreL.rotation.x = -0.15;
              heroY += swing * 0.22;
            } else {
              const punch = Math.sin(hp2 * Math.PI * 4);
              hero.armR.rotation.x = punch > 0 ? -1.65 : -0.55;
              hero.armL.rotation.x = punch > 0 ? -0.55 : -1.65;
              hero.foreR.rotation.x = punch > 0 ? -0.08 : -1.5;
              hero.foreL.rotation.x = punch > 0 ? -1.5 : -0.08;
              hero.torso.rotation.y = punch * 0.5;
              heroX += Math.abs(punch) * 0.22;
            }
            hero.legL.rotation.x = 0.7 * swing;
            hero.legR.rotation.x = -0.75 * swing;
          } else if (ha.type === "air") {
            heroX += swing * 1.9;
            heroY += swing * 1.35;
            hero.torso.rotation.x = -0.35 + hp2 * 0.95;
            hero.armR.rotation.x = lerp(-3.1, 0.9, easeOut(hp2));
            hero.armL.rotation.x = lerp(-2.6, 0.5, easeOut(hp2));
            hero.legL.rotation.x = 0.95;
            hero.legR.rotation.x = -0.55;
            hero.shinL.rotation.x = -1.25;
            hero.shinR.rotation.x = -0.9;
            if (hp2 > 0.72 && hp2 < 0.85) shake = Math.max(shake, 0.13);
          } else if (ha.type === "dash") {
            heroX -= swing * 1.5;
            heroY += swing * 0.16;
            hero.torso.rotation.x = 0.55 * swing;
            hero.armL.rotation.x = 0.9 * swing;
            hero.armR.rotation.x = 0.9 * swing;
            hero.legL.rotation.x = 1.05 * swing;
            hero.legR.rotation.x = -1.0 * swing;
            heroAura.material.opacity = 0.5 + swing * 0.45;
          } else if (ha.type === "hurt") {
            heroX -= swing * 0.55;
            hero.torso.rotation.x = -0.42 * swing;
            hero.armL.rotation.z = 0.34 + swing * 0.85;
            hero.armR.rotation.z = -0.34 - swing * 0.85;
            shake = Math.max(shake, swing * 0.12);
          }
        }
        if (p.cinematic) {
          heroY += 0.3 + Math.sin(t * 5) * 0.05;
          hero.armL.rotation.set(-2.9, 0, 0.75);
          hero.armR.rotation.set(-2.9, 0, -0.75);
          hero.foreL.rotation.x = -0.2;
          hero.foreR.rotation.x = -0.2;
          hero.head.rotation.x = -0.3;
        }
        if (p.phase === "victory" && mode === "battle") {
          heroY += Math.abs(Math.sin(t * 4.2)) * 0.16;
          hero.armR.rotation.set(-3.0, 0, -0.4);
          hero.armL.rotation.set(-0.4, 0, 0.9);
        }
        if (p.phase === "defeat" && mode === "battle") {
          hero.group.rotation.z = lerp(hero.group.rotation.z, -1.25, 0.06);
          heroY = 0.12;
        } else {
          hero.group.rotation.z = lerp(hero.group.rotation.z, 0, 0.12);
        }
        if (mode === "lobby") {
          let mx = p.moveX ?? 0;
          let mz = p.moveZ ?? 0;
          if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
          if (keys.has("d") || keys.has("arrowright")) mx += 1;
          if (keys.has("w") || keys.has("arrowup")) mz -= 1;
          if (keys.has("s") || keys.has("arrowdown")) mz += 1;
          const mag = Math.hypot(mx, mz);
          walking = mag > 0.12;
          if (walking) {
            const speed = 2.35;
            heroPos.x += (mx / mag) * speed * dt;
            heroPos.z += (mz / mag) * speed * dt;
            heroPos.x = clamp(heroPos.x, -7.4, 7.4);
            heroPos.z = clamp(heroPos.z, -3.9, 5.4);
            const targetFacing = Math.atan2(mx, mz);
            let diff = targetFacing - heroFacing;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            heroFacing += diff * Math.min(1, dt * 11);
            walkPhase += dt * 10.5;
            const step = Math.sin(walkPhase);
            hero.legL.rotation.x = step * 0.78;
            hero.legR.rotation.x = -step * 0.78;
            hero.shinL.rotation.x = -0.35 - Math.max(0, -step) * 0.75;
            hero.shinR.rotation.x = -0.35 - Math.max(0, step) * 0.75;
            hero.armL.rotation.x = -step * 0.62 - 0.15;
            hero.armR.rotation.x = step * 0.62 - 0.15;
            hero.foreL.rotation.x = -0.55;
            hero.foreR.rotation.x = -0.55;
            hero.torso.rotation.x = 0.14;
            hero.torso.rotation.y = step * 0.16;
            hero.hips.position.y = 1.04 + Math.abs(Math.cos(walkPhase)) * 0.055;
            lobbySlashAt = Math.max(lobbySlashAt, now + 2400);
          } else {
            let diff = heroBase.rotY - heroFacing;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            heroFacing += diff * Math.min(1, dt * 2.2);
          }
          heroX = heroPos.x;
          hero.group.position.set(heroPos.x, heroY, heroPos.z);
          hero.group.rotation.y = heroFacing + (heroRotY - heroBase.rotY);
          heroAura.position.z = heroPos.z;
        } else {
          hero.group.position.set(heroX, heroY, heroBase.z);
          hero.group.rotation.y = heroRotY;
        }
        heroLight.position.set(heroX + 0.4, 2.1 + heroY, 1.6);
        heroAura.position.x = heroX;
        heroAura.scale.setScalar(1 + Math.sin(t * 3.4) * 0.09);
        auraFlames.forEach((flame, i) => {
          const flicker = 0.82 + Math.sin(t * 6.2 + i * 1.9) * 0.3 + (p.cinematic ? 0.85 : 0);
          flame.scale.set(1, flicker, 1);
          flame.rotation.y = t * 1.6 + i;
          (flame.material as THREE.MeshBasicMaterial).opacity = p.cinematic ? 0.5 : mode === "lobby" ? 0.1 : 0.2;
        });
        if (ha.type !== "dash") heroAura.material.opacity = 0.5;

        /* corte + faíscas quando o golpe conecta */
        const heroKey = p.heroAnimKey ?? 0;
        if (mode === "battle" && heroKey !== lastHeroKey) {
          lastHeroKey = heroKey;
          if (p.heroAnim === "attack" || p.heroAnim === "air") {
            const color = slashColors[weaponId] ?? 0xc084fc;
            spawnSlash(1.35, p.airborne ? 2.5 : 1.65, color, weaponId === "espada-grande" || weaponId === "foice" ? 1.45 : 1.1);
            if (weaponId === "adagas" || weaponId === "punhos") {
              setTimeout(() => { if (!disposed) spawnSlash(1.5, 1.35, color, 0.95); }, 110);
            }
            burst(1.55, p.airborne ? 2.45 : 1.6);
            flashUntil = now + 130;
            shake = Math.max(shake, weaponId === "espada-grande" ? 0.15 : 0.07);
          }
        }

        /* ---- sombras ---- */
        const shadowElapsed = now - shadowActionRef.current;
        if (shadowElapsed < 60 && shadowActionRef.current !== lastShadowAt) {
          lastShadowAt = shadowActionRef.current;
          shadows.forEach((_, i) => {
            setTimeout(() => { if (!disposed && mode === "battle") spawnSlash(1.25, 1.5 + i * 0.35, 0xa855f7, 1.25); }, i * 130);
          });
          if (mode === "battle") burst(1.5, 1.7);
        }
        shadows.forEach((sh, i) => {
          poseIdle(sh, t, i * 1.7 + 2, mode === "battle");
          const spot = shadowSpots[i] ?? shadowSpots[0]!;
          let sx = spot[0]!;
          let sy = Math.sin(t * 1.8 + i * 2) * 0.05;
          const sp = clamp((shadowElapsed - i * 140) / 780, 0, 1);
          if (sp > 0 && sp < 1 && mode === "battle") {
            const lunge = Math.sin(sp * Math.PI);
            sx += lunge * (1.15 - spot[0]!);
            sy += lunge * 0.5;
            sh.armR.rotation.x = lerp(-2.9, 0.8, easeOut(sp));
            sh.armL.rotation.x = -0.7;
            sh.torso.rotation.x = 0.45 * lunge;
          }
          if (p.cinematic) {
            const rise = clamp((Math.sin(t * 2.6 + i) * 0.5 + 0.5), 0, 1);
            sy += 0.22 + rise * 0.22;
            sx += 0.55;
            sh.armR.rotation.x = -2.8;
            sh.armL.rotation.x = -2.8;
          }
          if (mode === "lobby") {
            const follow = shadowPos[i] ?? { x: sx, z: spot[1]! };
            const tx = heroPos.x + (spot[0]! - heroBase.x);
            const tz = heroPos.z + (spot[1]! - heroBase.z);
            const lag = 1 - Math.exp(-dt * 2.4);
            follow.x += (tx - follow.x) * lag;
            follow.z += (tz - follow.z) * lag;
            shadowPos[i] = follow;
            sh.group.position.set(follow.x, sy, follow.z);
            sh.group.rotation.y = heroFacing;
            if (walking) {
              const step = Math.sin(walkPhase + i * 1.3);
              sh.legL.rotation.x = step * 0.62;
              sh.legR.rotation.x = -step * 0.62;
              sh.armL.rotation.x = -step * 0.4 - 0.3;
            }
          } else {
            sh.group.position.set(sx, sy, spot[1]!);
          }
        });

        /* ---- chefão ---- */
        if (bossGroup && mode === "battle") {
          const ea = enemyActionRef.current;
          const eDur = ea.type === "attack" ? 620 : 420;
          const ep = clamp((now - ea.start) / eDur, 0, 1);
          const eSwing = Math.sin(ep * Math.PI);
          let bossX = 1.78;
          let bossY = p.airborne ? 1.3 + Math.sin(t * 7) * 0.09 : 0;
          let bossTilt = p.airborne ? 0.55 : 0;
          if (bossRig) {
            poseIdle(bossRig, t, 4.2, true);
            if (p.telegraph) {
              bossRig.armR.rotation.x = -3.05;
              bossRig.armL.rotation.x = -2.6;
              bossRig.torso.rotation.x = -0.22;
              bossRig.head.rotation.x = -0.25;
            }
            if (ep < 1 && ea.type === "attack") {
              bossX -= eSwing * 1.65;
              bossRig.armR.rotation.x = lerp(-3.1, 0.85, easeOut(ep));
              bossRig.armL.rotation.x = lerp(-2.5, 0.4, easeOut(ep));
              bossRig.torso.rotation.x = 0.15 + eSwing * 0.5;
              if (ep > 0.55 && ep < 0.7) shake = Math.max(shake, 0.14);
            } else if (ep < 1 && ea.type === "hurt") {
              bossX += eSwing * 0.5;
              bossTilt += eSwing * 0.3;
              bossRig.torso.rotation.x = -0.35 * eSwing;
              bossRig.armL.rotation.z = 0.34 + eSwing * 0.9;
              bossRig.armR.rotation.z = -0.34 - eSwing * 0.9;
              if (p.airborne) bossY += eSwing * 0.34;
            }
            if (p.airborne) {
              bossRig.armL.rotation.x = Math.sin(t * 11) * 1.6 - 1.2;
              bossRig.armR.rotation.x = Math.cos(t * 11) * 1.6 - 1.2;
              bossRig.legL.rotation.x = Math.sin(t * 9) * 0.8;
              bossRig.legR.rotation.x = Math.cos(t * 9) * 0.8;
            }
          }
          if (bossQuad) {
            bossQuad.head.rotation.x = Math.sin(t * 1.9) * 0.09 + (p.telegraph ? -0.32 : 0.08);
            bossQuad.head.rotation.y = Math.sin(t * 1.2) * 0.14;
            bossQuad.jaw.position.y = -0.3 - (p.telegraph ? 0.17 : Math.max(0, Math.sin(t * 2.6)) * 0.07);
            bossQuad.tail.rotation.y = Math.sin(t * 2.3) * 0.42;
            bossQuad.legs.forEach((leg, i) => {
              leg.rotation.x = Math.sin(t * 2.4 + i * 1.6) * 0.1 + (p.airborne ? Math.sin(t * 10 + i * 2) * 0.55 : 0);
            });
            if (bossQuad.wingL && bossQuad.wingR) {
              const flap = Math.sin(t * (p.airborne ? 7 : 1.8)) * (p.airborne ? 0.5 : 0.18);
              bossQuad.wingL.rotation.z = 0.25 + flap;
              bossQuad.wingR.rotation.z = -0.25 - flap;
            }
            if (ep < 1 && ea.type === "attack") {
              bossX -= eSwing * 1.8;
              bossY += eSwing * 0.42;
              bossQuad.head.rotation.x = 0.55 * eSwing;
              if (ep > 0.55 && ep < 0.7) shake = Math.max(shake, 0.16);
            } else if (ep < 1 && ea.type === "hurt") {
              bossX += eSwing * 0.55;
              bossTilt += eSwing * 0.28;
              bossQuad.head.rotation.x = -0.5 * eSwing;
              if (p.airborne) bossY += eSwing * 0.36;
            }
          }
          if (p.phase === "victory") {
            bossGroup.rotation.z = lerp(bossGroup.rotation.z, 1.3, 0.045);
            bossY = lerp(bossGroup.position.y, 0.15, 0.06);
          } else {
            bossGroup.rotation.z = lerp(bossGroup.rotation.z, bossTilt, 0.16);
          }
          bossGroup.position.set(bossX, bossY, -0.15);
          const enemyKey = p.enemyAnimKey ?? 0;
          if (enemyKey !== lastEnemyKey) {
            lastEnemyKey = enemyKey;
            if (p.enemyAnim === "attack") {
              setTimeout(() => { if (!disposed) spawnSlash(-1.15, 1.6, 0xff2e4d, 1.35); }, 300);
            }
          }
          /* flash de dano + fúria */
          const flashing = now < flashUntil;
          bossMats.forEach((m, i) => {
            const orig = bossEmissive[i]!;
            if (flashing) {
              m.emissive.setHex(0xffffff);
              m.emissiveIntensity = 0.85;
            } else if (p.telegraph) {
              m.emissive.setHex(0xff2e4d);
              m.emissiveIntensity = 0.32 + Math.sin(t * 16) * 0.2;
            } else {
              m.emissive.setHex(orig.hex);
              m.emissiveIntensity = orig.intensity;
            }
          });
          warnRing.material.opacity = p.telegraph ? 0.55 + Math.sin(t * 14) * 0.3 : Math.max(0, warnRing.material.opacity - dt * 3);
          const warnScale = 1.25 + Math.sin(t * 7) * 0.18;
          warnRing.scale.set(warnScale, warnScale, 1);
        }

        /* arcos e faíscas */
        for (let i = slashes.length - 1; i >= 0; i -= 1) {
          const s = slashes[i]!;
          const sp2 = (now - s.start) / s.dur;
          if (sp2 >= 1) {
            scene.remove(s.mesh);
            s.mesh.geometry.dispose();
            (s.mesh.material as THREE.Material).dispose();
            slashes.splice(i, 1);
          } else {
            s.mesh.scale.setScalar(0.72 + easeOut(sp2) * 0.75);
            s.mesh.rotation.z += dt * 7.5;
            (s.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - sp2);
          }
        }
        const sparkAge = (now - sparkStart) / 480;
        if (sparkAge < 1) {
          const sp3 = sparkGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < sparkCount; i += 1) {
            sp3.setXYZ(
              i,
              sp3.getX(i) + sparkVel[i * 3]! * dt,
              sp3.getY(i) + sparkVel[i * 3 + 1]! * dt,
              sp3.getZ(i) + sparkVel[i * 3 + 2]! * dt,
            );
            sparkVel[i * 3 + 1] = sparkVel[i * 3 + 1]! - dt * 7.5;
          }
          sp3.needsUpdate = true;
          (sparks.material as THREE.PointsMaterial).opacity = 0.95 * (1 - sparkAge);
        } else {
          (sparks.material as THREE.PointsMaterial).opacity = 0;
        }

        /* cidade viva: NPCs, mobs e pontos de interação */
        if (mode === "lobby") {
          for (const npc of npcs) {
            const a = t * npc.speed * npc.dir + npc.phase;
            const px = npc.cx + Math.sin(a) * npc.rx;
            const pz = npc.cz + Math.cos(a) * npc.rz;
            const vx = Math.cos(a) * npc.rx * npc.dir;
            const vz = -Math.sin(a) * npc.rz * npc.dir;
            npc.group.position.set(px, Math.abs(Math.sin(t * 5.2 + npc.phase * 3)) * 0.05, pz);
            if (Math.abs(vx) + Math.abs(vz) > 0.01) npc.group.rotation.y = Math.atan2(vx, vz);
            const step = Math.sin(t * 6.4 + npc.phase * 3);
            npc.legL.rotation.x = step * 0.62;
            npc.legR.rotation.x = -step * 0.62;
            npc.armL.rotation.x = -step * 0.5 - 0.2;
            npc.armR.rotation.x = step * 0.5 - 0.2;
          }
          for (const mob of mobs) {
            const a = t * mob.speed + mob.phase;
            mob.group.position.set(
              mob.cx + Math.cos(a) * mob.r,
              Math.abs(Math.sin(t * 3.1 + mob.phase)) * 0.14,
              mob.cz + Math.sin(a) * mob.r * 0.62,
            );
            mob.group.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a) * 0.62) + Math.PI / 2;
            mob.head.rotation.x = 0.12 + Math.sin(t * 2.3 + mob.phase) * 0.14;
          }
          poiRings.forEach((ring, i) => {
            const pulse = 1 + Math.sin(t * 3.2 + i * 1.3) * 0.16;
            ring.scale.set(pulse, pulse, 1);
            (ring.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 3.2 + i * 1.3) * 0.25;
          });
          let nearest: string | null = null;
          let nearestDist = 2.05;
          for (const poi of POIS) {
            const d = Math.hypot(heroPos.x - poi.x, heroPos.z - poi.z);
            if (d < nearestDist) { nearestDist = d; nearest = poi.id; }
          }
          if (nearest !== lastPoi) {
            lastPoi = nearest;
            propsRef.current.onNearPoi?.(nearest);
          }
        }

        /* câmera 3D */
        const aspect = camera.aspect || 1;
        const portrait = aspect < 0.95;
        let camX = 0.05;
        let camY = portrait ? 2.75 : 2.45;
        let camZ = mode === "lobby" ? (portrait ? 9.9 : 8.2) : portrait ? 9.2 : 7.4;
        let lookX = 0;
        let lookY = mode === "lobby" ? 1.48 : 1.58;
        if (mode === "lobby" && focusHero) {
          camX = heroPos.x + 0.35;
          camY = 2.15;
          camZ = heroPos.z + (portrait ? 5.6 : 5.0);
          lookX = heroPos.x;
          lookY = 1.45;
        } else if (mode === "lobby") {
          camX += heroPos.x * 0.55;
          lookX += heroPos.x * 0.68;
          camY += Math.max(0, heroPos.z - 2.05) * 0.16;
          camZ += Math.max(0, heroPos.z - 2.05) * 0.55;
        }
        if (p.cinematic) {
          camX = heroX + 0.7;
          camY = 2.15;
          camZ = 4.6;
          lookX = heroX + 0.25;
          lookY = 1.65;
        }
        if (!reduced) {
          camX += Math.sin(t * 0.42) * 0.22;
          camY += Math.sin(t * 0.6) * 0.08;
        }
        shake = Math.max(0, shake - dt * 0.55);
        const shakeAmp = reduced ? 0 : shake;
        camera.position.set(
          camX + (Math.random() - 0.5) * shakeAmp,
          camY + (Math.random() - 0.5) * shakeAmp,
          camZ,
        );
        camera.lookAt(lookX, lookY, 0);

        renderer.render(scene, camera);
      } catch {
        /* mantém o loop vivo mesmo se um frame falhar */
      }
    }
    frame();

    return () => {
      disposed = true;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else if (mat) mat.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, bossKind, shadowCount, skinId, equipKey, showShadows, focusHero, arenaId]);

  return (
    <div
      ref={hostRef}
      className={props.className}
      role="img"
      aria-label={props.ariaLabel ?? (mode === "lobby"
        ? "Cidade das Sombras em 3D: Nero, o caçador, na avenida diante do portal roxo gigante"
        : "Arena 3D: Nero lutando contra o chefão do portal com suas sombras")}
      style={{ position: "relative", overflow: "hidden", background: "#07030f" }}
    >
      {error && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm font-bold text-[#ffb3dd]">
          {error} Os botões de combate continuam funcionando.
        </p>
      )}
    </div>
  );
}
