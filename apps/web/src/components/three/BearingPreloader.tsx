"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  createIndustrialMaterials,
  createNutAndBolt,
  createWrench,
} from "./models";

export function BearingPreloader() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const start = performance.now();
    const duration = 6000; // 6 seconds loading screen
    let rafId = 0;

    const tickProgress = (now: number) => {
      const p = Math.min(100, Math.round(((now - start) / duration) * 100));
      setProgress(p);
      if (p < 100) {
        rafId = requestAnimationFrame(tickProgress);
      } else {
        setFading(true);
        setTimeout(() => setDone(true), 500);
      }
    };
    rafId = requestAnimationFrame(tickProgress);

    const container = mountRef.current;
    if (!container) return () => cancelAnimationFrame(rafId);

    const width = window.innerWidth;
    const height = window.innerHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const scene = new THREE.Scene();
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 1.1, 11.5);
    camera.lookAt(0, -0.3, 0);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
    keyLight.position.set(4, 6, 7);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x94a3b8, 1.8);
    rimLight.position.set(-5, 2, -4);
    scene.add(rimLight);

    const mats = createIndustrialMaterials();
    const assembly = new THREE.Group();
    const bolt = createNutAndBolt(mats);
    bolt.root.rotation.set(0, 0, 0);
    assembly.add(bolt.root);

    const wrench = createWrench(mats);
    assembly.add(wrench.root);

    assembly.position.set(0, 0.4, 0);
    assembly.rotation.x = 0.14;
    scene.add(assembly);

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", onResize);

    let animId = 0;
    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const t = Math.min(1, (now - start) / duration);

      const nutY = -1.05 + t * 1.95;
      bolt.nutGroup.position.y = nutY;
      bolt.nutGroup.rotation.y = t * Math.PI * 10;

      wrench.root.position.y = nutY;
      wrench.root.rotation.y = t * Math.PI * 10;

      assembly.rotation.y = Math.sin(t * Math.PI * 2) * 0.15;

      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      pmrem.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (done) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-end bg-black pb-16 text-white transition-opacity duration-500 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div ref={mountRef} className="pointer-events-none fixed inset-0" />
      <div className="relative z-10 flex flex-col items-center">
        <div className="flex items-center gap-2.5 font-mono text-xs font-semibold tracking-[0.28em] text-zinc-300">
          <img
            src="/logo.png"
            alt="SpareFind"
            className="h-6 w-6 rounded bg-white/95 object-contain p-0.5"
          />
          <span>SPAREFIND · HYPERLOCAL SPARES NETWORK</span>
        </div>
        <div className="mt-3 h-1 w-64 overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full bg-white transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 font-mono text-xs text-zinc-500">
          LOCKING TORQUE · {progress}%
        </div>
      </div>
    </div>
  );
}
