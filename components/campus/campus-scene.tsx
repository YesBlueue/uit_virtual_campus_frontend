"use client";

import { Suspense, forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { MutableRefObject } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, OrbitControls, SoftShadows, useBounds, useGLTF } from "@react-three/drei";
import { ACESFilmicToneMapping, Mesh, type DirectionalLight } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

export type CampusSceneHandle = {
  zoomIn: () => void;
  zoomOut: () => void;
  recenter: () => void;
};

function CampusModel() {
  const { scene } = useGLTF("/campus.glb");

  useEffect(() => {
    scene.traverse((child) => {
      if (child instanceof Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [scene]);

  return <primitive object={scene} />;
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

export const CampusScene = forwardRef<CampusSceneHandle>(function CampusScene(_props, ref) {
  const keyLightRef = useRef<DirectionalLight>(null);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const recenterRef = useRef<(() => void) | null>(null);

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
  }, []);

  function dolly(factor: number) {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.object.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
    controls.update();
  }

  useImperativeHandle(ref, () => ({
    zoomIn: () => dolly(0.8),
    zoomOut: () => dolly(1.25),
    recenter: () => recenterRef.current?.(),
  }));

  return (
    <Canvas
      camera={{ fov: 50, near: 0.1, far: 5000, position: [0, 150, 250] }}
      dpr={[1, 1.5]}
      shadows
      gl={{ toneMapping: ACESFilmicToneMapping }}
    >
      <SoftShadows size={25} samples={16} />
      <ambientLight intensity={0.6} />
      <hemisphereLight args={["#dfe9ff", "#463626", 0.65]} />
      <directionalLight ref={keyLightRef} position={[50, 80, 50]} intensity={2.1} castShadow />
      <directionalLight position={[-60, 40, -40]} intensity={0.4} />
      <Suspense fallback={null}>
        {/* Frames the camera from the model's real bounding box at runtime,
            so it doesn't matter whether the Blockbench export is Y-up or
            unusually scaled — no per-model camera numbers to hand-tune. */}
        <Bounds fit clip observe margin={0.85}>
          <CampusModel />
          <RecenterHandle recenterRef={recenterRef} />
        </Bounds>
      </Suspense>
      <OrbitControls ref={controlsRef} makeDefault minDistance={0.5} maxDistance={2000} />
    </Canvas>
  );
});

useGLTF.preload("/campus.glb");
