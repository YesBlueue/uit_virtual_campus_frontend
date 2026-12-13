"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Box3,
  Color,
  Mesh,
  MeshLambertMaterial,
  Sphere,
  Vector3,
  type Material,
  type Object3D,
  type PerspectiveCamera,
} from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { showOriginalStatic } from "./merge-static";

/**
 * "Show me this room": the camera glides to the room, everything else on
 * campus fades to a ghost, and the room itself is drawn on top of everything
 * so no wall in front of it can hide it. Ends as soon as the user moves the
 * map themselves (drag, rotate, pinch/scroll zoom).
 *
 * `key` changes on every request, so asking for the same room twice glides again.
 */
export type FocusRequest = { roomId: number; key: number };

const FADED_OPACITY = 0.15;
const GLIDE_MS = 800;
// Share of the view's height the room's bounding sphere takes: enough to see
// its building and the neighbours around it, not just the room.
const ROOM_SCREEN_SHARE = 1 / 8;
const FOCUS_COLOR = new Color("#e0921f");
// drei <Bounds> animates its initial fit for 1s after the model loads; a focus
// asked for before then (e.g. from the header search on another page) waits.
const INITIAL_FIT_MS = 1100;
// An overlay this wide (share of the map) is a band across the map, e.g. the
// room details panel on a phone, as opposed to a box in a corner.
const BAND_SHARE = 0.5;

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

type Pose = { position: Vector3; target: Vector3 };
type Glide = {
  from: Pose;
  center: Vector3; // the room
  distance: number;
  direction: Vector3; // from target towards the camera
  startedAt: number | null; // null until the initial fit has finished
};

/**
 * Where on the map (px from its centre) the room should land so it isn't
 * under the overlays marked `data-map-obstruction`: the search/filter bar
 * across the top, and on phones the room details panel across the bottom.
 */
function visibleAreaOffset(canvas: HTMLCanvasElement): { x: number; y: number } {
  const root = canvas.closest("[data-map-root]");
  if (!root) return { x: 0, y: 0 };
  const box = root.getBoundingClientRect();
  let top = 0;
  let bottom = box.height;
  root.querySelectorAll("[data-map-obstruction]").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < box.width * BAND_SHARE || r.height === 0) return;
    const middle = r.top + r.height / 2 - box.top;
    if (middle < box.height / 2) top = Math.max(top, r.bottom - box.top);
    else bottom = Math.min(bottom, r.top - box.top);
  });
  // Too little left to aim at: just use the middle.
  if (bottom - top < 80) return { x: 0, y: 0 };
  return { x: 0, y: (top + bottom) / 2 - box.height / 2 };
}

