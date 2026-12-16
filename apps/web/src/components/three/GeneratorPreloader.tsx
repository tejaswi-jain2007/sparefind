"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Volume2, VolumeX } from "lucide-react";
import { createGenerator, createIndustrialMaterials } from "./models";

export function GeneratorPreloader() {
  const mountRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stoppedRef = useRef(false);
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);
  const [done, setDone] = useState(false);
  const [soundReady, setSoundReady] = useState(false);

  useEffect(() => {
    const audio = new Audio("/generator.mp3");
    audio.loop = true;
    audio.volume = 0.7;
    audioRef.current = audio;

    const stopAudio = () => {
      stoppedRef.current = true;
      audio.loop = false;
      audio.pause();
      audio.currentTime = 0;
      window.removeEventListener("pointerdown", tryPlay);
    };

    const tryPlay = async () => {
      if (stoppedRef.current) return;
      try {
        await audio.play();
        if (stoppedRef.current) {
          stopAudio();
          return;
        }
        setSoundReady(true);
      } catch {
        // Browser blocked autoplay until user gesture
      }
    };

    void tryPlay();
    window.addEventListener("pointerdown", tryPlay, { once: true });

    const start = performance.now();
    const duration = 6000; // 6 seconds generator startup
    let rafId = 0;

    const tickProgress = (now: number) => {
      const p = Math.min(100, Math.round(((now - start) / duration) * 100));
      setProgress(p);
      if (p < 100) {
        rafId = requestAnimationFrame(tickProgress);
      } else {
        stopAudio();
        setFading(true);
        setTimeout(() => setDone(true), 450);
      }
    };
    rafId = requestAnimationFrame(tickProgress);

    const container = mountRef.current;
    if (!container) {
      return () => {
        cancelAnimationFrame(rafId);
        stopAudio();
      };
    }

    const width = window.innerWidth;
    const height = window.innerHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const scene = new THREE.Scene();
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(1.8, 1.3, 8.8);
    camera.lookAt(0, 0.25, 0);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
    keyLight.position.set(4, 6, 6);
    scene.add(keyLight);

    const emeraldRim = new THREE.PointLight(0x10b981, 12, 20);
    emeraldRim.position.set(-4, 2, 3);
    scene.add(emeraldRim);

    const mats = createIndustrialMaterials();
    const gen = createGenerator(mats);
    gen.root.scale.setScalar(0.68);
    scene.add(gen.root);

    // Soft radial smoke texture for realistic diesel exhaust puffs
    const smokeCanvas = document.createElement("canvas");
    smokeCanvas.width = 128;
    smokeCanvas.height = 128;
    const sctx = smokeCanvas.getContext("2d");
    if (sctx) {
      const grad = sctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      grad.addColorStop(0, "rgba(215, 220, 228, 0.72)");
      grad.addColorStop(0.5, "rgba(161, 161, 170, 0.3)");
      grad.addColorStop(1, "rgba(161, 161, 170, 0)");
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 128, 128);
    }
    const smokeTex = new THREE.CanvasTexture(smokeCanvas);

    interface SmokePuff {
      sprite: THREE.Sprite;
      mat: THREE.SpriteMaterial;
      life: number;
      driftX: number;
      driftZ: number;
    }
    const puffs: SmokePuff[] = [];
    for (let i = 0; i < 30; i++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      gen.root.add(sprite);
      puffs.push({
        sprite,
        mat,
        life: i / 30,
        driftX: (Math.random() - 0.35) * 0.75,
        driftZ: (Math.random() - 0.5) * 0.45,
      });
    }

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

      // Engine vibration + gentle rotation
      gen.root.position.y = Math.sin(now * 0.09) * 0.02;
      gen.root.position.x = Math.cos(now * 0.07) * 0.012;
      gen.root.rotation.y = -0.35 + Math.sin(t * Math.PI) * 0.4;
      gen.flywheel.rotation.x += 0.28;

      // Animate rising soft exhaust smoke sprites
      for (const p of puffs) {
        p.life += 0.011;
        if (p.life > 1) p.life = 0;
        const l = p.life;
        p.sprite.position.set(
          gen.exhaustTip.x + p.driftX * l - l * 0.35,
          gen.exhaustTip.y + l * 2.8,
          gen.exhaustTip.z + p.driftZ * l
        );
        const scale = 0.45 + l * 1.9;
        p.sprite.scale.set(scale, scale, 1);
        p.mat.opacity = Math.max(0, (1 - l) * 0.6);
      }

      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(animId);
      stopAudio();
      window.removeEventListener("resize", onResize);
      smokeTex.dispose();
      for (const p of puffs) p.mat.dispose();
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
      onClick={() => {
        if (stoppedRef.current || fading) return;
        const audio = audioRef.current;
        if (audio && audio.paused) {
          void audio.play().then(() => setSoundReady(true)).catch(() => {});
        }
      }}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-end bg-black pb-14 text-white transition-opacity duration-500 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div ref={mountRef} className="pointer-events-none fixed inset-0" />
      <div className="relative z-10 flex flex-col items-center">
        <div className="font-mono text-xs font-semibold tracking-[0.26em] text-emerald-400">
          POWERING UP 5 KM WHATSAPP BRIDGE
        </div>
        <div className="mt-3 h-1 w-64 overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full bg-emerald-400 transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 flex items-center gap-3 font-mono text-xs text-zinc-400">
          <span>GENERATOR ONLINE · {progress}%</span>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-zinc-950 px-2.5 py-0.5 text-[10px] text-emerald-300">
            {soundReady ? (
              <>
                <Volume2 className="h-3 w-3" /> Engine Audio
              </>
            ) : (
              <>
                <VolumeX className="h-3 w-3" /> Tap for Engine Sound
              </>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
