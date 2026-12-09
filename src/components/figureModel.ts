import * as THREE from "three";
import type { Coat, Item, Sock, Trouser } from "../data/wardrobe";
import { threadColors } from "../logic/colors";
import { trouserShape } from "../logic/outfit";
import { blendHex, eyeHex, hairHex, skinHex, type BodyId, type FaceId, type Person } from "../logic/person";

export type FigureLook = {
  trousers: Trouser | null;
  tee: Item | null;
  knit: Item | null;
  fleece: Item | null;
  coat: Coat | null;
  hat: Item | null;
  shoe: Item | null;
  sock: Sock | null;
};

/** Full shoulder width. Broad is the default and the widest. */
export function shoulderSpan(body: BodyId): number {
  if (body === "narrow") return 0.4;
  if (body === "regular") return 0.48;
  return 0.56;
}

const HEAD_Y = 1.5;

type Bag = { geos: THREE.BufferGeometry[]; mats: THREE.Material[] };

function track(bag: Bag, mesh: THREE.Mesh): THREE.Mesh {
  bag.geos.push(mesh.geometry);
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  bag.mats.push(...mats);
  return mesh;
}

function skinMaterial(hex: string, bag: Bag): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72, metalness: 0 });
  bag.mats.push(mat);
  return mat;
}

const maps = new Map<string, THREE.CanvasTexture>();

