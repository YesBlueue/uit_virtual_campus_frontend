"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, OrbitControls, useGLTF } from "@react-three/drei";

function CampusModel() {
  const { scene } = useGLTF("/campus.glb");
  return <primitive object={scene} />;
}

export function CampusScene() {
  return (
    <Canvas camera={{ fov: 50, near: 0.1, far: 5000 }} dpr={[1, 1.5]}>
      <ambientLight intensity={0.8} />
      <directionalLight position={[50, 80, 50]} intensity={1.2} />
      <Suspense fallback={null}>
        {/* Frames the camera from the model's real bounding box at runtime,
            so it doesn't matter whether the Blockbench export is Y-up or
            unusually scaled — no per-model camera numbers to hand-tune. */}
        <Bounds fit clip observe margin={1.2}>
          <CampusModel />
        </Bounds>
      </Suspense>
      <OrbitControls makeDefault minDistance={5} maxDistance={2000} />
    </Canvas>
  );
}

useGLTF.preload("/campus.glb");
