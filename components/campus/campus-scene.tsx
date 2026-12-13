"use client";

import { Suspense, forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { MutableRefObject, ReactNode } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { Bounds, Html, OrbitControls, useBounds, useGLTF, useProgress } from "@react-three/drei";
import { AlertTriangle } from "lucide-react";
import {
  ACESFilmicToneMapping,
  Box3,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type Material,
  type MeshStandardMaterial,
  type DirectionalLight,
  type Object3D,
} from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { Button } from "@/components/ui/button";
import { roomDisplayName } from "@/lib/types/campus";
import { MapLoadingChip } from "./map-loading-chip";
import { mergeStaticMeshes } from "./merge-static";
import { useRoomFocus, type FocusRequest } from "./room-focus";
import type { Room } from "@/lib/types/campus";
import { CAMPUS_MODEL_URL } from "@/lib/campus-model";

export type CampusSceneHandle = {
  zoomIn: () => void;
  zoomOut: () => void;
  recenter: () => void;
};

const HOVER_TINT_COLOR = "#e8bf5a";
// Same warm hue as the hover tint but more saturated/darker, so a selected
// room still reads as "part of the same highlight system" while being
// clearly distinguishable from a merely-hovered one.
const SELECT_TINT_COLOR = "#e0921f";
// Deliberately a different hue (green) from hover/select's warm gold/amber —
// this marks a whole set of rooms matching an external filter, not a single
// room the user is interacting with, so it needs to read as a distinct kind
// of highlight even when a filtered room is also being hovered or selected.
const FILTER_TINT_COLOR = "#22c55e";
// drei's <Html> labels default to a z-index in the millions, which put the
// building/room badges on top of the map's own overlay panels (filters, room
// details). Keep them just above the canvas instead.
const LABEL_Z_RANGE: [number, number] = [10, 0];
const CLICK_DRAG_THRESHOLD_PX = 6;

// Must be a stable reference, not an inline literal: react-three-fiber
// re-applies the camera prop (via applyProps, snapping position/fov back)
// whenever it isn't shallow-equal to the previous render's object — an
// inline `{ ..., position: [...] }` is a brand-new object+array every
// render, which would reset the camera on every re-render of CampusScene
// (e.g. whenever the `rooms` prop changes).
const INITIAL_CAMERA = { fov: 50, near: 0.1, far: 5000, position: [0, 150, 250] as [number, number, number] };

/**
 * Walks up from the mesh the raycast actually hit to the node that *is* the
 * room, i.e. the first ancestor whose name matches a Room's `modelObjectId`.
 *
 * Most rooms are subfolders of a per-building `Building_N_Rooms` group, but not
 * all of them — the Multipurpose Hall (`room_mph`) is a scene-root node with its
 * meshes directly under it. Matching on the model ids the backend gave us
 * covers both shapes without special-casing any name, and it's the same lookup
 * the caller needed anyway (hover and click both require the Room record).
 */
function resolveRoom(object: Object3D, roomByObjectId: Map<string, Room>): { group: Object3D; room: Room } | null {
  let node: Object3D | null = object;
  while (node) {
    const room = roomByObjectId.get(node.name);
    if (room) return { group: node, room };
    node = node.parent;
  }
  return null;
}

// Overlay meshes (unlit MeshBasicMaterial, matched 1:1 to the room's real
// meshes, offset only in the depth buffer via polygonOffset — never scaled
// and never cloning/mutating the room's real material) rather than tinting
// the room's own PBR material directly: cloning that material crashed
// shader compilation under drei's SoftShadows in a previous attempt, and a
// scaled duplicate visibly drifted off the room's actual box since
// Blockbench meshes often have an off-center local pivot. See
// feature-3d-room-highlight memory for the full incident notes.
function createTintOverlays(group: Object3D, color: string, opacity: number, polygonOffset: number): Mesh[] {
  // Snapshot the mesh list before mutating: Object3D.traverse() re-reads
  // children.length after the callback runs, so a mesh added mid-traversal
  // (also instanceof Mesh) gets visited too, adding another to itself,
  // forever — infinite recursion. Collect first, mutate after.
  // Skip overlays already added by the other tint layer (a room can be hovered
  // and selected at once): they're Meshes too, so tinting them would stack a
  // new overlay on every hover/select cycle, growing without bound and padding
  // the raycast with duplicate hits at an identical distance.
  const meshes: Mesh[] = [];
  group.traverse((child) => {
    if (child instanceof Mesh && !child.userData.tintOverlay) meshes.push(child);
  });
  return meshes.map((child) => {
    const overlayMesh = new Mesh(
      child.geometry,
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: polygonOffset,
        polygonOffsetUnits: polygonOffset,
      }),
    );
    overlayMesh.userData.tintOverlay = true;
    // Purely decorative — never let it answer a raycast, or it competes with the
    // real room mesh it sits on at an identical hit distance.
    overlayMesh.raycast = () => {};
    child.add(overlayMesh);
    return overlayMesh;
  });
}

