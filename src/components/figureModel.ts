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
  const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.58, metalness: 0 });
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

const BARE_SHOE: Item = {
  id: "figure-shoe",
  name: "Shoe",
  color: "#1c1c1c",
  colorName: "Black",
  texture: "plain",
};

/** Profile of a soft head: forehead, cheeks and a chin. Face toward +Z. */
function shapeSkull(x: number, y: number, z: number, face: FaceId): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  x /= len;
  y /= len;
  z /= len;
  const pinch = face === "square" ? 0.22 : face === "oval" ? 0.42 : 0.32;
  let rx = face === "oval" ? 0.9 : face === "square" ? 1.02 : 0.96;
  let ry = face === "oval" ? 1.1 : 1.05;
  let rz = 0.94;
  const cheek = Math.exp(-((y + 0.02) ** 2) / 0.12);
  rx += 0.1 * cheek;
  if (y < 0.12 && z > 0) {
    const t = THREE.MathUtils.smoothstep(0.12, -0.85, y) * THREE.MathUtils.smoothstep(0, 0.55, z);
    rx *= 1 - t * pinch;
    y -= t * 0.2;
    z += t * 0.22;
  }
  if (y > 0.2 && z > 0.2) rz *= 0.92;
  if (z < 0) {
    rz *= 1.08;
    rx *= 1.02;
  }
  for (const sx of [-0.3, 0.3]) {
    const d = Math.hypot((x - sx) / 0.22, (y - 0.08) / 0.16);
    if (d < 1 && z > 0) z -= 0.03 * (1 - d) ** 2;
  }
  return [x * rx, y * ry, z * rz];
}

function headGeometry(face: FaceId): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 72, 56);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const [x, y, z] = shapeSkull(pos.getX(i), pos.getY(i), pos.getZ(i), face);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Curved hairline: higher on the forehead, lower at the sides and the nape. */
function hairline(x: number, z: number): number {
  const front = Math.max(z, 0);
  const back = Math.max(-z, 0);
  return 0.16 + front * front * 0.5 - back * 0.85 - Math.abs(x) * 0.05;
}

function hairShell(face: FaceId, bulk: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 96, 80);
  const pos = geo.attributes.position;
  const keep = new Array<boolean>(pos.count).fill(false);
  for (let i = 0; i < pos.count; i += 1) {
    let [x, y, z] = shapeSkull(pos.getX(i), pos.getY(i), pos.getZ(i), face);
    const edge = y - hairline(x, z);
    const lift = THREE.MathUtils.clamp(edge / 0.45, 0, 1);
    const crown = Math.exp(-((y - 0.55) ** 2) / 0.35);
    const push = 0.09 + lift * bulk + crown * 0.06;
    const len = Math.hypot(x, y, z) || 1;
    x += (x / len) * push;
    y += (y / len) * push;
    z += (z / len) * push;
    pos.setXYZ(i, x, y, z);
    keep[i] = edge > 0;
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

/** A shirt or jacket: wider at the chest, a neck hole, and a hem. */
function addGarment(parent: THREE.Object3D, bag: Bag, item: Item, half: number, hem: number, top: number) {
  const mat = clothMaterial(item, bag, 3);
  const neck = half * 0.42;
  const pts = [
    new THREE.Vector2(half * 0.88, hem),
    new THREE.Vector2(half * 0.78, hem + 0.08),
    new THREE.Vector2(half * 0.9, (hem + top) * 0.5),
    new THREE.Vector2(half * 1.15, top - 0.06),
    new THREE.Vector2(half * 1.22, top),
    new THREE.Vector2(neck, top + 0.07),
  ];
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.scale(1, 1, 0.82);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  put(parent, mesh, bag);

  const band = new THREE.Mesh(new THREE.TorusGeometry(neck * 0.95, 0.016, 8, 24), mat);
  band.rotation.x = Math.PI / 2;
  band.scale.set(1, 0.72, 1);
  band.position.set(0, top + 0.02, 0.02);
  put(parent, band, bag);

  const hemRing = new THREE.Mesh(new THREE.TorusGeometry(half * 0.7, 0.012, 6, 24), mat);
  hemRing.rotation.x = Math.PI / 2;
  hemRing.scale.set(1, 0.7, 1);
  hemRing.position.set(0, hem, 0);
  put(parent, hemRing, bag);
}

function addHand(parent: THREE.Object3D, bag: Bag, wrist: THREE.Vector3, side: number, skin: THREE.Material) {
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), skin);
  palm.scale.set(1.05, 0.9, 0.85);
  palm.position.set(wrist.x + side * 0.01, wrist.y - 0.04, wrist.z + 0.03);
  put(parent, palm, bag);
  for (let i = 0; i < 4; i += 1) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.055, 3, 8), skin);
    const along = (i - 1.5) * 0.038;
    finger.position.set(palm.position.x + along, palm.position.y - 0.062, palm.position.z + 0.012);
    finger.rotation.z = along * 0.8;
    finger.rotation.x = 0.5;
    put(parent, finger, bag);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.042, 3, 8), skin);
  thumb.position.set(palm.position.x + side * 0.07, palm.position.y - 0.005, palm.position.z + 0.03);
  thumb.rotation.z = side * -1.15;
  thumb.rotation.x = 0.45;
  put(parent, thumb, bag);
}