export function useRoomFocus({
  scene,
  focusGroup,
  requestKey,
  hiddenWhileFocused,
  onUserEnd,
}: {
  scene: Object3D;
  /** The room's node in the model, or null for no focus. */
  focusGroup: Object3D | null;
  requestKey: number | null;
  /** Overlays to hide during focus (the green filter tints). */
  hiddenWhileFocused: MutableRefObject<Mesh[]>;
  /** The user moved the map: focus already undone here; the caller should clear its request. */
  onUserEnd: () => void;
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const canvas = useThree((s) => s.gl.domElement);
  // The map draws on demand: ask for a frame (and new shadows, since castShadow
  // changes) whenever focus changes the scene.
  const getThree = useThree((s) => s.get);
  function redraw() {
    const { gl, invalidate } = getThree();
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }
  const focusedRef = useRef(false);
  const mountedAt = useRef(0);
  const glide = useRef<Glide | null>(null);
  // Faded copy of each original material, made once and reused.
  const fadedCopies = useRef(new Map<Material, Material>());
  const faded = useRef(new Map<Mesh, { material: Material | Material[]; castShadow: boolean }>());
  const overlays = useRef<Mesh[]>([]);
  const onUserEndRef = useRef(onUserEnd);
  useEffect(() => {
    onUserEndRef.current = onUserEnd;
  });

  function fadedCopy(material: Material): Material {
    let copy = fadedCopies.current.get(material);
    if (!copy) {
      copy = material.clone();
      copy.transparent = true;
      copy.depthWrite = false;
      copy.userData.baseOpacity = material.opacity;
      fadedCopies.current.set(material, copy);
    }
    return copy;
  }

  function setFade(amount: number) {
    // amount: 0 = solid, 1 = fully faded to FADED_OPACITY.
    fadedCopies.current.forEach((copy) => {
      copy.opacity = (copy.userData.baseOpacity as number) * (1 - (1 - FADED_OPACITY) * amount);
    });
  }

  function restore() {
    glide.current = null;
    faded.current.forEach(({ material, castShadow }, mesh) => {
      mesh.material = material;
      mesh.castShadow = castShadow;
    });
    faded.current.clear();
    showOriginalStatic(scene, false);
    overlays.current.forEach((overlay) => {
      overlay.parent?.remove(overlay);
      (overlay.material as Material).dispose();
    });
    overlays.current = [];
    hiddenWhileFocused.current.forEach((m) => (m.visible = true));
    focusedRef.current = false;
    redraw();
  }

  function apply(group: Object3D) {
    restore();
    const roomMeshes = new Set<Mesh>();
    group.traverse((o) => {
      if (o instanceof Mesh && !o.userData.tintOverlay) roomMeshes.add(o);
    });
    // The ghost is built from the original pieces (see merge-static.ts).
    showOriginalStatic(scene, true);
    // Everything else, overlays excluded (they have their own handling).
    scene.traverse((o) => {
      if (!(o instanceof Mesh) || roomMeshes.has(o) || o.userData.tintOverlay) return;
      faded.current.set(o, { material: o.material, castShadow: o.castShadow });
      o.material = Array.isArray(o.material) ? o.material.map(fadedCopy) : fadedCopy(o.material);
      // A see-through building shouldn't cast a solid shadow.
      o.castShadow = false;
    });
    setFade(0);
    // The room, drawn last and over everything, so faded walls in front can't hide it.
    roomMeshes.forEach((mesh) => {
      const overlay = new Mesh(
        mesh.geometry,
        new MeshLambertMaterial({
          color: FOCUS_COLOR,
          emissive: FOCUS_COLOR.clone().multiplyScalar(0.35),
          transparent: true,
          depthTest: false,
          depthWrite: false,
        }),
      );
      overlay.renderOrder = 999;
      overlay.userData.tintOverlay = true;
      overlay.raycast = () => {};
      mesh.add(overlay);
      overlays.current.push(overlay);
    });
    hiddenWhileFocused.current.forEach((m) => (m.visible = false));
    focusedRef.current = true;
    redraw();

    if (!controls) return;
    const box = new Box3().setFromObject(group);
    const center = box.getCenter(new Vector3());
    const radius = box.getBoundingSphere(new Sphere()).radius;
    const halfFov = (camera.fov * Math.PI) / 360;
    const distance = Math.min(
      Math.max(radius / (ROOM_SCREEN_SHARE * Math.tan(halfFov)), controls.minDistance),
      controls.maxDistance,
    );
    glide.current = {
      from: { position: camera.position.clone(), target: controls.target.clone() },
      center,
      distance,
      // Keep looking from the same direction; only move closer.
      direction: camera.position.clone().sub(controls.target).normalize(),
      startedAt: null,
    };
  }

  // Where the glide ends, re-read every frame so it follows the details panel
  // as it grows (it opens as a loading skeleton, then fills in).
  function endPose(g: Glide): Pose {
    const height = canvas.clientHeight || 1;
    const worldPerPx = (2 * g.distance * Math.tan((camera.fov * Math.PI) / 360)) / height;
    const offset = visibleAreaOffset(canvas);
    const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    // To show the room below/right of centre, aim above/left of it.
    const target = g.center
      .clone()
      .addScaledVector(up, offset.y * worldPerPx)
      .addScaledVector(right, -offset.x * worldPerPx);
    return { position: target.clone().addScaledVector(g.direction, g.distance), target };
  }

  useEffect(() => {
    if (focusGroup) apply(focusGroup);
    else restore();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run per request, not per render
  }, [focusGroup, requestKey]);

  useEffect(() => {
    mountedAt.current = performance.now();
  }, []);

  useEffect(() => () => {
    restore();
    fadedCopies.current.forEach((m) => m.dispose());
    fadedCopies.current.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The user taking over the map ends the focus. Only a real move counts:
  // OrbitControls fires "start" on any press, but "change" only when the view
  // moved, and our own glide's updates happen outside start/end.
  useEffect(() => {
    if (!controls) return;
    let interacting = false;
    const onStart = () => (interacting = true);
    const onEnd = () => (interacting = false);
    const onChange = () => {
      if (!interacting || !focusedRef.current) return;
      restore();
      onUserEndRef.current();
    };
    controls.addEventListener("start", onStart);
    controls.addEventListener("end", onEnd);
    controls.addEventListener("change", onChange);
    return () => {
      controls.removeEventListener("start", onStart);
      controls.removeEventListener("end", onEnd);
      controls.removeEventListener("change", onChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls]);

  useFrame(() => {
    const g = glide.current;
    if (!g || !controls) return;
    // Keep frames coming until the glide is done (including the wait below).
    getThree().invalidate();
    const now = performance.now();
    if (g.startedAt === null) {
      if (now - mountedAt.current < INITIAL_FIT_MS) return;
      g.startedAt = now;
      g.from = { position: camera.position.clone(), target: controls.target.clone() };
    }
    const t = Math.min(1, (now - g.startedAt) / GLIDE_MS);
    const k = easeInOutCubic(t);
    const to = endPose(g);
    camera.position.lerpVectors(g.from.position, to.position, k);
    controls.target.lerpVectors(g.from.target, to.target, k);
    controls.update();
    setFade(k);
    if (t >= 1) glide.current = null;
  });

  // Focus lasts exactly as long as the caller's request: a user move ends it
  // here and asks the caller (onUserEnd) to clear the request.
  return { focused: focusGroup !== null, focusedRef };
}