/**
 * Blockbench exports every material with alphaMode MASK (cut-out), so a
 * texture painted half-transparent in Blockbench (railings, glass) renders
 * fully solid. Turn such materials into real alpha blending. Detected from
 * the texture's pixels, so it keeps working after any re-export.
 * Returns whether the material was made see-through.
 */
function makeSeeThroughIfTranslucent(material: Material): boolean {
  const map = (material as MeshStandardMaterial).map;
  const image = map?.image as CanvasImageSource & { width?: number; height?: number } | undefined;
  if (!image?.width || !image.height) return false;
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return false;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  let translucent = false;
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] > 0 && pixels[i] < 255) {
      translucent = true;
      break;
    }
  }
  if (!translucent) return false;
  material.transparent = true;
  material.alphaTest = 0;
  material.depthWrite = false;
  material.needsUpdate = true;
  return true;
}

function removeTintOverlays(meshes: Mesh[]) {
  meshes.forEach((overlayMesh) => {
    overlayMesh.parent?.remove(overlayMesh);
    (overlayMesh.material as MeshBasicMaterial).dispose();
  });
}

// Each building's roof is its own leaf mesh, named e.g. "Building_1_roof"
// directly in the GLB — no group to resolve, so a plain name match is enough.
const BUILDING_ROOF_PATTERN = /^Building_(\d+)_roof$/;

function resolveBuildingRoofNumber(object: Object3D): number | null {
  const match = BUILDING_ROOF_PATTERN.exec(object.name);
  return match ? Number(match[1]) : null;
}

/** Shared floating label used for both the room tooltip and the building-roof tooltip. */
function HoverLabel({ point, children }: { point: Vector3; children: ReactNode }) {
  return (
    // drei's `pointerEvents` prop is a no-op without `transform` (it's only
    // applied to the transform-mode inner div), so the tooltip defaulted to
    // pointer-events:auto and sat on top of the cursor — swallowing the
    // pointerup that click-to-select depends on, and bouncing the canvas
    // between pointerover/pointerout (the hover flicker). Set it for real on
    // both the wrapper drei creates and the div it renders.
    <Html position={point} center zIndexRange={LABEL_Z_RANGE} wrapperClass="pointer-events-none" style={{ pointerEvents: "none" }}>
      <div className="-translate-y-8 rounded-control border border-(--border-default) bg-gray-0 px-2 py-1 text-small font-medium whitespace-nowrap text-heading shadow-sm">
        {children}
      </div>
    </Html>
  );
}

// Every building's roof is its own leaf mesh named e.g. "Building_1_roof" —
// scanned rather than assuming a fixed count of 4, so a future re-export that
// adds/removes a building doesn't need this file touched.
const BUILDING_ROOF_NAME_PATTERN = /^Building_(\d+)_roof$/;

