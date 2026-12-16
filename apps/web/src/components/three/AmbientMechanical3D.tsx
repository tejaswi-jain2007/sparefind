"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  createBallBearing,
  createIndustrialMaterials,
  createSpurGear,
} from "./models";

/**
 * Renders a subtle, non-blocking 3D dark-silver mechanical backdrop
 * (Ball Bearing + Spur Gear) on all internal pages (excluding `/` which has ScrollStage3D).
 */
export function AmbientMechanical3D() {
  const pathname = usePathname();
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pathname === "/") return;
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const scene = new THREE.Scene();
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(
      40,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.set(0, 0, 10);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(5, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x22d3ee, 10, 25);
    rimLight.position.set(-5, -2, 4);
    scene.add(rimLight);

    const mats = createIndustrialMaterials();
    const bearing = createBallBearing(mats);
    bearing.root.scale.setScalar(0.85);
    bearing.root.position.set(4.1, 1.8, -1.5);
    scene.add(bearing.root);

    const gear = createSpurGear(mats);
    gear.root.scale.setScalar(0.95);
    gear.root.position.set(-4.3, -1.9, -2.0);
    gear.root.rotation.y = 0.35;
    scene.add(gear.root);

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", onResize);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      bearing.root.rotation.y += 0.004;
      bearing.cageAndBalls.rotation.y += 0.012;
      gear.root.rotation.z -= 0.003;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      pmrem.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [pathname]);

  if (pathname === "/") return null;

  return (
    <div
      ref={mountRef}
      className="pointer-events-none fixed inset-0 z-0 opacity-30"
      aria-hidden="true"
    />
  );
}
