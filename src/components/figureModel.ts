import * as THREE from "three";
import type { Coat, Item, Sock, Trouser } from "../data/wardrobe";
import { mixHex, threadColors } from "../logic/colors";
import { trouserShape } from "../logic/outfit";
import { blendHex, eyeHex, hairHex, skinHex, type BodyId, type Person } from "../logic/person";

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

/** Full shoulder width. Broad is the default, wider than the head. */
export function shoulderSpan(body: BodyId): number {
  if (body === "narrow") return 0.7;
  if (body === "regular") return 0.84;
  return 0.98;
}

const HEAD_Y = 1.46;
const HEAD_R = 0.3;

type Bag = { geos: THREE.BufferGeometry[]; mats: THREE.Material[] };

function track(bag: Bag, mesh: THREE.Mesh): THREE.Mesh {
  bag.geos.push(mesh.geometry);
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  bag.mats.push(...mats);
  return mesh;
}

function skinMaterial(hex: string, bag: Bag): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.58, metalness: 0.02 });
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
  ctx.strokeStyle = lo;
  ctx.fillStyle = motif;
  ctx.lineWidth = 2;
  const kind = item.texture;
  if (kind === "denim" || kind === "weave" || kind === "herringbone") {
    ctx.beginPath();
    for (let i = -128; i < 256; i += kind === "herringbone" ? 10 : 7) {
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
    }
    ctx.stroke();
    if (kind === "herringbone") {
      ctx.beginPath();
      for (let y = 8; y < 128; y += 16) {
        ctx.moveTo(0, y);
        for (let x = 0; x <= 128; x += 8) ctx.lineTo(x, y + (x / 8) % 2 === 0 ? -4 : 4);
      }
      ctx.stroke();
    }
  } else if (kind === "cords" || kind === "rib" || kind === "fine-rib" || kind === "jersey" || kind === "knit" || kind === "cable") {
    const gap = kind === "fine-rib" || kind === "jersey" ? 4 : kind === "cords" ? 6 : 8;
    ctx.beginPath();
    for (let y = 0; y < 128; y += gap) {
      ctx.moveTo(0, y);
      if (kind === "cable") {
        ctx.bezierCurveTo(32, y - 4, 96, y + 4, 128, y);
      } else {
        ctx.lineTo(128, y);
      }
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
    for (let i = 0; i < 80; i += 1) {
      ctx.beginPath();
      ctx.arc(Math.random() * 128, Math.random() * 128, kind === "sheepskin" ? 3 : 1.4, 0, Math.PI * 2);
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
    roughness: item.texture === "sheen" || item.texture === "wax" || item.texture === "leather" ? 0.35 : 0.78,
    metalness: item.texture === "sheen" ? 0.08 : 0,
    side: THREE.DoubleSide,
  });
  bag.mats.push(mat);
  return mat;
}

function put(parent: THREE.Object3D, mesh: THREE.Mesh, bag: Bag): THREE.Mesh {
  parent.add(track(bag, mesh));
  return mesh;
}

function sphere(parent: THREE.Object3D, bag: Bag, r: number, material: THREE.Material, x: number, y: number, z: number, scale?: [number, number, number]): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), material);
  mesh.position.set(x, y, z);
  if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
  return put(parent, mesh, bag);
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
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 18), material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return put(parent, mesh, bag);
}

function torsoShell(bag: Bag, material: THREE.Material, half: number, top: number, bottom: number, open: number): THREE.Mesh {
  const span = top - bottom;
  const points = [
    new THREE.Vector2(half * 0.34, top),
    new THREE.Vector2(half, top - span * 0.08),
    new THREE.Vector2(half * 0.9, top - span * 0.28),
    new THREE.Vector2(half * 0.72, top - span * 0.62),
    new THREE.Vector2(half * 0.8, bottom),
  ];
  const gap = open ? 1.2 : 0;
  const geo = new THREE.LatheGeometry(points, 28, gap / 2, Math.PI * 2 - gap);
  const mesh = new THREE.Mesh(geo, material);
  bag.geos.push(geo);
  return mesh;
}