function patternMap(item: Item): THREE.CanvasTexture {
  const key = `${item.id}:${item.color}:${item.texture}:${item.motif ?? ""}`;
  const hit = maps.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    const blank = new THREE.CanvasTexture(canvas);
    maps.set(key, blank);
    return blank;
  }
  const { hi, lo } = threadColors(item.color);
  ctx.fillStyle = item.color;
  ctx.fillRect(0, 0, 128, 128);
  const motif = item.motif ?? lo;
  const kind = item.texture;
  if (kind === "jersey") {
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = lo;
    ctx.fillRect(0, 0, 128, 128);
  } else if (kind === "denim" || kind === "weave" || kind === "herringbone") {
    ctx.strokeStyle = lo;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = -128; i < 256; i += kind === "herringbone" ? 10 : 7) {
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
    }
    ctx.stroke();
  } else if (kind === "cords" || kind === "rib" || kind === "fine-rib" || kind === "knit" || kind === "cable") {
    const gap = kind === "fine-rib" ? 5 : kind === "cords" ? 7 : 9;
    ctx.strokeStyle = lo;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let y = 0; y < 128; y += gap) {
      ctx.moveTo(0, y);
      if (kind === "cable") ctx.bezierCurveTo(32, y - 4, 96, y + 4, 128, y);
      else ctx.lineTo(128, y);
    }
    ctx.stroke();
  } else if (kind === "stripe" || kind === "check" || item.patterned) {
    ctx.fillStyle = motif;
    for (let y = 0; y < 128; y += 16) ctx.fillRect(0, y, 128, 6);
    if (kind === "check" || item.patterned) {
      for (let x = 0; x < 128; x += 16) ctx.fillRect(x, 0, 6, 128);
    }
  } else if (kind === "triangles") {
    ctx.fillStyle = motif;
    for (let y = 0; y < 128; y += 16) {
      for (let x = 0; x < 128; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 2);
        ctx.lineTo(x + 14, y + 14);
        ctx.lineTo(x + 2, y + 14);
        ctx.fill();
      }
    }
  } else if (kind === "fleece" || kind === "sheepskin") {
    ctx.fillStyle = hi;
    for (let i = 0; i < 70; i += 1) {
      ctx.beginPath();
      ctx.arc(Math.random() * 128, Math.random() * 128, kind === "sheepskin" ? 3 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  maps.set(key, tex);
  return tex;
}

function clothMaterial(item: Item, bag: Bag, repeat = 3): THREE.MeshStandardMaterial {
  const map = patternMap(item).clone();
  map.repeat.set(repeat, repeat);
  map.userData.owned = true;
  map.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    map,
    roughness: item.texture === "sheen" || item.texture === "wax" || item.texture === "leather" ? 0.4 : 0.86,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  bag.mats.push(mat);
  return mat;
}

function put(parent: THREE.Object3D, mesh: THREE.Mesh, bag: Bag): THREE.Mesh {
  parent.add(track(bag, mesh));
  return mesh;
}

function limb(
  parent: THREE.Object3D,
  bag: Bag,
  from: THREE.Vector3,
  to: THREE.Vector3,
  r0: number,
  r1: number,
  material: THREE.Material,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = Math.max(0.02, dir.length());
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 16), material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return put(parent, mesh, bag);
}

/** Rounded skull with a chin, a small nose and shallow eye sockets. Unit size, face toward +Z. */
function headGeometry(face: FaceId): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 48, 36);
  const pos = geo.attributes.position;
      const pinch = face === "square" ? 0.14 : face === "oval" ? 0.3 : 0.22;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    y *= 1.04;
    if (z > 0) z *= 0.92;
    else z *= 1.02;
    if (face === "oval") x *= 0.92;
    if (face === "square") x *= 1.04;
    if (y < -0.2) {
      const t = THREE.MathUtils.smoothstep(-0.2, -0.95, y);
      x *= 1 - t * pinch;
      if (z > 0) z += t * 0.1;
      y -= t * 0.08;
    }
    const ax = Math.abs(x);
    if (z > 0.35 && ax < 0.14 && y > -0.18 && y < 0.06) {
      const n = (1 - ax / 0.14) * (1 - Math.abs(y + 0.04) / 0.14);
      if (n > 0) z += 0.1 * n;
    }
    for (const sx of [-0.3, 0.3]) {
      const d = Math.hypot((x - sx) * 1.4, (y - 0.08) * 1.55);
      if (d < 0.2 && z > 0) z -= 0.07 * (1 - d / 0.2) ** 2;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function torsoMesh(bag: Bag, material: THREE.Material, half: number, hem: number, open: boolean): THREE.Mesh {
  if (open) {
    const geo = new THREE.CapsuleGeometry(0.16, hem < 0.6 ? 0.58 : 0.42, 12, 28);
    const mesh = new THREE.Mesh(geo, material);
    mesh.scale.set(half / 0.2, 1, 0.88);
    mesh.position.set(0, hem < 0.6 ? 0.86 : 0.94, 0);
    bag.geos.push(geo);
    return mesh;
  }
  const geo = new THREE.CapsuleGeometry(0.16, 0.36, 12, 28);
  const mesh = new THREE.Mesh(geo, material);
  mesh.scale.set(half / 0.2, 1, 0.86);
  mesh.position.set(0, 0.96, 0);
  bag.geos.push(geo);
  return mesh;
}

function addLimbs(parent: THREE.Object3D, bag: Bag, half: number, skin: THREE.Material, sleeves: Array<{ item: Item; reach: "short" | "long"; girth: number }>) {
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Vector3(side * (half * 0.7), 1.04, 0.02);
    const elbow = new THREE.Vector3(side * (half + 0.12), 0.76, 0.05);
    const wrist = new THREE.Vector3(side * (half + 0.06), 0.48, 0.06);
    limb(parent, bag, shoulder, elbow, 0.062, 0.048, skin);
    limb(parent, bag, elbow, wrist, 0.046, 0.034, skin);
    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 8), skin);
    elbowCap.position.copy(elbow);
    put(parent, elbowCap, bag);
    const hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.036, 4, 8), skin);
    hand.position.copy(wrist).add(new THREE.Vector3(side * 0.006, -0.045, 0.012));
    put(parent, hand, bag);
    for (const sleeve of sleeves) {
      const mat = clothMaterial(sleeve.item, bag, 2);
      const top = 0.078 + sleeve.girth;
      const mid = 0.06 + sleeve.girth;
      limb(parent, bag, shoulder, elbow, top, mid, mat);
      const sleeveCap = new THREE.Mesh(new THREE.SphereGeometry(mid, 12, 8), mat);
      sleeveCap.position.copy(elbow);
      put(parent, sleeveCap, bag);
      if (sleeve.reach === "long") limb(parent, bag, elbow, wrist, mid, 0.046 + sleeve.girth, mat);
    }
  }
}