function addLimbs(parent: THREE.Object3D, bag: Bag, half: number, skin: THREE.Material, sleeves: Array<{ item: Item; reach: "short" | "long"; girth: number }>) {
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Vector3(side * (half * 0.95), 1.04, 0.02);
    const elbow = new THREE.Vector3(side * (half + 0.22), 0.74, 0.05);
    const wrist = new THREE.Vector3(side * (half + 0.12), 0.46, 0.07);
    limb(parent, bag, shoulder, elbow, 0.09, 0.07, skin);
    limb(parent, bag, elbow, wrist, 0.068, 0.05, skin);
    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 12), skin);
    elbowCap.position.copy(elbow);
    put(parent, elbowCap, bag);
    addHand(parent, bag, wrist, side, skin);

    for (const sleeve of sleeves) {
      const mat = clothMaterial(sleeve.item, bag, 2);
      const short = sleeve.reach === "short";
      const end = short ? shoulder.clone().lerp(elbow, 0.78) : elbow;
      const shoulderCloth = new THREE.Mesh(new THREE.SphereGeometry(0.075 + sleeve.girth, 16, 12), mat);
      shoulderCloth.position.copy(shoulder);
      put(parent, shoulderCloth, bag);
      const topR = 0.108 + sleeve.girth;
      const midR = 0.078 + sleeve.girth;
      limb(parent, bag, shoulder, end, topR, short ? topR * 0.9 : midR, mat);
      if (short) {
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(topR * 0.92, 0.016, 8, 18), mat);
        cuff.position.copy(end);
        const dir = new THREE.Vector3().subVectors(end, shoulder).normalize();
        cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
        put(parent, cuff, bag);
      } else {
        const sleeveCap = new THREE.Mesh(new THREE.SphereGeometry(midR, 12, 10), mat);
        sleeveCap.position.copy(elbow);
        put(parent, sleeveCap, bag);
        limb(parent, bag, elbow, wrist, midR, 0.062 + sleeve.girth, mat);
      }
    }
  }
}

function addLegs(parent: THREE.Object3D, bag: Bag, skin: THREE.Material, trousers: Trouser | null, sock: Sock | null, shoe: Item | null) {
  const shape = trouserShape(trousers);
  const cloth = trousers ? clothMaterial(trousers, bag, 3) : null;
  const mat = cloth ?? skin;
  const radii =
    shape === "wide"
      ? { thigh: 0.1, knee: 0.09, calf: 0.08, ankle: 0.055 }
      : shape === "barrel"
        ? { thigh: 0.078, knee: 0.09, calf: 0.07, ankle: 0.05 }
        : shape === "jogger"
          ? { thigh: 0.086, knee: 0.062, calf: 0.055, ankle: 0.042 }
          : { thigh: 0.13, knee: 0.086, calf: 0.1, ankle: 0.055 };
  if (cloth) {
    const hips = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), cloth);
    hips.scale.set(1.35, 0.62, 0.82);
    hips.position.set(0, 0.76, 0);
    put(parent, hips, bag);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.016, 8, 22), cloth);
    band.rotation.x = Math.PI / 2;
    band.scale.set(1.15, 0.82, 1);
    band.position.set(0, 0.8, 0);
    put(parent, band, bag);
  }
  for (const side of [-1, 1]) {
    const x = side * 0.09;
    const hip = new THREE.Vector3(x, 0.7, 0.01);
    const knee = new THREE.Vector3(x, 0.36, 0.02);
    const ankle = new THREE.Vector3(x * 0.92, 0.07, 0.03);
    limb(parent, bag, hip, knee, radii.thigh, radii.knee, mat);
    limb(parent, bag, knee, ankle, radii.calf, radii.ankle, mat);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(radii.knee, 12, 10), mat);
    cap.position.copy(knee);
    put(parent, cap, bag);
    if (sock) {
      limb(
        parent,
        bag,
        new THREE.Vector3(x, 0.14, 0.03),
        new THREE.Vector3(x, 0.07, 0.04),
        radii.ankle + 0.014,
        radii.ankle + 0.012,
        clothMaterial(sock, bag, 2),
      );
    }
    addShoe(parent, bag, shoe ?? BARE_SHOE, x);
  }
}

