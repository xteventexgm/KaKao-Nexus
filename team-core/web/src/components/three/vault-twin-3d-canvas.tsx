'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface TwinVaultNode3D {
  id: string;
  siteId: string;
  name: string;
  type: string;
  status: 'OPTIMAL' | 'WARNING' | 'CRITICAL';
  temperatureC?: number;
  humidityPct?: number;
  hopperLevelPct?: number;
  doorOpen?: boolean;
  dispatchBlocked: boolean;
  hasBio01: boolean;
}

const VAULT_LAYOUT: Record<string, { x: number; z: number; w: number; d: number; h: number }> = {
  'BOD-MCH-A': { x: -4.2, z: -0.6, w: 2.3, d: 2.1, h: 1.8 },
  'BOD-MCH-B': { x: -4.2, z: 2.1, w: 2.3, d: 1.8, h: 1.5 },
  'BOD-GYE-PT': { x: 0, z: -0.6, w: 2.5, d: 2.2, h: 1.9 },
  'BOD-GYE-TL': { x: 0, z: 2.2, w: 1.8, d: 1.8, h: 2.2 },
  'BOD-UIO-BQ': { x: 4.2, z: 0.7, w: 2.4, d: 2.4, h: 1.75 },
};

function statusColor(status: TwinVaultNode3D['status']): number {
  if (status === 'CRITICAL') return 0xe35a5a;
  if (status === 'WARNING') return 0xe89e36;
  return 0x3cd099;
}