function addLegs(parent: THREE.Object3D, bag: Bag, trousers: Trouser | null, sock: Sock | null, shoe: Item | null) {
  const shape = trouserShape(trousers);
  const cloth = trousers ? clothMaterial(trousers, bag, 3) : null;
  const radii =
    shape === "wide"
      ? { thigh: 0.09, knee: 0.1, ankle: 0.11 }
      : shape === "barrel"
        ? { thigh: 0.07, knee: 0.095, ankle: 0.07 }
        : shape === "jogger"
          ? { thigh: 0.08, knee: 0.062, ankle: 0.05 }
          : { thigh: 0.095, knee: 0.062, ankle: 0.042 };
  for (const side of [-1, 1]) {
    const x = side * 0.085;
    const hip = new THREE.Vector3(x, 0.8, 0);
    const knee = new THREE.Vector3(x, 0.42, 0.015);
    const ankle = new THREE.Vector3(x * 0.85, 0.07, 0.02);
    const mat = cloth ?? new THREE.MeshStandardMaterial({ color: "#d7c2ae", roughness: 0.7 });
    if (!cloth) bag.mats.push(mat);
    limb(parent, bag, hip, knee, radii.thigh, radii.knee, mat);
    limb(parent, bag, knee, ankle, radii.knee * 1.08, radii.ankle, mat);
    if (sock) {
      limb(parent, bag, new THREE.Vector3(x, 0.16, 0.02), new THREE.Vector3(x, 0.08, 0.02), radii.ankle + 0.01, radii.ankle + 0.008, clothMaterial(sock, bag, 2));
    }
    if (shoe) addShoe(parent, bag, shoe, x);
  }
}

function addShoe(parent: THREE.Object3D, bag: Bag, item: Item, x: number) {
  const mat = clothMaterial(item, bag, 1);
  const boot = item.id === "shoes-boots";
  const trainer = item.id === "shoes-galaxy";
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.022, boot ? 0.2 : 0.17), mat);
  sole.position.set(x, 0.016, 0.035);
  bag.geos.push(sole.geometry);
  parent.add(sole);
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 10), mat);
  toe.scale.set(0.95, 0.55, 0.85);
  toe.position.set(x, 0.028, boot ? 0.12 : 0.1);
  bag.geos.push(toe.geometry);
  parent.add(toe);
  const upper = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), mat);
  upper.scale.set(0.8, boot ? 1.05 : trainer ? 0.7 : 0.62, 1.25);
  upper.position.set(x, boot ? 0.075 : 0.055, 0.035);
  bag.geos.push(upper.geometry);
  parent.add(upper);
}

function addHead(parent: THREE.Object3D, bag: Bag, person: Person) {
  const skinHexValue = skinHex(person.skin);
  const skin = skinMaterial(skinHexValue, bag);
  const head = new THREE.Group();
  head.position.set(0, HEAD_Y, 0);
  head.scale.setScalar(0.2);
  parent.add(head);

  const skull = new THREE.Mesh(headGeometry(person.face), skin);
  bag.geos.push(skull.geometry);
  head.add(skull);

  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex(person.hairColour), roughness: 0.8 });
  bag.mats.push(hairMat);
  if (person.hair !== "none") {
    const hair = new THREE.Mesh(hairGeometry(person.hair), hairMat);
    bag.geos.push(hair.geometry);
    head.add(hair);
  }

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), skin);
    ear.scale.set(0.45, 1.25, 0.32);
    ear.position.set(side * 1.05, -0.05, 0);
    bag.geos.push(ear.geometry);
    head.add(ear);
  }

  const white = new THREE.MeshStandardMaterial({ color: "#fffdf8", roughness: 0.35 });
  const irisMat = new THREE.MeshStandardMaterial({ color: eyeHex(person.eyes), roughness: 0.3 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: "#1a120c", roughness: 0.4 });
  const catchMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.15 });
  bag.mats.push(white, irisMat, pupilMat, catchMat);
  const browMat = new THREE.MeshStandardMaterial({
    color: person.hair === "none" ? blendHex(skinHexValue, "#1b1915", 0.65) : hairHex(person.hairColour),
    roughness: 0.7,
  });
  bag.mats.push(browMat);

  for (const side of [-1, 1]) {
    const x = side * 0.3;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), white);
    eye.scale.set(1, 0.72, 0.18);
    eye.position.set(x, 0.06, 0.86);
    bag.geos.push(eye.geometry);
    head.add(eye);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), irisMat);
    iris.scale.set(1, 1, 0.22);
    iris.position.set(x, 0.055, 0.9);
    bag.geos.push(iris.geometry);
    head.add(iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), pupilMat);
    pupil.scale.set(1, 1, 0.22);
    pupil.position.set(x, 0.052, 0.92);
    bag.geos.push(pupil.geometry);
    head.add(pupil);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), catchMat);
    dot.position.set(x - 0.02, 0.07, 0.93);
    bag.geos.push(dot.geometry);
    head.add(dot);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.14, 3, 6), browMat);
    brow.rotation.z = Math.PI / 2 + side * -0.18;
    brow.position.set(x, 0.22, 0.9);
    bag.geos.push(brow.geometry);
    head.add(brow);
  }

  const lip = new THREE.MeshStandardMaterial({ color: blendHex(skinHexValue, "#8a3a42", 0.5), roughness: 0.55 });
  bag.mats.push(lip);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), skin);
  nose.scale.set(0.7, 0.85, 0.7);
  nose.position.set(0, -0.06, 0.98);
  bag.geos.push(nose.geometry);
  head.add(nose);
  const smile = new THREE.Shape();
  smile.moveTo(-0.1, 0.015);
  smile.quadraticCurveTo(0, 0.04, 0.1, 0.015);
  smile.quadraticCurveTo(0, -0.045, -0.1, 0.015);
  const mouth = new THREE.Mesh(new THREE.ExtrudeGeometry(smile, { depth: 0.02, bevelEnabled: false }), lip);
  mouth.position.set(0, -0.3, 0.9);
  bag.geos.push(mouth.geometry);
  head.add(mouth);

  if (person.beard !== "none") {
    const beardMat =
      person.beard === "stubble"
        ? new THREE.MeshStandardMaterial({
            color: blendHex(skinHexValue, hairHex(person.hairColour), 0.45),
            transparent: true,
            opacity: 0.55,
            roughness: 0.9,
          })
        : hairMat;
    if (person.beard === "stubble") bag.mats.push(beardMat);
    if (person.beard === "short" || person.beard === "full") {
      for (const side of [-1, 1]) {
        const burn = new THREE.Mesh(new THREE.CapsuleGeometry(person.beard === "full" ? 0.055 : 0.04, 0.16, 4, 6), beardMat);
        burn.position.set(side * 0.38, -0.42, 0.62);
        bag.geos.push(burn.geometry);
        head.add(burn);
      }
    }
    if (person.beard === "moustache" || person.beard === "short" || person.beard === "full") {
      const tash = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), beardMat);
      tash.scale.set(2.2, 0.35, 0.35);
      tash.position.set(0, -0.18, 1.0);
      bag.geos.push(tash.geometry);
      head.add(tash);
    }
  }

  if (person.glasses !== "none") addGlasses(head, bag, person);
  return head;
}