function addArms(
  parent: THREE.Object3D,
  bag: Bag,
  half: number,
  skin: THREE.Material,
  sleeves: Array<{ item: Item; reach: "short" | "long"; girth: number }>,
) {
  const shoulderY = 1.12;
  const elbowY = 0.82;
  const wristY = 0.56;
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Vector3(side * half * 0.78, shoulderY, 0.02);
    const elbow = new THREE.Vector3(side * (half + 0.03), elbowY, 0.05);
    const wrist = new THREE.Vector3(side * (half - 0.01), wristY, 0.06);
    limb(parent, bag, shoulder, elbow, 0.055, 0.046, skin);
    limb(parent, bag, elbow, wrist, 0.044, 0.036, skin);
    sphere(parent, bag, 0.048, skin, wrist.x, wrist.y - 0.02, wrist.z + 0.01, [0.82, 1.15, 0.6]);
    sphere(parent, bag, 0.028, skin, wrist.x - side * 0.04, wrist.y - 0.005, wrist.z + 0.03);
    for (const sleeve of sleeves) {
      const mat = clothMaterial(sleeve.item, bag, 2);
      const end = sleeve.reach === "short" ? elbow : wrist;
      limb(parent, bag, shoulder, end, 0.058 + sleeve.girth, 0.046 + sleeve.girth, mat);
      sphere(parent, bag, 0.09 + sleeve.girth * 0.4, mat, shoulder.x, shoulder.y + 0.02, 0, [1, 0.85, 0.85]);
    }
  }
}

function addLegs(parent: THREE.Object3D, bag: Bag, trousers: Trouser | null, sock: Sock | null, shoe: Item | null) {
  const shape = trouserShape(trousers);
  const hip = trousers ? clothMaterial(trousers, bag, 3) : null;
  const radii =
    shape === "wide"
      ? { thigh: 0.1, knee: 0.11, ankle: 0.13 }
      : shape === "barrel"
        ? { thigh: 0.08, knee: 0.12, ankle: 0.09 }
        : shape === "jogger"
          ? { thigh: 0.095, knee: 0.08, ankle: 0.07 }
          : { thigh: 0.09, knee: 0.075, ankle: 0.065 };
  if (hip && trousers) {
    sphere(parent, bag, 0.16, hip, 0, 0.8, 0, [shape === "wide" ? 1.45 : 1.2, 0.5, 0.72]);
  }
  for (const side of [-1, 1]) {
    const x = side * 0.1;
    const hipP = new THREE.Vector3(x, 0.76, 0.01);
    const knee = new THREE.Vector3(x, 0.44, 0.02);
    const ankle = new THREE.Vector3(x, 0.12, 0.02);
    const mat = hip ?? new THREE.MeshStandardMaterial({ color: "#d7c2ae", roughness: 0.6 });
    if (!hip) bag.mats.push(mat as THREE.Material);
    limb(parent, bag, hipP, knee, radii.thigh, radii.knee, mat);
    limb(parent, bag, knee, ankle, radii.knee, radii.ankle, mat);
    if (sock) {
      const band = limb(parent, bag, new THREE.Vector3(x, 0.16, 0.02), new THREE.Vector3(x, 0.08, 0.02), radii.ankle + 0.012, radii.ankle + 0.01, clothMaterial(sock, bag, 2));
      band.position.z += 0;
    }
    if (shoe) addShoe(parent, bag, shoe, x);
  }
}

function addShoe(parent: THREE.Object3D, bag: Bag, item: Item, x: number) {
  const mat = clothMaterial(item, bag, 1);
  const boot = item.id === "shoes-boots";
  const trainer = item.id === "shoes-galaxy";
  const mesh = sphere(parent, bag, boot ? 0.09 : 0.075, mat, x, boot ? 0.09 : 0.07, 0.04, [
    0.95,
    boot ? 1.15 : trainer ? 0.7 : 0.55,
    boot ? 1.55 : 1.7,
  ]);
  mesh.position.z = 0.045;
  if (item.accent && item.accentAt === "side") {
    const stripe = new THREE.MeshStandardMaterial({ color: item.accent, roughness: 0.5 });
    bag.mats.push(stripe);
    sphere(parent, bag, 0.02, stripe, x, 0.06, 0.07, [1.4, 0.35, 0.8]);
  }
}