function addShoe(parent: THREE.Object3D, bag: Bag, item: Item, x: number) {
  const mat = clothMaterial(item, bag, 1);
  const boot = item.id === "shoes-boots";
  const trainer = item.id === "shoes-galaxy";
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.028, boot ? 0.3 : 0.28), mat);
  sole.position.set(x, 0.018, 0.05);
  put(parent, sole, bag);
  const welt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, boot ? 0.26 : 0.24), mat);
  welt.position.set(x, 0.036, 0.05);
  put(parent, welt, bag);
  const upper = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 14), mat);
  upper.scale.set(0.82, boot ? 1.2 : trainer ? 0.7 : 0.62, 1.35);
  upper.position.set(x, boot ? 0.09 : 0.07, 0.04);
  put(parent, upper, bag);
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), mat);
  toe.scale.set(0.9, 0.55, 1.05);
  toe.position.set(x, 0.045, boot ? 0.17 : 0.16);
  put(parent, toe, bag);
  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), mat);
  heel.scale.set(0.9, 0.75, 0.75);
  heel.position.set(x, 0.045, -0.05);
  put(parent, heel, bag);
}

function addHair(head: THREE.Group, bag: Bag, person: Person, mat: THREE.Material) {
  const style = person.hair;
  if (style === "none") return;
  const bulk = style === "quiff" ? 0.14 : style === "long" ? 0.1 : 0.12;
  if (style !== "curls") {
    const shell = new THREE.Mesh(hairShell(person.face, bulk), mat);
    put(head, shell, bag);
  }
  if (style === "curls") {
    for (let ring = 0; ring < 6; ring += 1) {
      const y = 0.92 - ring * 0.18;
      const count = ring < 2 ? 7 : 9;
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2 + ring * 0.35;
        const span = Math.sqrt(Math.max(0.15, 1 - y * y * 0.7));
        const x = Math.cos(a) * span * 0.78;
        const z = Math.sin(a) * span * 0.72;
        if (z > 0.28 && y < 0.55) continue;
        const curl = new THREE.Mesh(new THREE.SphereGeometry(0.145 + (i % 3) * 0.012, 10, 8), mat);
        curl.position.set(x, y, z);
        put(head, curl, bag);
      }
    }
  }

  if (style === "side") {
    const sweep = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), mat);
    sweep.scale.set(1.3, 0.45, 0.7);
    sweep.position.set(0.22, 0.42, 0.62);
    put(head, sweep, bag);
  }
  if (style === "quiff") {
    const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), mat);
    quiff.scale.set(0.85, 0.7, 0.85);
    quiff.position.set(0, 0.72, 0.42);
    put(head, quiff, bag);
  }
  if (style === "long") {
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 1.15, 6, 12), mat);
      lock.position.set(side * 0.72, -0.55, 0.05);
      put(head, lock, bag);
    }
    const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.05, 6, 12), mat);
    back.position.set(0, -0.45, -0.55);
    put(head, back, bag);
  }
}