function hairGeometry(style: Person["hair"]): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1.02, 40, 28);
  const pos = geo.attributes.position;
  const keep = new Array<boolean>(pos.count);
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const window = z > 0.12 && y < 0.48 && y > -0.72 && Math.abs(x) < 0.74;
    let on = false;
    if (style === "crop") on = y > 0.02 && !(z > 0.4 && y < 0.42);
    else if (style === "side") on = y > -0.08 && !(window && x < 0.05);
    else if (style === "curls") on = y > -0.2 && !(z > 0.25 && y < 0.32 && Math.abs(x) < 0.62);
    else if (style === "quiff") on = y > 0.02 || (z > 0.05 && y > 0.15);
    else if (style === "long") on = !(z > 0.2 && y > -0.05 && y < 0.5 && Math.abs(x) < 0.5);
    if (!on) {
      keep[i] = false;
      continue;
    }
    const len = Math.hypot(x, y, z) || 1;
    let push = 0.045;
    if (style === "curls") push = 0.04 + 0.025 * Math.sin(x * 11) * Math.cos(y * 9) * Math.sin(z * 10);
    if (style === "quiff" && y > 0.35 && z > -0.1) {
      y += 0.22;
      z += 0.08;
    }
    if (style === "long" && y < 0.1) y -= 0.42 * (0.1 - y);
    x += (x / len) * push;
    y += (y / len) * push * 0.6;
    z += (z / len) * push;
    pos.setXYZ(i, x, y, z);
    keep[i] = true;
  }
  const index = geo.getIndex();
  const kept: number[] = [];
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      const b = index.getX(i + 1);
      const c = index.getX(i + 2);
      if (keep[a] && keep[b] && keep[c]) kept.push(a, b, c);
    }
    geo.setIndex(kept);
  }
  geo.computeVertexNormals();
  return geo;
}