function findBuildingRoofPositions(scene: Object3D): { buildingNumber: number; position: Vector3 }[] {
  const positions: { buildingNumber: number; position: Vector3 }[] = [];
  scene.traverse((child) => {
    const match = BUILDING_ROOF_NAME_PATTERN.exec(child.name);
    if (!match) return;
    const box = new Box3().setFromObject(child);
    const center = box.getCenter(new Vector3());
    center.y = box.max.y; // sit right on top of the roof, not its volumetric center
    positions.push({ buildingNumber: Number(match[1]), position: center });
  });
  return positions;
}

/** Persistent (not hover-only) badge floating above a building, e.g. its live occupancy count. */
function BuildingBadge({ position, children }: { position: Vector3; children: ReactNode }) {
  return (
    <Html position={position} center zIndexRange={LABEL_Z_RANGE} wrapperClass="pointer-events-none" style={{ pointerEvents: "none" }}>
      <div className="-translate-y-4 rounded-full border border-(--border-default) bg-gray-0 px-2.5 py-1 text-small font-medium whitespace-nowrap text-heading shadow-sm">
        {children}
      </div>
    </Html>
  );
}

function CampusModel({
  rooms,
  selectedRoomId,
  onSelectRoom,
  highlightedRoomIds,
  buildingOccupancy,
  focusRequest,
  onFocusEnd,
}: {
  rooms: Room[];
  selectedRoomId?: number | null;
  onSelectRoom?: (room: Room) => void;
  /** Glide to this room and ghost everything else (see room-focus.ts). */
  focusRequest?: FocusRequest | null;
  onFocusEnd?: () => void;
  /** Rooms to mark with the (green) filter tint — whatever the caller's active filter matches, or undefined/empty for none. */
  highlightedRoomIds?: Set<number>;
  /** Live "N/M reservable rooms free" counts to badge above each building, keyed by buildingId. */
  buildingOccupancy?: Map<number, { free: number; total: number }>;
}) {
  const { scene } = useGLTF(CAMPUS_MODEL_URL);
  // The canvas only draws when asked (frameloop="demand"), so every change made
  // to the scene outside React (tints, merging) has to ask for a new frame.
  const invalidate = useThree((s) => s.invalidate);
  const getThree = useThree((s) => s.get);
  const hoverGroupRef = useRef<Object3D | null>(null);
  const hoverMeshesRef = useRef<Mesh[]>([]);
  const [hover, setHover] = useState<{ room: Room; point: Vector3 } | null>(null);
  const [hoverBuilding, setHoverBuilding] = useState<{ buildingNumber: number; point: Vector3 } | null>(null);
  // Roof positions never change once the (static) model is loaded, so this
  // only needs to recompute when `scene` itself changes, not on every
  // occupancy update — a plain derivation, same as roomByObjectId below.
  const buildingBadgePositions = useMemo(() => findBuildingRoofPositions(scene), [scene]);
  const selectGroupRef = useRef<Object3D | null>(null);
  const selectMeshesRef = useRef<Mesh[]>([]);
  const filterMeshesRef = useRef<Mesh[]>([]);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const roomByObjectId = useMemo(() => {
    const map = new Map<string, Room>();
    for (const room of rooms) {
      if (room.modelObjectId) map.set(room.modelObjectId, room);
    }
    return map;
  }, [rooms]);

  const focusGroup = useMemo(() => {
    if (!focusRequest) return null;
    const room = rooms.find((r) => r.roomId === focusRequest.roomId);
    return room?.modelObjectId ? (scene.getObjectByName(room.modelObjectId) ?? null) : null;
  }, [focusRequest, rooms, scene]);
  const { focused, focusedRef } = useRoomFocus({
    scene,
    focusGroup,
    requestKey: focusRequest?.key ?? null,
    hiddenWhileFocused: filterMeshesRef,
    onUserEnd: () => onFocusEnd?.(),
  });

  useEffect(() => {
    const seeThrough = new Map<Material, boolean>();
    scene.traverse((child) => {
      if (child instanceof Mesh) {
        const materials: Material[] = Array.isArray(child.material) ? child.material : [child.material];
        let glassy = false;
        for (const material of materials) {
          if (!seeThrough.has(material)) seeThrough.set(material, makeSeeThroughIfTranslucent(material));
          glassy ||= seeThrough.get(material)!;
        }
        // A see-through railing casting a solid shadow looks wrong.
        child.castShadow = !glassy;
        child.receiveShadow = true;
      }
    });
    // After the see-through pass: merging needs to know which materials are see-through.
    mergeStaticMeshes(scene);
    // Shadows are drawn once (shadowMap.autoUpdate is off): now that every mesh
    // has its final castShadow, draw them.
    getThree().gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [scene, getThree, invalidate]);

  function clearHoverTint() {
    removeTintOverlays(hoverMeshesRef.current);
    hoverMeshesRef.current = [];
    hoverGroupRef.current = null;
    setHover(null);
    invalidate();
  }

  function applyHoverTint(group: Object3D, room: Room, point: Vector3) {
    if (hoverGroupRef.current === group) {
      setHover({ room, point });
      return;
    }
    clearHoverTint();
    hoverMeshesRef.current = createTintOverlays(group, HOVER_TINT_COLOR, 0.35, -4);
    hoverGroupRef.current = group;
    setHover({ room, point });
    invalidate();
  }

  function clearSelectTint() {
    removeTintOverlays(selectMeshesRef.current);
    selectMeshesRef.current = [];
    selectGroupRef.current = null;
    invalidate();
  }

  function applySelectTint(group: Object3D) {
    if (selectGroupRef.current === group) return;
    clearSelectTint();
    // Larger polygon offset than the hover tint so a room that's both
    // selected and hovered doesn't z-fight between the two overlay layers.
    selectMeshesRef.current = createTintOverlays(group, SELECT_TINT_COLOR, 0.45, -6);
    selectGroupRef.current = group;
    invalidate();
  }

  // Unmount cleanup only.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => clearHoverTint, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => clearSelectTint, []);
  useEffect(() => () => removeTintOverlays(filterMeshesRef.current), []);

  // Keeps the 3D highlight in sync when a room is selected via search
  // instead of a click in the model.
  useEffect(() => {
    const room = rooms.find((r) => r.roomId === selectedRoomId);
    const group = room?.modelObjectId ? scene.getObjectByName(room.modelObjectId) : null;
    if (group) applySelectTint(group);
    else clearSelectTint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRoomId, rooms, scene]);

  // Rebuilds the whole set of filter-tint overlays whenever the active
  // filter (or the room list backing it) changes. Unlike hover/select this
  // can mark many rooms at once, so there's no single "group" to diff against
  // — simplest correct approach is clear-everything-then-reapply rather than
  // trying to compute a minimal add/remove delta between two id sets.
  useEffect(() => {
    removeTintOverlays(filterMeshesRef.current);
    filterMeshesRef.current = [];
    invalidate();
    if (!highlightedRoomIds || highlightedRoomIds.size === 0) return;
    const newOverlayMeshes: Mesh[] = [];
    for (const room of rooms) {
      if (!room.modelObjectId || !highlightedRoomIds.has(room.roomId)) continue;
      const group = scene.getObjectByName(room.modelObjectId);
      if (group) newOverlayMeshes.push(...createTintOverlays(group, FILTER_TINT_COLOR, 0.35, -2));
    }
    // Filter changed while a room is in focus: stay hidden until the focus ends.
    if (focusedRef.current) newOverlayMeshes.forEach((m) => (m.visible = false));
    filterMeshesRef.current = newOverlayMeshes;
  }, [highlightedRoomIds, rooms, scene, focusedRef, invalidate]);

  return (
    <>
      <primitive
        object={scene}
        onPointerMove={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          const found = resolveRoom(event.object, roomByObjectId);
          if (found) {
            applyHoverTint(found.group, found.room, event.point);
            setHoverBuilding(null);
            return;
          }
          clearHoverTint();
          const buildingNumber = resolveBuildingRoofNumber(event.object);
          setHoverBuilding(buildingNumber !== null ? { buildingNumber, point: event.point } : null);
          invalidate();
        }}
        onPointerOut={() => {
          clearHoverTint();
          setHoverBuilding(null);
          invalidate();
        }}
        onPointerDown={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          pointerDownPos.current = { x: event.nativeEvent.clientX, y: event.nativeEvent.clientY };
        }}
        onPointerUp={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          const down = pointerDownPos.current;
          pointerDownPos.current = null;
          if (!down) return;
          // Distinguish a click from an OrbitControls drag/rotate ourselves:
          // three.js's built-in onClick heuristic was unreliable here in a
          // scene that also has OrbitControls fighting for the same pointer
          // (a real mouse/trackpad click almost always moves a pixel or two).
          const dx = event.nativeEvent.clientX - down.x;
          const dy = event.nativeEvent.clientY - down.y;
          if (Math.hypot(dx, dy) > CLICK_DRAG_THRESHOLD_PX) return;
          const found = resolveRoom(event.object, roomByObjectId);
          if (found) onSelectRoom?.(found.room);
        }}
      />
      {hover && <HoverLabel point={hover.point}>{roomDisplayName(hover.room)}</HoverLabel>}
      {hoverBuilding && <HoverLabel point={hoverBuilding.point}>Building {hoverBuilding.buildingNumber}</HoverLabel>}
      {/* Hidden while a room is in focus, so only the room stands out. */}
      {buildingOccupancy &&
        !focused &&
        buildingBadgePositions.map(({ buildingNumber, position }) => {
          const occupancy = buildingOccupancy.get(buildingNumber);
          if (!occupancy) return null;
          return (
            <BuildingBadge key={buildingNumber} position={position}>
              {occupancy.free}/{occupancy.total} free
            </BuildingBadge>
          );
        })}
    </>
  );
}

