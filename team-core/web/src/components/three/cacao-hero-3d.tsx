'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function CacaoHero3D({
  model = 'pod',
  className = 'h-[320px] w-full',
}: {
  model?: 'pod' | 'terminal';
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 320;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      queueMicrotask(() => setFallbackMode(true));
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.12, model === 'terminal' ? 5.2 : 5.1);
    camera.lookAt(0, 0, 0);

    const keyLight = new THREE.DirectionalLight(0xffdfb0, 2.0);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x3cd099, 1.05);
    rimLight.position.set(-4, -1, -3);
    scene.add(rimLight);

    const ambient = new THREE.AmbientLight(0x3b2214, 0.25);
    scene.add(ambient);

    const rootGroup = new THREE.Group();
    rootGroup.scale.setScalar(0.82);
    scene.add(rootGroup);

    let disposed = false;
    const loader = new GLTFLoader();
    const modelUrl =
      model === 'terminal'
        ? '/assets/models/bio-01-terminal.glb'
        : '/assets/models/aurea-cacao-pod.glb';

    const buildProceduralFallback = () => {
      if (model === 'terminal') {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 1.5, 0.24),
          new THREE.MeshPhysicalMaterial({ color: 0x1b1410, metalness: 0.65, roughness: 0.35 }),
        );
        const prism = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.55, 0.08),
          new THREE.MeshPhysicalMaterial({
            color: 0x3cd099,
            emissive: 0x155d42,
            roughness: 0.12,
            metalness: 0.1,
          }),
        );
        prism.position.set(0, -0.32, 0.12);
        rootGroup.add(body, prism);
      } else {
        const pod = new THREE.Mesh(
          new THREE.SphereGeometry(0.75, 24, 24),
          new THREE.MeshPhysicalMaterial({
            color: 0x5c3018,
            roughness: 0.42,
            metalness: 0.18,
            clearcoat: 0.25,
          }),
        );
        pod.scale.set(0.72, 1.32, 0.72);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.98, 0.025, 16, 48),
          new THREE.MeshStandardMaterial({ color: 0xc99438, metalness: 0.88, roughness: 0.24 }),
        );
        ring.rotation.x = 0.9;
        rootGroup.add(pod, ring);
      }
    };

    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;
        rootGroup.add(gltf.scene);
      },
      undefined,
      () => {
        if (disposed) return;
        buildProceduralFallback();
      },
    );

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.6;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.35;
    };
    container.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const elapsed = clock.getElapsedTime();
      rootGroup.rotation.y = elapsed * 0.42 + pointerX;
      rootGroup.rotation.x = THREE.MathUtils.lerp(rootGroup.rotation.x, pointerY * 0.6, 0.05);
      rootGroup.position.y = Math.sin(elapsed * 1.1) * 0.04;
      renderer.render(scene, camera);
    });

    return () => {
      disposed = true;
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      container.removeEventListener('pointermove', onPointerMove);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [model]);

  if (fallbackMode) {
    return (
      <div className={`flex items-center justify-center rounded-sm border border-[var(--border-hairline)] bg-[var(--surface-inset)] ${className}`}>
        <img
          src={model === 'terminal' ? '/assets/icons/bio-01.svg' : '/assets/brand/aurea-kakao-mark.svg'}
          alt={model === 'terminal' ? 'Terminal biométrico bio-01' : 'Isotipo Aurea Kakao'}
          className="h-24 w-24 opacity-85"
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden select-none ${className}`}
      aria-label={model === 'terminal' ? 'Modelo 3D del terminal biométrico bio-01' : 'Modelo 3D de mazorca de cacao Aurea'}
    />
  );
}