function addGlasses(head: THREE.Group, bag: Bag, person: Person) {
  const frame = new THREE.MeshStandardMaterial({ color: "#241c16", roughness: 0.4, metalness: 0.1 });
  bag.mats.push(frame);
  for (const side of [-1, 1]) {
    const x = side * 0.3;
    if (person.glasses === "round") {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.011, 8, 24), frame);
      ring.position.set(x, 0.06, 0.97);
      bag.geos.push(ring.geometry);
      head.add(ring);
    } else {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.02), frame);
      rim.position.set(x, 0.06, 0.97);
      bag.geos.push(rim.geometry);
      head.add(rim);
    }
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.55), frame);
    temple.position.set(side * 0.48, 0.12, 0.42);
    bag.geos.push(temple.geometry);
    head.add(temple);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), frame);
  bridge.position.set(0, 0.1, 0.97);
  bag.geos.push(bridge.geometry);
  head.add(bridge);
}

function addHat(head: THREE.Object3D, bag: Bag, item: Item) {
  const mat = clothMaterial(item, bag, 2);
  const beanie = /beanie/i.test(`${item.id} ${item.name}`);
  if (beanie) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
    cap.position.set(0, 0.15, -0.05);
    bag.geos.push(cap.geometry);
    head.add(cap);
    return;
  }
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1.02, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), mat);
  crown.position.set(0, 0.2, -0.02);
  bag.geos.push(crown.geometry);
  head.add(crown);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.55), mat);
  brim.position.set(0, 0.05, 0.7);
  bag.geos.push(brim.geometry);
  head.add(brim);
  if (item.accent) {
    const logo = new THREE.MeshStandardMaterial({ color: item.accent, roughness: 0.5 });
    bag.mats.push(logo);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.04), logo);
    mark.position.set(0, 0.35, 0.95);
    bag.geos.push(mark.geometry);
    head.add(mark);
  }
}

export function createFigure(look: FigureLook, person: Person): { group: THREE.Group; dispose: () => void } {
  const bag: Bag = { geos: [], mats: [] };
  const group = new THREE.Group();
  const half = shoulderSpan(person.body) / 2;
  const skin = skinMaterial(skinHex(person.skin), bag);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 20), skin);
  neck.position.set(0, 1.32, 0);
  bag.geos.push(neck.geometry);
  group.add(neck);
  group.add(torsoMesh(bag, skin, half * 0.94, 0.78, false));

  const sleeves: Array<{ item: Item; reach: "short" | "long"; girth: number }> = [];
  if (look.tee) {
    group.add(torsoMesh(bag, clothMaterial(look.tee, bag, 3), half, 0.82, false));
    sleeves.push({ item: look.tee, reach: look.knit || look.fleece || look.coat ? "long" : "short", girth: 0 });
  }
  if (look.knit) {
    group.add(torsoMesh(bag, clothMaterial(look.knit, bag, 3), half * 1.04, 0.8, false));
    sleeves.push({ item: look.knit, reach: "long", girth: 0.01 });
  }
  if (look.fleece) {
    group.add(torsoMesh(bag, clothMaterial(look.fleece, bag, 3), half * 1.1, 0.7, true));
    sleeves.push({ item: look.fleece, reach: "long", girth: 0.02 });
  }
  if (look.coat) {
    const long = look.coat.length === "long";
    group.add(torsoMesh(bag, clothMaterial(look.coat, bag, 3), half * 1.16, long ? 0.4 : 0.68, true));
    sleeves.push({ item: look.coat, reach: "long", girth: 0.016 });
  }

  addLimbs(group, bag, half, skin, sleeves);
  addLegs(group, bag, look.trousers, look.sock, look.shoe);
  const head = addHead(group, bag, person);
  if (look.hat) addHat(head, bag, look.hat);

  if (look.tee && look.knit) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(half * 0.28, 0.012, 8, 18), clothMaterial(look.tee, bag, 1));
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 1.34, 0);
    bag.geos.push(collar.geometry);
    group.add(collar);
  }

  return {
    group,
    dispose: () => {
      for (const geo of bag.geos) geo.dispose();
      for (const mat of bag.mats) {
        const map = (mat as THREE.MeshStandardMaterial).map;
        if (map?.userData.owned) map.dispose();
        mat.dispose();
      }
    },
  };
}

export function figureKey(look: FigureLook, person: Person): string {
  const id = (item: Item | Coat | Sock | Trouser | null) => item?.id ?? "";
  return JSON.stringify({
    person,
    trousers: id(look.trousers),
    tee: id(look.tee),
    knit: id(look.knit),
    fleece: id(look.fleece),
    coat: id(look.coat),
    hat: id(look.hat),
    shoe: id(look.shoe),
    sock: id(look.sock),
  });
}