function addHead(parent: THREE.Object3D, bag: Bag, person: Person) {
  const skinHexValue = skinHex(person.skin);
  const skin = skinMaterial(skinHexValue, bag);
  const head = new THREE.Group();
  head.position.set(0, HEAD_Y, 0);
  head.scale.setScalar(0.33);
  parent.add(head);

  const skull = new THREE.Mesh(headGeometry(person.face), skin);
  put(head, skull, bag);

  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex(person.hairColour), roughness: 0.72, side: THREE.DoubleSide });
  bag.mats.push(hairMat);
  addHair(head, bag, person, hairMat);

  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 1.08, -0.02, 0.02);
    ear.rotation.y = side * -0.4;
    head.add(ear);
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), skin);
    outer.scale.set(0.34, 1.15, 0.48);
    put(ear, outer, bag);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), skin);
    bowl.scale.set(0.45, 0.7, 0.4);
    bowl.position.set(side * 0.02, 0.02, 0.06);
    put(ear, bowl, bag);
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), skin);
    lobe.position.set(0, -0.16, 0.02);
    lobe.scale.set(0.7, 0.8, 0.55);
    put(ear, lobe, bag);
  }

  const white = new THREE.MeshStandardMaterial({ color: "#f4f1ea", roughness: 0.28 });
  const irisMat = new THREE.MeshStandardMaterial({ color: eyeHex(person.eyes), roughness: 0.25 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: "#140e0a", roughness: 0.35 });
  const catchMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.1 });
  bag.mats.push(white, irisMat, pupilMat, catchMat);
  const browMat = new THREE.MeshStandardMaterial({
    color: person.hair === "none" ? blendHex(skinHexValue, "#1b1915", 0.72) : hairHex(person.hairColour),
    roughness: 0.65,
  });
  bag.mats.push(browMat);

  for (const side of [-1, 1]) {
    const x = side * 0.32;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), white);
    eye.scale.set(1.15, 0.78, 0.38);
    eye.position.set(x, 0.1, 0.92);
    put(head, eye, bag);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), irisMat);
    iris.scale.set(1, 1, 0.35);
    iris.position.set(x, 0.09, 1.0);
    put(head, iris, bag);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), pupilMat);
    pupil.scale.set(1, 1, 0.3);
    pupil.position.set(x, 0.088, 1.03);
    put(head, pupil, bag);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), catchMat);
    dot.position.set(x - 0.03, 0.12, 1.05);
    put(head, dot, bag);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), skin);
    lid.scale.set(1.4, 0.28, 0.35);
    lid.position.set(x, 0.18, 0.96);
    put(head, lid, bag);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.16, 4, 8), browMat);
    brow.rotation.z = Math.PI / 2 + side * -0.18;
    brow.position.set(x, 0.28, 0.84);
    put(head, brow, bag);
  }

  const lip = new THREE.MeshStandardMaterial({ color: blendHex(skinHexValue, "#9a3040", 0.72), roughness: 0.48 });
  bag.mats.push(lip);
  limb(head, bag, new THREE.Vector3(0, 0.06, 0.9), new THREE.Vector3(0, -0.04, 1.02), 0.022, 0.04, skin);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), skin);
  tip.scale.set(0.8, 0.62, 0.58);
  tip.position.set(0, -0.06, 1.12);
  put(head, tip, bag);
  const nostrilMat = new THREE.MeshStandardMaterial({ color: blendHex(skinHexValue, "#3a2418", 0.4), roughness: 0.7 });
  bag.mats.push(nostrilMat);
  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), nostrilMat);
    nostril.scale.set(1, 0.55, 0.7);
    nostril.position.set(side * 0.05, -0.1, 1.02);
    put(head, nostril, bag);
  }

  const smile = new THREE.Shape();
  smile.moveTo(-0.16, 0.012);
  smile.quadraticCurveTo(-0.08, 0.055, 0, 0.028);
  smile.quadraticCurveTo(0.08, 0.055, 0.16, 0.012);
  smile.quadraticCurveTo(0.08, -0.07, 0, -0.05);
  smile.quadraticCurveTo(-0.08, -0.07, -0.16, 0.012);
  const mouth = new THREE.Mesh(new THREE.ExtrudeGeometry(smile, { depth: 0.012, bevelEnabled: false }), lip);
  mouth.position.set(0, -0.3, 0.98);
  put(head, mouth, bag);

  if (person.beard !== "none") {
    const beardMat =
      person.beard === "stubble"
        ? new THREE.MeshStandardMaterial({
            color: blendHex(skinHexValue, hairHex(person.hairColour), 0.55),
            transparent: true,
            opacity: 0.45,
            roughness: 0.9,
          })
        : hairMat;
    if (person.beard === "stubble") bag.mats.push(beardMat);
    if (person.beard === "stubble" || person.beard === "short" || person.beard === "full") {
      const chin = new THREE.Mesh(new THREE.SphereGeometry(person.beard === "full" ? 0.22 : 0.16, 14, 12), beardMat);
      chin.scale.set(1.35, 0.65, 0.5);
      chin.position.set(0, person.beard === "full" ? -0.55 : -0.52, 0.62);
      put(head, chin, bag);
    }
    if (person.beard === "short" || person.beard === "full") {
      for (const side of [-1, 1]) {
        const burn = new THREE.Mesh(new THREE.CapsuleGeometry(person.beard === "full" ? 0.07 : 0.045, 0.22, 4, 8), beardMat);
        burn.position.set(side * 0.36, -0.42, 0.5);
        burn.rotation.z = side * 0.4;
        put(head, burn, bag);
      }
    }
    if (person.beard === "moustache" || person.beard === "short" || person.beard === "full") {
      const tash = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.16, 4, 8), beardMat);
      tash.rotation.z = Math.PI / 2;
      tash.position.set(0, -0.16, 0.96);
      put(head, tash, bag);
    }
  }

  if (person.glasses !== "none") addGlasses(head, bag, person);
  return head;
}

