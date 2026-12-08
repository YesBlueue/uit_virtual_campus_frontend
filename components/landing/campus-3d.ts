// The landing page's live 3D campus (plain three.js, no React), loaded only on
// computers with a mouse. Phones keep the pictures.
//  - createHero: the hero model. Floors rise into place once on load; hovering a
//    room tints it like the real map and reports its label; hovering a building
//    lifts its floors apart so the rooms inside show.
//  - createStepDemo: the small "See it on the map" view in How it works, which
//    flies to one room, highlights it, and flies back, on a loop.
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CAMPUS_MODEL_URL } from "@/lib/campus-model";
import type { RoomLabels } from "./room-labels";

/** The hero picture's shape (public/landing/campus-hero.webp); the live view is framed identically. */
export const HERO_ASPECT = 1600 / 727;
const HOVER_TINT = "#e8bf5a"; // same as the real map
const HERO_VIEW = { elev: 30, az: 0, fov: 30, margin: 0.985 };

// ---------------------------------------------------------------- loading

let modelPromise: Promise<Object3D> | null = null;

/** Loads the campus once; the hero and the step demo each get their own copy of the node tree. */
function loadCampus(): Promise<Object3D> {
  modelPromise ??= new GLTFLoader().loadAsync(CAMPUS_MODEL_URL).then((gltf) => {
    const seen = new Map<Material, boolean>();
    gltf.scene.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      let glassy = false;
      for (const material of [child.material].flat() as Material[]) {
        if (!seen.has(material)) seen.set(material, makeSeeThroughIfTranslucent(material));
        glassy ||= seen.get(material)!;
      }
      child.castShadow = !glassy; // a see-through railing casting a solid shadow looks wrong
      child.receiveShadow = true;
    });
    // The model is 3,000+ separate meshes, one draw call each (twice with shadows). Merge
    // everything that never moves on its own: each floor of each building, and each piece of
    // the site. Rooms stay separate (each merged on its own) so they can be hovered and tinted.
    const roomNodes: Object3D[] = [];
    gltf.scene.traverse((node) => {
      if (/^room_/.test(node.name)) roomNodes.push(node);
    });
    for (const room of roomNodes) mergeByMaterial(room);
    for (const top of [...gltf.scene.children]) {
      if (/^room_/.test(top.name)) continue;
      if (/^Building_\d+$/.test(top.name)) {
        for (const part of [...top.children]) if (!/_Rooms$/.test(part.name)) mergeByMaterial(part);
      } else mergeByMaterial(top);
    }
    return gltf.scene;
  });
  return modelPromise.then((scene) => scene.clone(true)); // shares geometry and materials
}

/** Replaces the meshes under `unit` (outside any room) with one mesh per material. */
function mergeByMaterial(unit: Object3D) {
  unit.updateMatrixWorld(true);
  const toUnit = unit.matrixWorld.clone().invert();
  const groups = new Map<string, { material: Material; geometries: BufferGeometry[]; meshes: Mesh[] }>();
  unit.traverse((child) => {
    if (!(child instanceof Mesh) || Array.isArray(child.material)) return;
    for (let node: Object3D | null = child; node && node !== unit; node = node.parent) if (/^room_/.test(node.name)) return; // rooms merge on their own
    const geometry = child.geometry as BufferGeometry;
    // mergeGeometries needs the same attributes (and indexed-ness) throughout a group.
    const key = `${child.material.uuid}|${Object.keys(geometry.attributes).sort().join(",")}|${geometry.index ? 1 : 0}`;
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { material: child.material, geometries: [], meshes: [] }));
    group.geometries.push(geometry.clone().applyMatrix4(new Matrix4().multiplyMatrices(toUnit, child.matrixWorld)));
    group.meshes.push(child);
  });
  for (const { material, geometries, meshes } of groups.values()) {
    if (meshes.length < 2) continue;
    const merged = mergeGeometries(geometries);
    if (!merged) continue;
    for (const mesh of meshes) mesh.removeFromParent();
    const mesh = new Mesh(merged, material);
    mesh.name = `${unit.name}_merged`;
    mesh.castShadow = !material.userData.seeThrough;
    mesh.receiveShadow = true;
    unit.add(mesh);
  }
}