/** Reads the <Bounds> API from inside the canvas so recenter can re-run the same auto-fit as the initial load. */
function RecenterHandle({ recenterRef }: { recenterRef: MutableRefObject<(() => void) | null> }) {
  const bounds = useBounds();

  useEffect(() => {
    recenterRef.current = () => bounds.refresh().fit();
    return () => {
      recenterRef.current = null;
    };
  }, [bounds, recenterRef]);

  return null;
}

export const CampusScene = forwardRef<
  CampusSceneHandle,
  {
    rooms?: Room[];
    selectedRoomId?: number | null;
    onSelectRoom?: (room: Room) => void;
    highlightedRoomIds?: Set<number>;
    buildingOccupancy?: Map<number, { free: number; total: number }>;
    focusRequest?: FocusRequest | null;
    /** Focus ended by the user (moving the map, zoom buttons, Recenter); clear the request. */
    onFocusEnd?: () => void;
  }
>(function CampusScene(
  { rooms = [], selectedRoomId, onSelectRoom, highlightedRoomIds, buildingOccupancy, focusRequest, onFocusEnd },
  ref,
) {
  const keyLightRef = useRef<DirectionalLight>(null);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const recenterRef = useRef<(() => void) | null>(null);
  const [renderError, setRenderError] = useState(false);
  // Real download progress of the .glb model (drei tracks three's loaders).
  const modelProgress = useProgress((s) => s.progress);
  const modelLoading = useProgress((s) => s.active || s.progress < 100);

  useEffect(() => {
    const light = keyLightRef.current;
    if (!light) return;

    // ponytail: shadow-camera bounds are a fixed guess sized to this campus
    // model's current scale, not derived from its real bounding box like the
    // <Bounds> camera fit is. Widen these (or compute from a Box3) if a
    // future model is much larger and shadows start clipping.
    const cam = light.shadow.camera;
    cam.left = -300;
    cam.right = 300;
    cam.top = 300;
    cam.bottom = -300;
    cam.far = 1000;
    cam.updateProjectionMatrix();
    light.shadow.bias = -0.0005;
    light.shadow.mapSize.set(2048, 2048);
    // Soft edges from three's built-in PCF filter (see the <Canvas> comment).
    light.shadow.radius = 4;
  }, []);

  function dolly(factor: number) {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.object.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
    controls.update();
  }

  // The buttons count as the user taking over the map, same as dragging.
  useImperativeHandle(ref, () => ({
    zoomIn: () => {
      onFocusEnd?.();
      dolly(0.8);
    },
    zoomOut: () => {
      onFocusEnd?.();
      dolly(1.25);
    },
    recenter: () => {
      onFocusEnd?.();
      recenterRef.current?.();
    },
  }));

  return (
    <div className="relative h-full w-full">
      <Canvas
        camera={INITIAL_CAMERA}
        dpr={[1, 1.5]}
        shadows
        // Draw only when something changes (camera move, hover, highlight, focus)
        // instead of 60 times a second while the map just sits there. drei's
        // OrbitControls and <Bounds> ask for frames themselves; our own scene
        // changes call invalidate().
        frameloop="demand"
        gl={{ toneMapping: ACESFilmicToneMapping }}
        onCreated={({ gl }) => {
          // Nothing on campus moves, so the shadow map is drawn once and only
          // redrawn when castShadow changes (model ready, room focus), via
          // gl.shadowMap.needsUpdate. Saves a full second pass every frame.
          gl.shadowMap.autoUpdate = false;
          // Safety net: if any material shader fails to compile, three.js can't
          // recover on its own, so show a "reload" message instead of a silently
          // broken viewport. Assigning this replaces three's default console
          // reporting with the message below.
          let reported = false;
          gl.debug.onShaderError = () => {
            if (reported) return;
            reported = true;
            console.error(
              "CampusScene: a material shader failed to compile — the 3D view is likely broken. Reload the page to fix it.",
            );
            setRenderError(true);
          };
        }}
      >
        {/* No drei <SoftShadows> here: its PCSS shader expects RGBA-packed shadow
            maps, but three r18x uses depth-texture (sampler2DShadow) shadow maps
            and MeshStandardMaterial no longer includes the packing chunk. Its
            shader failed to compile whenever it was actually used (e.g. opening
            the map right after the site loads), showing the "didn't render"
            error. Three's own PCF filter + light.shadow.radius gives soft edges. */}
        <ambientLight intensity={0.6} />
        <hemisphereLight args={["#dfe9ff", "#463626", 0.65]} />
        <directionalLight ref={keyLightRef} position={[50, 80, 50]} intensity={2.1} castShadow />
        <directionalLight position={[-60, 40, -40]} intensity={0.4} />
        <Suspense fallback={null}>
          {/* Frames the camera from the model's real bounding box at runtime,
              so it doesn't matter whether the Blockbench export is Y-up or
              unusually scaled — no per-model camera numbers to hand-tune.

              Deliberately NOT `observe`: that re-runs the fit every time Bounds'
              effect re-runs, and its dep list includes react-three-fiber's `size`
              object, whose identity changes on re-render even when width/height
              are unchanged. Selecting a room re-renders this tree, so `observe`
              snapped the camera back to the initial framing on every click.
              Fitting once on load is what we actually want; the Recenter button
              re-runs it on demand. */}
          <Bounds fit clip margin={0.85}>
            <CampusModel
              rooms={rooms}
              selectedRoomId={selectedRoomId}
              onSelectRoom={onSelectRoom}
              highlightedRoomIds={highlightedRoomIds}
              buildingOccupancy={buildingOccupancy}
              focusRequest={focusRequest}
              onFocusEnd={onFocusEnd}
            />
            <RecenterHandle recenterRef={recenterRef} />
          </Bounds>
        </Suspense>
        <OrbitControls ref={controlsRef} makeDefault minDistance={0.5} maxDistance={2000} />
      </Canvas>
      {modelLoading && !renderError && <MapLoadingChip percent={modelProgress} />}
      {renderError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-gray-0 px-6 text-center">
          <AlertTriangle size={24} className="text-error" />
          <p className="max-w-xs text-small text-muted">The 3D map didn&apos;t render correctly. Reloading the page will fix it.</p>
          <Button size="sm" onClick={() => window.location.reload()}>
            Reload page
          </Button>
        </div>
      )}
    </div>
  );
});

useGLTF.preload(CAMPUS_MODEL_URL);