function addHead(parent: THREE.Object3D, bag: Bag, person: Person): THREE.Group {
  const skinHexValue = skinHex(person.skin);
  const skin = skinMaterial(skinHexValue, bag);
  const head = new THREE.Group();
  head.position.set(0, HEAD_Y, 0);
  const scale = person.face === "oval" ? [0.9, 1.14, 0.96] : person.face === "square" ? [1.1, 0.96, 0.96] : [1, 1, 1];
  head.scale.set(scale[0], scale[1], scale[2]);
  parent.add(head);

  sphere(head, bag, HEAD_R, skin, 0, 0, 0);

  const hair = hairHex(person.hairColour);
  const hairMat = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.72 });
  bag.mats.push(hairMat);
  if (person.hair !== "none") addHair(head, bag, person, hairMat);

  for (const side of [-1, 1]) {
    sphere(head, bag, 0.07, skin, side * 0.28, -0.01, 0, [0.42, 0.85, 0.55]);
  }

  const lid = blendHex(skinHexValue, "#1b1915", 0.55);
  const lidMat = new THREE.MeshStandardMaterial({ color: lid, roughness: 0.5 });
  bag.mats.push(lidMat);
  const white = new THREE.MeshStandardMaterial({ color: "#fffdf8", roughness: 0.2 });
  const iris = new THREE.MeshStandardMaterial({ color: eyeHex(person.eyes), roughness: 0.25 });
  const pupil = new THREE.MeshStandardMaterial({ color: "#141414", roughness: 0.3 });
  const catchlight = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.1 });
  bag.mats.push(white, iris, pupil, catchlight);
  for (const side of [-1, 1]) {
    const x = side * 0.09;
    const eye = sphere(head, bag, 0.07, white, x, 0.035, 0.3, [1, 0.86, 0.55]);
    eye.renderOrder = 2;
    const irisMesh = sphere(head, bag, 0.04, iris, x, 0.03, 0.34);
    irisMesh.renderOrder = 3;
    const pupilMesh = sphere(head, bag, 0.02, pupil, x, 0.028, 0.365);
    pupilMesh.renderOrder = 4;
    const dot = sphere(head, bag, 0.011, catchlight, x - 0.016, 0.045, 0.378);
    dot.renderOrder = 5;
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.08, 4, 8), hairMat);
    bag.geos.push(brow.geometry);
    brow.rotation.z = Math.PI / 2 + side * -0.2;
    brow.position.set(x, 0.115, 0.33);
    brow.renderOrder = 3;
    head.add(brow);
  }

  const nose = blendHex(skinHexValue, "#1b1915", 0.22);
  const noseMat = skinMaterial(nose, bag);
  sphere(head, bag, 0.042, noseMat, 0, -0.035, 0.32, [0.75, 0.6, 0.65]);
  sphere(head, bag, 0.015, noseMat, -0.02, -0.06, 0.345);
  sphere(head, bag, 0.015, noseMat, 0.02, -0.06, 0.345);

  const lip = blendHex(skinHexValue, "#8a3038", 0.55);
  const lipMat = new THREE.MeshStandardMaterial({ color: lip, roughness: 0.45 });
  bag.mats.push(lipMat);
  const smile = new THREE.Shape();
  smile.moveTo(-0.07, 0.016);
  smile.quadraticCurveTo(-0.03, 0.04, 0, 0.016);
  smile.quadraticCurveTo(0.03, 0.04, 0.07, 0.016);
  smile.quadraticCurveTo(0, -0.05, -0.07, 0.016);
  const mouth = new THREE.Mesh(new THREE.ExtrudeGeometry(smile, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), lipMat);
  bag.geos.push(mouth.geometry);
  mouth.position.set(0, -0.09, 0.28);
  head.add(mouth);

  if (person.beard !== "none") addBeard(head, bag, person, hairMat, skinHexValue);
  if (person.glasses !== "none") addGlasses(head, bag, person);
  return head;
}

