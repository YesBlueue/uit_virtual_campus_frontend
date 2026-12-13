import { Matrix4, Mesh, type BufferGeometry, type Material, type Object3D } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * The campus model has ~3,450 separate meshes (every railing post, step and
 * window strip), but only ~40k triangles. Drawing that many separate objects
 * is what costs time on phones, not the triangles. This merges every mesh
 * that nothing ever needs to tell apart into one mesh per material, which
 * looks identical but takes a few dozen draws instead of thousands.
 *
 * Left as they are:
 * - rooms and doors (`room_*`, `door_*` and everything under them): hover,
 *   click, highlight and focus all work per room;
 * - building roofs (`Building_N_roof`): hovering one shows "Building N";
 * - see-through materials (railings, glass): transparent objects are sorted
 *   back-to-front per object, so merging them could change how they overlap.
 *
 * The original meshes are kept (detached) for room focus, which fades the
 * whole campus to a see-through ghost: see-through objects are sorted one by
 * one, so the ghost only looks exactly as before when built from the original
 * pieces. Focus lasts seconds, so drawing them separately then is fine; see
 * showOriginalStatic().
 *
 * Runs once per loaded scene (useGLTF caches the scene between visits).
 */
const KEEP_SUBTREE = /^(room_|door_)/;
const KEEP_MESH = /^Building_\d+_roof$/;

type StaticSwap = { merged: Mesh[]; originals: { mesh: Mesh; parent: Object3D }[]; showingOriginals: boolean };

export function mergeStaticMeshes(scene: Object3D) {
  if (scene.userData.staticMerged) return;
  scene.userData.staticMerged = true;
  scene.updateMatrixWorld(true);
  const toScene = new Matrix4().copy(scene.matrixWorld).invert();

  const groups = new Map<string, { material: Material; castShadow: boolean; meshes: Mesh[] }>();
  const visit = (node: Object3D) => {
    if (KEEP_SUBTREE.test(node.name)) return;
    if (
      node instanceof Mesh &&
      !Array.isArray(node.material) &&
      !node.material.transparent &&
      !KEEP_MESH.test(node.name) &&
      !node.userData.tintOverlay
    ) {
      const key = `${node.material.uuid}|${node.castShadow}`;
      let group = groups.get(key);
      if (!group) groups.set(key, (group = { material: node.material, castShadow: node.castShadow, meshes: [] }));
      group.meshes.push(node);
    }
    node.children.forEach(visit);
  };
  visit(scene);

  const swap: StaticSwap = { merged: [], originals: [], showingOriginals: false };
  let index = 0;
  for (const { material, castShadow, meshes } of groups.values()) {
    if (meshes.length < 2) continue;
    const geometries: BufferGeometry[] = meshes.map((mesh) =>
      mesh.geometry.clone().applyMatrix4(new Matrix4().multiplyMatrices(toScene, mesh.matrixWorld)),
    );
    const merged = mergeGeometries(geometries, false);
    geometries.forEach((g) => g.dispose());
    if (!merged) continue; // attribute mismatch: leave these meshes as they were
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    const mesh = new Mesh(merged, material);
    mesh.name = `merged_static_${index++}`;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    for (const original of meshes) {
      swap.originals.push({ mesh: original, parent: original.parent! });
      original.removeFromParent();
    }
    scene.add(mesh);
    swap.merged.push(mesh);
  }
  scene.userData.staticSwap = swap;
}

/** Swap the merged meshes for the original pieces (true) or back (false). */
export function showOriginalStatic(scene: Object3D, show: boolean) {
  const swap = scene.userData.staticSwap as StaticSwap | undefined;
  if (!swap || swap.showingOriginals === show) return;
  swap.showingOriginals = show;
  for (const mesh of swap.merged) {
    if (show) mesh.removeFromParent();
    else scene.add(mesh);
  }
  for (const { mesh, parent } of swap.originals) {
    if (show) parent.add(mesh);
    else mesh.removeFromParent();
  }
}