function addGlasses(head: THREE.Group, bag: Bag, person: Person) {
  const frame = new THREE.MeshStandardMaterial({ color: "#241c16", roughness: 0.4, metalness: 0.1 });
  bag.mats.push(frame);
  for (const side of [-1, 1]) {
    const x = side * 0.32;
    if (person.glasses === "round") {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.012, 8, 28), frame);
      ring.position.set(x, 0.1, 1.02);
      put(head, ring, bag);
    } else {
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.02), frame);
      top.position.set(x, 0.18, 0.9);
      put(head, top, bag);
      const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.016, 0.02), frame);
      bottom.position.set(x, -0.06, 0.9);
      put(head, bottom, bag);
      for (const edge of [-1, 1]) {
        const sideBar = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.22, 0.02), frame);
        sideBar.position.set(x + edge * 0.16, 0.06, 0.9);
        put(head, sideBar, bag);
      }
    }
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.62), frame);
    temple.position.set(side * 0.55, 0.16, 0.55);
    put(head, temple, bag);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.02), frame);
  bridge.position.set(0, 0.12, 0.92);
  put(head, bridge, bag);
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

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.18, 24), skin);
  neck.position.set(0, 1.28, 0);
  put(group, neck, bag);

  const sleeves: Array<{ item: Item; reach: "short" | "long"; girth: number }> = [];
  if (look.tee) {
    addGarment(group, bag, look.tee, half, 0.74, 1.16);
    sleeves.push({ item: look.tee, reach: "short", girth: 0 });
  } else {
    addGarment(group, bag, { id: "skin-body", name: "Body", color: skinHex(person.skin), colorName: "Skin", texture: "plain" }, half * 0.92, 0.72, 1.14);
  }
  if (look.knit) {
    addGarment(group, bag, look.knit, half * 1.06, 0.7, 1.18);
    sleeves.push({ item: look.knit, reach: "long", girth: 0.012 });
  }
  if (look.fleece) {
    addGarment(group, bag, look.fleece, half * 1.12, 0.62, 1.2);
    sleeves.push({ item: look.fleece, reach: "long", girth: 0.02 });
  }
  if (look.coat) {
    const long = look.coat.length === "long";
    addGarment(group, bag, look.coat, half * 1.18, long ? 0.42 : 0.6, 1.22);
    sleeves.push({ item: look.coat, reach: "long", girth: 0.018 });
  }

  addLimbs(group, bag, half, skin, sleeves);
  addLegs(group, bag, skin, look.trousers, look.sock, look.shoe);
  const head = addHead(group, bag, person);
  if (look.hat) addHat(head, bag, look.hat);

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