/** Same fix as the real map: textures painted half-transparent (railings, glass) become see-through. */
function makeSeeThroughIfTranslucent(material: Material): boolean {
  const image = (material as MeshStandardMaterial).map?.image as (CanvasImageSource & { width?: number; height?: number }) | undefined;
  if (!image?.width || !image.height) return false;
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return false;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] > 0 && pixels[i] < 255) {
      material.transparent = true;
      material.alphaTest = 0;
      material.depthWrite = false;
      material.userData.seeThrough = true;
      material.needsUpdate = true;
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------- shared helpers

/** Railings and glass: the pointer and the camera look through them. */
function isSeeThrough(object: Object3D) {
  return object instanceof Mesh && ([object.material].flat() as Material[]).some((m) => m.userData.seeThrough);
}

function makeRenderer(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap; // soft edges come from key.shadow.radius
  return renderer;
}

/** The real map's lights, with the key light placed from the model's size so its shadows fit. */
function addLights(scene: Scene, root: Object3D) {
  const box = new Box3().setFromObject(root);
  const center = box.getCenter(new Vector3());
  const radius = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
  const key = new DirectionalLight(0xffffff, 2.1);
  const fill = new DirectionalLight(0xffffff, 0.4);
  const shadowCam = key.shadow.camera;
  shadowCam.left = shadowCam.bottom = -radius * 1.5;
  shadowCam.right = shadowCam.top = radius * 1.5;
  shadowCam.far = radius * 6;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.radius = 4;
  key.castShadow = true;
  key.target.position.copy(center);
  key.position.copy(center).addScaledVector(new Vector3(0.6, 1, 0.6).normalize(), radius * 1.6);
  fill.position.copy(center).add(new Vector3(-radius, radius * 0.6, -radius * 0.8));
  scene.add(new AmbientLight(0xffffff, 0.6), new HemisphereLight(0xdfe9ff, 0x463626, 0.65), key, key.target, fill);
}

function viewDirection(elev: number, az: number) {
  const e = MathUtils.degToRad(elev);
  const a = MathUtils.degToRad(az);
  return new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
}

/** Frames the model tightly: projects a sample of its vertices and moves the camera until they just fill the frame. */
function fitView(root: Object3D, aspect: number, view: { elev: number; az: number; fov: number; margin: number }) {
  const camera = new PerspectiveCamera(view.fov, aspect, 0.1, 100000);
  const points: number[] = [];
  const v = new Vector3();
  root.updateMatrixWorld(true);
  root.traverse((child) => {
    if (!(child instanceof Mesh) || !child.visible) return;
    const position = child.geometry.attributes.position;
    const step = Math.max(1, Math.floor(position.count / 400));
    for (let i = 0; i < position.count; i += step) {
      v.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld);
      points.push(v.x, v.y, v.z);
    }
  });
  const box = new Box3().setFromObject(root);
  const target = box.getCenter(new Vector3());
  const dir = viewDirection(view.elev, view.az);
  const right = new Vector3();
  const up = new Vector3();
  let distance = box.getSize(new Vector3()).length();
  for (let iteration = 0; iteration < 8; iteration++) {
    camera.position.copy(target).addScaledVector(dir, distance);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < points.length; i += 3) {
      v.set(points[i], points[i + 1], points[i + 2]).project(camera);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x);
      y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    const halfHeight = distance * Math.tan(MathUtils.degToRad(view.fov / 2));
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    target.addScaledVector(right, ((x0 + x1) / 2) * halfHeight * aspect).addScaledVector(up, ((y0 + y1) / 2) * halfHeight);
    distance *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / view.margin;
  }
  return { position: target.clone().addScaledVector(dir, distance), target };
}