function addHair(head: THREE.Group, bag: Bag, person: Person, material: THREE.Material) {
  const style = person.hair;
  if (style === "curls") {
    const spots: Array<[number, number, number, number]> = [
      [0, 0.2, -0.08, 0.14],
      [-0.18, 0.14, 0.04, 0.11],
      [0.18, 0.14, 0.04, 0.11],
      [-0.24, 0.0, -0.02, 0.1],
      [0.24, 0.0, -0.02, 0.1],
      [-0.16, 0.06, -0.2, 0.12],
      [0.16, 0.06, -0.2, 0.12],
      [0, 0.08, -0.24, 0.13],
      [0, 0.24, 0.02, 0.11],
    ];
    for (const [x, y, z, r] of spots) sphere(head, bag, r, material, x, y, z);
    return;
  }
  sphere(head, bag, 0.31, material, 0, 0.06, -0.04, [1.02, style === "quiff" ? 0.78 : 0.66, 1.06]);
  if (style === "quiff") sphere(head, bag, 0.12, material, 0.04, 0.2, 0.12, [1.1, 0.9, 1.3]);
  if (style === "side") sphere(head, bag, 0.1, material, 0.12, 0.16, 0.12, [1.4, 0.55, 1]);
  if (style === "long") {
    limb(head, bag, new THREE.Vector3(0, 0.02, -0.22), new THREE.Vector3(0, -0.42, -0.16), 0.16, 0.1, material);
    limb(head, bag, new THREE.Vector3(-0.22, 0.02, 0.02), new THREE.Vector3(-0.2, -0.28, 0.06), 0.05, 0.035, material);
    limb(head, bag, new THREE.Vector3(0.22, 0.02, 0.02), new THREE.Vector3(0.2, -0.28, 0.06), 0.05, 0.035, material);
  }
}

function addBeard(head: THREE.Group, bag: Bag, person: Person, hair: THREE.Material, skin: string) {
  const mat =
    person.beard === "stubble"
      ? new THREE.MeshStandardMaterial({ color: blendHex(skin, hairHex(person.hairColour), 0.45), roughness: 0.8, transparent: true, opacity: 0.55 })
      : hair;
  if (person.beard === "stubble") bag.mats.push(mat);
  const full = person.beard === "full";
  const short = person.beard === "short" || full;
  if (short || person.beard === "stubble") {
    sphere(head, bag, full ? 0.11 : 0.08, mat, 0, -0.16, 0.2, [1.15, full ? 0.85 : 0.55, 0.7]);
    for (const side of [-1, 1]) {
      sphere(head, bag, full ? 0.065 : 0.045, mat, side * 0.14, -0.08, 0.18, [0.65, 0.9, 0.55]);
    }
  }
  if (person.beard === "moustache" || short) {
    for (const side of [-1, 1]) sphere(head, bag, 0.028, mat, side * 0.03, -0.09, 0.29, [1.3, 0.45, 0.6]);
  }
}

function addGlasses(head: THREE.Group, bag: Bag, person: Person) {
  const frame = new THREE.MeshStandardMaterial({ color: "#241c16", roughness: 0.35, metalness: 0.15 });
  bag.mats.push(frame);
  for (const side of [-1, 1]) {
    const x = side * 0.1;
    if (person.glasses === "round") {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.008, 10, 24), frame);
      bag.geos.push(ring.geometry);
      ring.position.set(x, 0.03, 0.34);
      head.add(ring);
    } else {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.012), frame);
      bag.geos.push(rim.geometry);
      rim.position.set(x, 0.03, 0.34);
      head.add(rim);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.016), frame);
      bag.geos.push(bar.geometry);
      bar.position.set(x, 0.06, 0.35);
      head.add(bar);
    }
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.22), frame);
    bag.geos.push(temple.geometry);
    temple.position.set(side * 0.2, 0.03, 0.16);
    head.add(temple);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 0.01), frame);
  bag.geos.push(bridge.geometry);
  bridge.position.set(0, 0.03, 0.34);
  head.add(bridge);
}

