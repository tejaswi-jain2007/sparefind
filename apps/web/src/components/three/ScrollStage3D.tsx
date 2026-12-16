"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  createBallBearing,
  createIndustrialMaterials,
  createNutAndBolt,
  createSpurGear,
} from "./models";

export function ScrollStage3D() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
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
    camera.position.set(0, 0, 8.2);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);

    const amberLight = new THREE.PointLight(0x22d3ee, 16, 28);
    amberLight.position.set(-4, 2, 4);
    scene.add(amberLight);

    const mats = createIndustrialMaterials();
    const bearing = createBallBearing(mats);
    const bolt = createNutAndBolt(mats);
    const gear = createSpurGear(mats);

    bearing.root.position.set(2.3, 0, 0);
    bolt.root.position.set(-2.2, 0, 0);
    gear.root.position.set(2.2, 0, 0);

    scene.add(bearing.root);
    scene.add(bolt.root);
    scene.add(gear.root);

    let targetScroll = 0;
    let currentScroll = 0;
    let mouseX = 0;
    let mouseY = 0;

    const onScroll = () => {
      const max = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      targetScroll = Math.min(1, Math.max(0, window.scrollY / max));
    };

    const onMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("resize", onResize);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      currentScroll += (targetScroll - currentScroll) * 0.08;

      const isMobile = window.innerWidth < 768;
      const offsetX = isMobile ? 0 : 2.35;
      const mobileScale = isMobile ? 0.65 : 1;

      // Stage 1: Ball Bearing (0 -> 0.38)
      const s1Scale = Math.max(0, 1 - Math.max(0, currentScroll - 0.25) * 4.5) * mobileScale;
      bearing.root.scale.setScalar(Math.max(0.001, s1Scale));
      bearing.root.visible = s1Scale > 0.02;
      bearing.root.position.set(
        offsetX,
        (isMobile ? -1.4 : 0) + currentScroll * 2.5,
        isMobile ? -1.5 : 0
      );
      bearing.root.rotation.y += 0.008;
      bearing.root.rotation.x = Math.PI * 0.32 + currentScroll * 1.4 + mouseY * 0.2;
      bearing.root.rotation.z = mouseX * 0.18;
      bearing.cageAndBalls.rotation.y += 0.025;

      // Stage 2: Tightening Nut & Bolt (0.22 -> 0.72)
      const boltEnter = Math.min(1, Math.max(0, (currentScroll - 0.18) * 5));
      const boltExit = Math.max(0, 1 - Math.max(0, currentScroll - 0.58) * 5);
      const s2Scale = Math.min(boltEnter, boltExit) * mobileScale;
      bolt.root.scale.setScalar(Math.max(0.001, s2Scale));
      bolt.root.visible = s2Scale > 0.02;
      bolt.root.position.set(
        isMobile ? 0 : -offsetX,
        (currentScroll - 0.42) * -1.8,
        isMobile ? -1.5 : 0
      );
      bolt.root.rotation.y = currentScroll * 4.5 + mouseX * 0.25;
      // Tighten the hex nut up the threads as user scrolls!
      const tightenProgress = Math.min(1, Math.max(0, (currentScroll - 0.24) / 0.36));
      bolt.nutGroup.position.y = -1.1 + tightenProgress * 2.05;
      bolt.nutGroup.rotation.y = tightenProgress * Math.PI * 10;

      // Stage 3: Precision Spur Gear (0.55 -> 1.0)
      const s3Scale = Math.min(1, Math.max(0, (currentScroll - 0.52) * 4.5)) * mobileScale;
      gear.root.scale.setScalar(Math.max(0.001, s3Scale));
      gear.root.visible = s3Scale > 0.02;
      gear.root.position.set(
        offsetX,
        (1 - currentScroll) * -1.2,
        isMobile ? -1.5 : 0
      );
      gear.root.rotation.z = -currentScroll * Math.PI * 3;
      gear.root.rotation.y = 0.35 + mouseX * 0.25;
      gear.root.rotation.x = mouseY * 0.2;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("resize", onResize);
      pmrem.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="pointer-events-none fixed inset-0 z-0 opacity-35 md:opacity-90"
      aria-hidden="true"
    />
  );
}
