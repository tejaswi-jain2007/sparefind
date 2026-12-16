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
    renderer.toneMappingExposure = 1.2;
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

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);

    const cyanLight = new THREE.PointLight(0x22d3ee, 18, 30);
    cyanLight.position.set(-4, 2, 4);
    scene.add(cyanLight);

    const emeraldLight = new THREE.PointLight(0x10b981, 14, 28);
    emeraldLight.position.set(4, -3, 3);
    scene.add(emeraldLight);

    // 3D Floating Metallic Spark Particles
    const particleCount = 160;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 8 - 2;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x67e8f9,
      size: 0.045,
      transparent: true,
      opacity: 0.55,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    const mats = createIndustrialMaterials();
    const bearing = createBallBearing(mats);
    // Invisible hit-disk so clicking anywhere on or inside the bearing ring triggers spin + sound
    const hitDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 0.9, 24),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    bearing.root.add(hitDisk);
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
    let spinVelocity = 0;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const bearingAudio = new Audio("/bearing.mp3");
    bearingAudio.preload = "auto";
    bearingAudio.volume = 0.85;

    const triggerBearingSpin = () => {
      spinVelocity = 0.45;
      bearingAudio.currentTime = 0;
      void bearingAudio.play().catch(() => {});
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!bearing.root.visible) return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(bearing.root, true);
      if (hits.length > 0) {
        triggerBearingSpin();
      }
    };

    const onCustomSpin = () => triggerBearingSpin();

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
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("sparefind:spin-bearing", onCustomSpin);
    window.addEventListener("resize", onResize);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      currentScroll += (targetScroll - currentScroll) * 0.08;

      const isMobile = window.innerWidth < 768;
      const offsetX = isMobile ? 0 : 2.35;
      const mobileScale = isMobile ? 0.65 : 1;

      // Subtle camera parallax + zoom breathing
      camera.position.x = mouseX * 0.25;
      camera.position.y = -mouseY * 0.2;
      camera.position.z = 8.2 - Math.sin(currentScroll * Math.PI) * 0.8;
      camera.lookAt(0, 0, 0);

      // Drift particles with scroll
      particles.rotation.y = currentScroll * 0.8 + mouseX * 0.06;
      particles.rotation.x = mouseY * 0.05;

      // Stage 1: Exploded-View Ball Bearing (0 -> 0.40)
      const s1Scale =
        Math.max(0, 1 - Math.max(0, currentScroll - 0.26) * 4.5) * mobileScale;
      bearing.root.scale.setScalar(Math.max(0.001, s1Scale));
      bearing.root.visible = s1Scale > 0.02;
      bearing.root.position.set(
        offsetX,
        (isMobile ? -1.4 : 0) + currentScroll * 2.2,
        isMobile ? -1.5 : 0
      );
      bearing.root.rotation.y += 0.008 + spinVelocity * 0.65;
      bearing.root.rotation.x =
        Math.PI * 0.32 + currentScroll * 1.6 + mouseY * 0.22;
      bearing.root.rotation.z = mouseX * 0.2;
      bearing.cageAndBalls.rotation.y += 0.028 + spinVelocity;
      spinVelocity *= 0.972;
      if (spinVelocity < 0.0005) spinVelocity = 0;

      // Exploded axial separation as user begins scrolling!
      const explode = Math.min(1, Math.max(0, currentScroll / 0.22));
      bearing.innerMesh.position.y = -explode * 0.9;
      bearing.cageAndBalls.position.y = explode * 0.65;

      // Stage 2: Tightening Nut & Bolt (0.20 -> 0.72)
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
      bolt.root.rotation.y = currentScroll * 4.8 + mouseX * 0.25;
      const tightenProgress = Math.min(
        1,
        Math.max(0, (currentScroll - 0.24) / 0.36)
      );
      bolt.nutGroup.position.y = -1.1 + tightenProgress * 2.05;
      bolt.nutGroup.rotation.y = tightenProgress * Math.PI * 10;

      // Stage 3: Precision Spur Gear (0.55 -> 1.0)
      const s3Scale =
        Math.min(1, Math.max(0, (currentScroll - 0.52) * 4.5)) * mobileScale;
      gear.root.scale.setScalar(Math.max(0.001, s3Scale));
      gear.root.visible = s3Scale > 0.02;
      gear.root.position.set(
        offsetX,
        (1 - currentScroll) * -1.2,
        isMobile ? -1.5 : 0
      );
      gear.root.rotation.z = -currentScroll * Math.PI * 3.5;
      gear.root.rotation.y = 0.35 + mouseX * 0.25;
      gear.root.rotation.x = mouseY * 0.2;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("sparefind:spin-bearing", onCustomSpin);
      window.removeEventListener("resize", onResize);
      bearingAudio.pause();
      particleGeo.dispose();
      particleMat.dispose();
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