function addHat(head: THREE.Object3D, bag: Bag, item: Item) {
  const mat = clothMaterial(item, bag, 2);
  const beanie = /beanie/i.test(`${item.id} ${item.name}`);
  if (beanie) {
    sphere(head, bag, 0.2, mat, 0, 0.2, -0.05, [1.25, 0.7, 1.2]);
    return;
  }
  sphere(head, bag, 0.32, mat, 0, 0.1, -0.02, [1.02, 0.5, 1.02]);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.16), mat);
  bag.geos.push(brim.geometry);
  brim.position.set(0, 0.04, 0.22);
  head.add(brim);
  if (item.accent) {
    const logo = new THREE.MeshStandardMaterial({ color: item.accent, roughness: 0.5 });
    bag.mats.push(logo);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.01), logo);
    bag.geos.push(mark.geometry);
    mark.position.set(0, 0.12, 0.28);
    head.add(mark);
  }
}

function addTop(parent: THREE.Object3D, bag: Bag, item: Item, half: number, top: number, bottom: number, open: boolean) {
  const mat = clothMaterial(item, bag, 3);
  const shell = torsoShell(bag, mat, half, top, bottom, open ? 1 : 0);
  parent.add(shell);
  if (open) {
    const lining = clothMaterial({ ...item, color: mixHex(item.color, 0, 0.25), texture: "plain" }, bag, 1);
    const inner = torsoShell(bag, lining, half * 0.94, top - 0.01, bottom + 0.01, 1);
    parent.add(inner);
  }
}

export function createFigure(look: FigureLook, person: Person): { group: THREE.Group; dispose: () => void } {
  const bag: Bag = { geos: [], mats: [] };
  const group = new THREE.Group();
  const half = shoulderSpan(person.body) / 2;
  const skin = skinMaterial(skinHex(person.skin), bag);

  const chest = half * 0.62;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, chest * 0.55, 0.14, 20), skin);
  bag.geos.push(neck.geometry);
  neck.position.set(0, 1.22, 0);
  group.add(neck);
  sphere(group, bag, 0.2, skin, 0, 1.0, 0, [chest / 0.2, 1.15, 0.72]);

  const sleeves: Array<{ item: Item; reach: "short" | "long"; girth: number }> = [];
  const closedTop = (item: Item, grow: number, reach: "short" | "long", girth: number) => {
    const mat = clothMaterial(item, bag, 3);
    sphere(group, bag, 0.2 * grow, mat, 0, 1.0, 0, [chest / 0.2, 1.18, 0.76]);
    sleeves.push({ item, reach, girth });
  };
  if (look.tee) closedTop(look.tee, 1.06, look.knit || look.fleece || look.coat ? "long" : "short", 0.008);
  if (look.knit) closedTop(look.knit, 1.12, "long", 0.02);
  if (look.fleece) {
    addTop(group, bag, look.fleece, 0.3, 1.26, 0.78, true);
    sleeves.push({ item: look.fleece, reach: "long", girth: 0.036 });
  }
  if (look.coat) {
    const long = look.coat.length === "long";
    addTop(group, bag, look.coat, 0.34, 1.28, long ? 0.36 : 0.74, true);
    sleeves.push({ item: look.coat, reach: "long", girth: 0.05 });
  }

  addArms(group, bag, chest * 0.92, skin, sleeves);
  addLegs(group, bag, look.trousers, look.sock, look.shoe);
  const head = addHead(group, bag, person);
  if (look.hat) addHat(head, bag, look.hat);

  if (look.tee && look.knit) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 8, 20), clothMaterial(look.tee, bag, 1));
    bag.geos.push(collar.geometry);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 1.3, 0);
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