// One shared material per opacity: a new one on every hover would mean setting up its shader again.
const tintMaterials = new Map<number, MeshBasicMaterial>();
function tintMaterial(opacity: number) {
  let material = tintMaterials.get(opacity);
  if (!material) {
    material = new MeshBasicMaterial({ color: HOVER_TINT, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    tintMaterials.set(opacity, material);
  }
  return material;
}

/** Overlays like the real map's: unlit, matched 1:1 to the room's meshes, never touching their materials. */
function tint(group: Object3D, opacity: number): Mesh[] {
  const meshes: Mesh[] = [];
  group.traverse((child) => {
    if (child instanceof Mesh && !child.userData.tintOverlay) meshes.push(child);
  });
  return meshes.map((child) => {
    const overlay = new Mesh(child.geometry, tintMaterial(opacity));
    overlay.userData.tintOverlay = true;
    overlay.raycast = () => {};
    child.add(overlay);
    return overlay;
  });
}

function untint(overlays: Mesh[]) {
  for (const overlay of overlays) overlay.parent?.remove(overlay);
}

/** "325 · Physics Lab", or just "Room 325" when the room has no name of its own. */
export function roomLabel(rooms: RoomLabels, id: string) {
  const room = rooms[id];
  if (!room) return null;
  return room.name && room.name !== `Room ${room.number}` ? { number: room.number, name: room.name } : { number: room.number, name: null };
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function disposeRenderer(renderer: WebGLRenderer) {
  renderer.setAnimationLoop(null);
  renderer.dispose();
  renderer.forceContextLoss();
}

// ---------------------------------------------------------------- the hero

export type HeroHover = { id: string; x: number; y: number } | null;

type Floor = { k: number; items: { node: Object3D; y: number }[]; base: number; offset: number; goal: number };
/** An elevator shaft at rest: its height, and where its base sits in its own frame (for stretching). */
type Shaft = { node: Object3D; y: number; height: number; localBase: number };
type Building = { floors: Floor[]; gap: number; shafts: Shaft[]; restBox: Box3 };

/**
 * The canvas spans the picture plus `extraTop` (a share of the picture's height) above it,
 * so lifted floors have room. `avoid` is the card above the model: lifted floors stop below
 * it. Resolves once the first frame is drawn.
 */
export async function createHero(
  canvas: HTMLCanvasElement,
  options: {
    rooms: RoomLabels;
    extraTop: number;
    /** Play the floors-rise intro. A function is asked once, when the model is ready. */
    intro: boolean | (() => boolean);
    onHover: (hover: HeroHover) => void;
    avoid?: () => DOMRect | null;
  },
) {
  const { rooms, extraTop, onHover } = options;
  const root = await loadCampus();
  const renderer = makeRenderer(canvas);
  const scene = new Scene();
  scene.add(root);
  addLights(scene, root);
  const home = fitView(root, HERO_ASPECT, HERO_VIEW);
  const camera = new PerspectiveCamera(HERO_VIEW.fov, HERO_ASPECT, 0.1, 100000);
  camera.position.copy(home.position);
  camera.lookAt(home.target);

  // Draw only when something changed, and redo shadows only when floors move.
  let dirty = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    // Draw the picture's frame at the bottom of the taller canvas.
    const pictureHeight = height / (1 + extraTop);
    camera.setViewOffset(width, pictureHeight, 0, -(height - pictureHeight), width, height);
    dirty = true;
  };
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  // Buildings and their floors. Rooms belong to the floor they stand on.
  const buildings = new Map<number, Building>();
  for (const child of root.children) {
    const match = /^Building_(\d+)$/.exec(child.name);
    if (!match) continue;
    const floors: Floor[] = [];
    const ground = child.children.find((c) => /_ground$/.test(c.name));
    if (ground) floors.push({ k: 1, items: [{ node: ground, y: ground.position.y }], base: -Infinity, offset: 0, goal: 0 });
    for (const c of child.children) {
      const level = /_f(\d+)$/.exec(c.name);
      if (level) floors.push({ k: +level[1], items: [{ node: c, y: c.position.y }], base: new Box3().setFromObject(c).min.y, offset: 0, goal: 0 });
    }
    if (!floors.length) continue;
    floors.sort((a, b) => a.k - b.k);
    for (const room of child.children.find((c) => /_Rooms$/.test(c.name))?.children ?? []) {
      const y = new Box3().setFromObject(room).getCenter(new Vector3()).y;
      const floor = [...floors].reverse().find((f) => f.base <= y + 0.01) ?? floors[0];
      floor.items.push({ node: room, y: room.position.y });
    }
    const floorHeight = floors.length > 2 ? floors[2].base - floors[1].base : 4;
    buildings.set(+match[1], {
      floors,
      gap: floorHeight * 0.6,
      shafts: child.children
        .filter((c) => /elevator_shaft/.test(c.name))
        .map((node) => {
          const box = new Box3().setFromObject(node);
          return { node, y: node.position.y, height: box.max.y - box.min.y, localBase: node.worldToLocal(box.min.clone()).y };
        }),
      restBox: new Box3().setFromObject(child),
    });
  }

  // The widest floor gap (up to the usual one) that keeps a lifted building's roof below the card.
  // The back buildings' roofs already sit near the top of the picture, so they lift less.
  const corner = new Vector3();
  const liftGap = (building: Building) => {
    const card = options.avoid?.();
    const top = building.floors.at(-1)?.k ?? 1;
    if (!card || top < 2) return building.gap;
    const rect = canvas.getBoundingClientRect();
    const limit = 1 - 2 * ((card.bottom + 6 - rect.top) / rect.height); // the card's bottom edge, in -1..1 units
    const box = building.restBox;
    const roofTop = (lift: number) =>
      Math.max(
        ...[[box.min.x, box.min.z], [box.min.x, box.max.z], [box.max.x, box.min.z], [box.max.x, box.max.z]].map(
          ([x, z]) => corner.set(x, box.max.y + lift, z).project(camera).y,
        ),
      );
    let low = 0;
    let high = building.gap * (top - 1);
    if (roofTop(high) <= limit) return building.gap;
    if (roofTop(0) > limit) return 0;
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (roofTop(mid) <= limit) low = mid;
      else high = mid;
    }
    return low / (top - 1);
  };

  const roomOf = (object: Object3D | null) => {
    for (let node = object; node; node = node.parent) if (rooms[node.name]) return node;
    return null;
  };
  const buildingOf = (object: Object3D | null) => {
    for (let node = object; node; node = node.parent) {
      const match = /^Building_(\d+)$/.exec(node.name);
      if (match) return +match[1];
    }
    return null;
  };

  // Floors rise: every floor above the ground drops into place, building by building.
  const order = [...buildings.values()];
  /** When floor k of building b starts dropping (seconds into the intro); each drop takes 0.5 s. */
  const dropStart = (b: Building, k: number) => 0.15 + (k - 2) * 0.22 + order.indexOf(b) * 0.07;
  const dropOffset = (b: Building, s: number) => b.gap * 6 * (1 - easeOut(s));
  const floorAt = (b: Building, y: number) => [...b.floors].reverse().find((f) => f.base <= y + 0.01) ?? b.floors[0];

  // The elevator shafts, stairs, landings and bridge drop too, each landing with the floor it
  // reaches in the later of the buildings it joins: shafts and stairs with the top floor, the
  // bridge with its own floor.
  const byNumber = (...ns: number[]) => ns.map((n) => buildings.get(n)).filter((b): b is Building => !!b);
  const extras: { node: Object3D; y: number; start: number; building: Building }[] = [];
  const addExtra = (node: Object3D | undefined, joins: Building[], byBase = false) => {
    if (!node || !joins.length) return;
    const box = new Box3().setFromObject(node);
    const height = byBase ? box.min.y : box.max.y - 0.5;
    const start = Math.max(...joins.map((b) => dropStart(b, Math.max(2, floorAt(b, height).k))));
    extras.push({ node, y: node.position.y, start, building: joins[0] });
  };
  for (const [n, b] of buildings) for (const shaft of b.shafts) addExtra(shaft.node, byNumber(n));
  for (const name of ["Stairs_B1_B2", "Landings_B1_B2"]) addExtra(root.getObjectByName(name), byNumber(1, 2));
  for (const name of ["Stairs_B4_B3", "Landings_B4_B3"]) addExtra(root.getObjectByName(name), byNumber(4, 3));
  addExtra(root.getObjectByName("Bridge_Floor5"), order, true);

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wantsIntro = typeof options.intro === "function" ? options.intro() : options.intro;
  let introStart = wantsIntro && !reduceMotion ? performance.now() : null;
  const runIntro = (now: number) => {
    if (introStart === null) return;
    const t = (now - introStart) / 1000;
    let done = true;
    for (const building of order) {
      for (const floor of building.floors) {
        if (floor.k === 1) continue;
        const s = MathUtils.clamp((t - dropStart(building, floor.k)) / 0.5, 0, 1);
        floor.offset = dropOffset(building, s);
        for (const item of floor.items) item.node.visible = s > 0;
        if (s < 1) done = false;
      }
    }
    for (const extra of extras) {
      const s = MathUtils.clamp((t - extra.start) / 0.5, 0, 1);
      extra.node.position.y = extra.y + dropOffset(extra.building, s);
      extra.node.visible = s > 0;
      if (s < 1) done = false;
    }
    if (done) introStart = null;
  };

  // Hover: tint + label for the room under the pointer; lift the building under it.
  const raycaster = new Raycaster();
  const mouse = new Vector2();
  let pointer: { x: number; y: number } | null = null;
  let hovered: Object3D | null = null;
  let overlays: Mesh[] = [];
  let lifted: number | null = null;
  let liftedAt = 0;
  let reported: HeroHover = null;
  // What's under the pointer only changes when the pointer moves or the floors do.
  let moved = false;
  let animating = false;
  let hit: { room: Object3D | null; building: number | null; point: Vector3 | null } = { room: null, building: null, point: null };
  const onMove = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY };
    moved = true;
  };
  const onLeave = () => {
    pointer = null;
    moved = true;
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);

  const hoverTick = (now: number) => {
    const rect = canvas.getBoundingClientRect();
    if (moved || animating) {
      moved = false;
      hit = { room: null, building: null, point: null };
      if (pointer && introStart === null) {
        mouse.set(((pointer.x - rect.left) / rect.width) * 2 - 1, -((pointer.y - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(mouse, camera);
        const found = raycaster.intersectObject(root, true).find((h) => h.object.visible && !isSeeThrough(h.object));
        if (found) hit = { room: roomOf(found.object), building: buildingOf(found.object), point: found.point };
      }
    }
    const { room, building, point } = hit;
    if (room !== hovered) {
      untint(overlays);
      overlays = room ? tint(room, 0.35) : [];
      hovered = room;
      dirty = true;
    }
    if (room && point) {
      const p = point.clone().project(camera);
      const x = Math.round(((p.x + 1) / 2) * rect.width);
      const y = Math.round(((1 - p.y) / 2) * rect.height);
      if (!reported || reported.id !== room.name || reported.x !== x || reported.y !== y) onHover((reported = { id: room.name, x, y }));
    } else if (reported) onHover((reported = null));
    // Keep a building open a moment after the pointer leaves it, so it doesn't flicker shut.
    if (building !== null) {
      lifted = building;
      liftedAt = now;
    } else if (lifted !== null && now - liftedAt > 350) lifted = null;
    if (introStart === null) {
      for (const [n, b] of buildings) {
        const gap = n === lifted ? liftGap(b) : 0;
        for (const floor of b.floors) floor.goal = (floor.k - 1) * gap;
      }
    }
  };

  let last = performance.now();
  let resolveReady: (() => void) | null = null;
  const ready = new Promise<void>((resolve) => (resolveReady = resolve));
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const introRunning = introStart !== null;
    runIntro(now);
    hoverTick(now);
    let floorsMoved = introRunning;
    for (const building of buildings.values()) {
      for (const floor of building.floors) {
        if (introStart === null && floor.offset !== floor.goal) {
          floor.offset += (floor.goal - floor.offset) * Math.min(1, dt * 9);
          if (Math.abs(floor.goal - floor.offset) < 0.002) floor.offset = floor.goal;
          floorsMoved = true;
        }
        if (floorsMoved) for (const item of floor.items) item.node.position.y = item.y + floor.offset;
      }
      // A lifted building's shafts stretch to keep reaching its top floor.
      if (introStart === null && floorsMoved) {
        const top = building.floors.at(-1)?.offset ?? 0;
        for (const shaft of building.shafts) {
          const k = (shaft.height + top) / shaft.height;
          shaft.node.scale.y = k;
          shaft.node.position.y = shaft.y + shaft.localBase * (1 - k); // keep the base on the ground
        }
      }
    }
    animating = floorsMoved;
    if (floorsMoved) {
      dirty = true;
      renderer.shadowMap.needsUpdate = true;
    }
    if (!dirty) return;
    dirty = false;
    renderer.render(scene, camera);
    resolveReady?.();
    resolveReady = null;
  };
  // Set up every shader now, the hover tint's included, so the first hover doesn't stutter.
  const anyRoom = Object.keys(rooms).map((id) => root.getObjectByName(id)).find(Boolean);
  const warmUp = anyRoom ? tint(anyRoom, 0.35) : [];
  renderer.compile(scene, camera);
  untint(warmUp);
  runIntro(performance.now()); // hide the upper floors before the first frame
  renderer.setAnimationLoop(frame);
  await ready;

  return {
    /** Pause while the hero is scrolled away. */
    setRunning(running: boolean) {
      last = performance.now();
      dirty = true;
      renderer.setAnimationLoop(running ? frame : null);
    },
    dispose() {
      resizeObserver.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      untint(overlays);
      disposeRenderer(renderer);
    },
  };
}

// ---------------------------------------------------------------- step 2 demo

/** Loops: the whole campus, fly to the room, highlight it with its label, fly back. 8 s a round. */
export async function createStepDemo(
  canvas: HTMLCanvasElement,
  options: { roomId: string; onPin: (pin: { x: number; y: number } | null) => void },
) {
  const root = await loadCampus();
  const room = root.getObjectByName(options.roomId);
  if (!room) throw new Error(`No ${options.roomId} in the model`);
  const renderer = makeRenderer(canvas);
  const scene = new Scene();
  scene.add(root);
  addLights(scene, root);
  const aspect = () => canvas.clientWidth / Math.max(1, canvas.clientHeight);
  const camera = new PerspectiveCamera(30, aspect(), 0.1, 100000);
  let overview = fitView(root, aspect(), { elev: 34, az: 0, fov: 30, margin: 0.9 });
  const resize = () => {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = aspect();
    camera.updateProjectionMatrix();
    overview = fitView(root, aspect(), { elev: 34, az: 0, fov: 30, margin: 0.9 });
  };
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  // Find a spot with a clear view of the room: try each side and a few heights and keep the
  // first one where nothing solid stands between it and the room (railings and glass don't count,
  // nor do the room's own walls and door).
  const roomBox = new Box3().setFromObject(room);
  const roomCenter = roomBox.getCenter(new Vector3());
  const roomSize = roomBox.getSize(new Vector3());
  const reach = roomSize.length() * 3.2;
  const edge = Math.max(roomSize.x, roomSize.z) * 0.5 + 0.6;
  let building: Object3D = room;
  while (building.parent && !/^Building_\d+$/.test(building.name)) building = building.parent;
  const buildingCenter = new Box3().setFromObject(building).getCenter(new Vector3());
  const outward = new Vector3(roomCenter.x - buildingCenter.x, 0, roomCenter.z - buildingCenter.z);
  const sides = [new Vector3(1, 0, 0), new Vector3(-1, 0, 0), new Vector3(0, 0, 1), new Vector3(0, 0, -1)].sort(
    (a, b) => b.dot(outward) - a.dot(outward),
  );
  const inRoom = (object: Object3D | null) => {
    for (let node = object; node; node = node.parent) if (node === room) return true;
    return false;
  };
  const probe = new Raycaster();
  probe.far = reach;
  let direction: Vector3 | null = null;
  search: for (const rise of [0.35, 0.6, 0.9]) {
    for (const side of sides) {
      const d = side.clone().setY(rise).normalize();
      probe.set(roomCenter, d);
      const blocked = probe
        .intersectObject(root, true)
        .some((h) => h.distance > edge && !inRoom(h.object) && !isSeeThrough(h.object));
      if (!blocked) {
        direction = d;
        break search;
      }
    }
  }
  direction ??= new Vector3(0, 1, 0.3).normalize(); // look down on it
  const close = { position: roomCenter.clone().addScaledVector(direction, reach), target: roomCenter };
  const pinAt = new Vector3(roomCenter.x, roomBox.max.y, roomCenter.z);

  let marks: Mesh[] = [];
  let pinShown = false;
  // Nothing in this scene moves but the camera: draw shadows once, and skip frames while it holds still.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  let drawn: string | null = null;
  const start = performance.now();
  const position = new Vector3();
  const target = new Vector3();
  const frame = (now: number) => {
    const t = ((now - start) / 1000) % 8;
    // 0–1.2 s whole campus · 1.2–3.2 fly in · 3.2–5.8 hold, highlighted · 5.8–8 fly back
    const k = t < 1.2 ? 0 : t < 3.2 ? easeInOut((t - 1.2) / 2) : t < 5.8 ? 1 : 1 - easeInOut((t - 5.8) / 2.2);
    position.lerpVectors(overview.position, close.position, k);
    target.lerpVectors(overview.target, close.target, k);
    camera.position.copy(position);
    camera.lookAt(target);
    const lit = t > 3 && t < 5.9;
    const state = `${k}|${lit}|${canvas.clientWidth}x${canvas.clientHeight}`;
    if (state === drawn) return;
    drawn = state;
    if (lit && !marks.length) marks = tint(room, 0.5);
    if (!lit && marks.length) {
      untint(marks);
      marks = [];
    }
    camera.updateMatrixWorld();
    if (lit) {
      const p = pinAt.clone().project(camera);
      options.onPin({ x: ((p.x + 1) / 2) * canvas.clientWidth, y: ((1 - p.y) / 2) * canvas.clientHeight });
      pinShown = true;
    } else if (pinShown) {
      options.onPin(null);
      pinShown = false;
    }
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(frame);

  return {
    /** Pause while the card is scrolled away. */
    setRunning(running: boolean) {
      drawn = null;
      renderer.setAnimationLoop(running ? frame : null);
    },
    dispose() {
      resizeObserver.disconnect();
      untint(marks);
      disposeRenderer(renderer);
    },
  };
}