export function VaultTwin3DCanvas({
  vaults,
  selectedId,
  onSelectVault,
}: {
  vaults: TwinVaultNode3D[];
  selectedId?: string | null;
  onSelectVault: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const vaultsRef = useRef<TwinVaultNode3D[]>(vaults);
  const selectedRef = useRef<string | null>(selectedId ?? null);
  const onSelectRef = useRef(onSelectVault);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    vaultsRef.current = vaults;
    selectedRef.current = selectedId ?? null;
    onSelectRef.current = onSelectVault;
  }, [vaults, selectedId, onSelectVault]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 460;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x120d0a);
    scene.fog = new THREE.Fog(0x120d0a, 14, 30);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    camera.position.set(0, 7.2, 10.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minDistance = 5;
    controls.maxDistance = 20;
    controls.target.set(0, 0.6, 0.6);

    // Architectural lighting
    const sun = new THREE.DirectionalLight(0xffe7c2, 2.2);
    sun.position.set(6, 12, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0x3cd099, 0.55);
    fill.position.set(-8, 4, -5);
    scene.add(fill);

    scene.add(new THREE.AmbientLight(0xffffff, 0.25));

    // Floor slab + grid
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 12),
      new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.9, metalness: 0.05 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(16, 16, 0x46352b, 0x2a1f19);
    grid.position.y = 0.01;
    scene.add(grid);

    // Corridor conduits linking Machala -> Guayaquil -> Quito
    const corridorMat = new THREE.MeshStandardMaterial({
      color: 0xc99438,
      metalness: 0.85,
      roughness: 0.3,
    });
    const conduit1 = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.04, 0.08), corridorMat);
    conduit1.position.set(0, 0.03, -0.6);
    scene.add(conduit1);

    // Build dynamic vault objects map
    const clickableMeshes: THREE.Mesh[] = [];
    const vaultGroups = new Map<
      string,
      {
        glassMat: THREE.MeshPhysicalMaterial;
        ledMat: THREE.MeshStandardMaterial;
        frameMat: THREE.MeshStandardMaterial;
        doorMesh: THREE.Mesh;
        hopperFill?: THREE.Mesh;
        bioLedMat?: THREE.MeshStandardMaterial;
      }
    >();

    for (const [id, layout] of Object.entries(VAULT_LAYOUT)) {
      const group = new THREE.Group();
      group.position.set(layout.x, 0, layout.z);

      const base = new THREE.Mesh(
        new THREE.BoxGeometry(layout.w + 0.2, 0.14, layout.d + 0.2),
        new THREE.MeshStandardMaterial({ color: 0x241b15, roughness: 0.75, metalness: 0.2 }),
      );
      base.position.y = 0.07;
      base.receiveShadow = true;
      group.add(base);

      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x46352b,
        metalness: 0.75,
        roughness: 0.35,
      });

      const isTolva = id === 'BOD-GYE-TL';
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x3cd099,
        emissive: 0x1e7f5c,
        emissiveIntensity: 0.22,
        transparent: true,
        opacity: 0.48,
        roughness: 0.16,
        metalness: 0.08,
        clearcoat: 0.6,
      });

      let mainMesh: THREE.Mesh;
      let hopperFill: THREE.Mesh | undefined;

      if (isTolva) {
        mainMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.52, layout.h, 20), glassMat);
        mainMesh.position.y = layout.h / 2 + 0.14;
        mainMesh.castShadow = true;
        mainMesh.userData.vaultId = id;
        clickableMeshes.push(mainMesh);
        group.add(mainMesh);

        hopperFill = new THREE.Mesh(
          new THREE.CylinderGeometry(0.76, 0.48, layout.h * 0.85, 20),
          new THREE.MeshStandardMaterial({ color: 0x7c4620, roughness: 0.85 }),
        );
        hopperFill.position.y = 0.2 + layout.h * 0.42;
        group.add(hopperFill);
      } else {
        mainMesh = new THREE.Mesh(new THREE.BoxGeometry(layout.w, layout.h, layout.d), glassMat);
        mainMesh.position.y = layout.h / 2 + 0.14;
        mainMesh.castShadow = true;
        mainMesh.userData.vaultId = id;
        clickableMeshes.push(mainMesh);
        group.add(mainMesh);

        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(layout.w + 0.08, 0.12, layout.d + 0.08),
          frameMat,
        );
        roof.position.y = layout.h + 0.2;
        roof.castShadow = true;
        group.add(roof);
      }

      // Status LED bar
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x3cd099,
        emissive: 0x3cd099,
        emissiveIntensity: 1.2,
        roughness: 0.2,
      });
      const ledBar = new THREE.Mesh(new THREE.BoxGeometry(layout.w * 0.65, 0.07, 0.07), ledMat);
      ledBar.position.set(0, layout.h + 0.28, layout.d / 2 - 0.1);
      group.add(ledBar);

      // Door panel
      const doorMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 1.05, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x2e221b, metalness: 0.65, roughness: 0.35 }),
      );
      doorMesh.position.set(0, 0.66, layout.d / 2 + 0.04);
      group.add(doorMesh);

      // Physical biometric terminal bio-01 pedestal in BOD-MCH-A
      let bioLedMat: THREE.MeshStandardMaterial | undefined;
      if (id === 'BOD-MCH-A') {
        const pedestal = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.92, 0.16),
          new THREE.MeshStandardMaterial({ color: 0x1e1612, metalness: 0.72, roughness: 0.3 }),
        );
        pedestal.position.set(0.75, 0.56, layout.d / 2 + 0.24);
        group.add(pedestal);

        bioLedMat = new THREE.MeshStandardMaterial({
          color: 0x3cd099,
          emissive: 0x3cd099,
          emissiveIntensity: 1.8,
        });
        const bioLed = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.04), bioLedMat);
        bioLed.position.set(0.75, 0.88, layout.d / 2 + 0.32);
        group.add(bioLed);
      }

      scene.add(group);
      vaultGroups.set(id, { glassMat, ledMat, frameMat, doorMesh, hopperFill, bioLedMat });
    }

    // Raycasting selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const id = hits[0].object.userData.vaultId as string | undefined;
        if (id) onSelectRef.current(id);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onResize = () => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const t = clock.getElapsedTime();
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);

      for (const v of vaultsRef.current) {
        const rig = vaultGroups.get(v.id);
        if (!rig) continue;
        const hex = statusColor(v.status);
        rig.glassMat.color.setHex(hex);
        rig.glassMat.emissive.setHex(hex);
        rig.glassMat.emissiveIntensity =
          v.status === 'CRITICAL' ? 0.25 + pulse * 0.45 : selectedRef.current === v.id ? 0.38 : 0.18;

        rig.ledMat.color.setHex(hex);
        rig.ledMat.emissive.setHex(hex);
        rig.ledMat.emissiveIntensity = v.status === 'CRITICAL' ? 1.1 + pulse * 1.4 : 1.1;

        rig.frameMat.color.setHex(selectedRef.current === v.id ? 0xc99438 : 0x46352b);

        // Animate door if open
        const targetRot = v.doorOpen ? -Math.PI * 0.35 : 0;
        rig.doorMesh.rotation.y = THREE.MathUtils.lerp(rig.doorMesh.rotation.y, targetRot, 0.08);

        // Animate hopper fill height according to live percentage
        if (rig.hopperFill) {
          const pct = Math.max(0.08, Math.min(1, (v.hopperLevelPct ?? 68) / 100));
          rig.hopperFill.scale.y = THREE.MathUtils.lerp(rig.hopperFill.scale.y, pct, 0.08);
          rig.hopperFill.position.y = 0.18 + (2.2 * 0.85 * rig.hopperFill.scale.y) / 2;
        }

        if (rig.bioLedMat) {
          const bioHex = v.dispatchBlocked ? 0xe35a5a : 0x3cd099;
          rig.bioLedMat.color.setHex(bioHex);
          rig.bioLedMat.emissive.setHex(bioHex);
          rig.bioLedMat.emissiveIntensity = v.dispatchBlocked ? 1.2 + pulse * 1.6 : 1.6;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="flex h-[460px] flex-col items-center justify-center rounded-sm border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-6 text-center">
        <p className="text-sm font-semibold text-[var(--ink-parchment)]">
          Entorno sin aceleración WebGL disponible
        </p>
        <p className="mt-1 text-xs text-[var(--ink-ash)]">
          Cambia al Plano 2D SVG para continuar monitoreando las 5 bóvedas en vivo.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[460px] w-full overflow-hidden rounded-sm border border-[var(--border-hairline)] bg-[#120D0A]">
      <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2 bg-[#120D0A]/85 border border-[#2E221B] px-3 py-1.5 text-[11px] text-[#A69584]">
        <span>Arrastra para orbitar</span>
        <span>Rueda para acercar</span>
        <span>Clic en bóveda para inspeccionar</span>
      </div>
    </div>
  );
}
