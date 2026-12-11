'use client';

import { Html, Line, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { Crosshair, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  createSeededRng,
  getGalaxyCenter,
  getGalaxyPalette,
  getStarCenter,
  hashStringToSeed,
  slugify,
} from '@/lib/cosmic-rng';
import { noteMatchesFocus } from '@/lib/search';
import type { ActiveFocusProfile, Coordinates3D, VaultNote } from '@/lib/types';
import { useVaultStore } from '@/store/use-vault-store';

/**
 * 2,400 background stars rendered in a single InstancedMesh draw call (60 FPS)
 */
function InstancedStarfield() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = 2200;

  const { matrices, colors } = useMemo(() => {
    const rng = createSeededRng(4201337);
    const dummy = new THREE.Object3D();
    const matArray: THREE.Matrix4[] = [];
    const colArray: THREE.Color[] = [];
    const palette = ['#e2e8f0', '#bae6fd', '#fde68a', '#fed7aa', '#93c5fd'];

    for (let i = 0; i < count; i++) {
      const r = 75 + rng() * 145;
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      dummy.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );
      const scale = 0.06 + rng() * 0.16;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      matArray.push(dummy.matrix.clone());
      colArray.push(new THREE.Color(palette[Math.floor(rng() * palette.length)]));
    }
    return { matrices: matArray, colors: colArray };
  }, []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, matrices[i]);
      mesh.setColorAt(i, colors[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [matrices, colors]);

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.004;
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/**
 * Procedural spiral galaxy particle cloud per Nicho
 */
function SpiralGalaxy({
  nicho,
  center,
  noteCount,
  onFlyTo,
}: {
  nicho: string;
  center: Coordinates3D;
  noteCount: number;
  onFlyTo: (coords: Coordinates3D) => void;
}) {
  const pointsRef = useRef<THREE.Points>(null);
  const palette = useMemo(() => getGalaxyPalette(nicho), [nicho]);

  const geometry = useMemo(() => {
    const particleCount = 650;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const rng = createSeededRng(hashStringToSeed(`particles:${nicho}`));
    const c1 = new THREE.Color(palette.primary);
    const c2 = new THREE.Color(palette.secondary);
    const branches = 3 + (hashStringToSeed(nicho) % 2);
    const maxRadius = 15.5;

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      const radius = Math.pow(rng(), 1.35) * maxRadius;
      const spinAngle = radius * 0.35;
      const branchAngle = ((i % branches) / branches) * Math.PI * 2;
      const scatter = (rng() - 0.5) * (0.45 + radius * 0.14);
      const scatterY = (rng() - 0.5) * (1.8 / (1 + radius * 0.18));

      positions[i3] = Math.cos(branchAngle + spinAngle) * radius + scatter;
      positions[i3 + 1] = scatterY;
      positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * radius + scatter;

      const mixed = c1.clone().lerp(c2, radius / maxRadius);
      colors[i3] = mixed.r;
      colors[i3 + 1] = mixed.g;
      colors[i3 + 2] = mixed.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [nicho, palette]);

  useFrame((_, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.015;
    }
  });

  return (
    <group position={[center.x, center.y, center.z]}>
      <points ref={pointsRef} geometry={geometry}>
        <pointsMaterial
          size={0.14}
          sizeAttenuation
          depthWrite={false}
          transparent
          opacity={0.58}
          vertexColors
          blending={THREE.AdditiveBlending}
        />
      </points>

      <Html position={[0, 4.2, 0]} center distanceFactor={36} zIndexRange={[10, 0]}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onFlyTo(center);
          }}
          className="group flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0b1018]/80 px-2.5 py-0.5 text-[10px] font-medium tracking-wider text-slate-200 uppercase backdrop-blur-md transition hover:border-sky-400/50 hover:text-sky-200 whitespace-nowrap shadow-lg"
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: palette.primary }}
          />
          {nicho}
          <span className="text-slate-400 font-mono">({noteCount})</span>
        </button>
      </Html>
    </group>
  );
}

/**
 * Central Star representing an Assunto (Subject) inside a Galaxy
 */
function SubjectStar({
  assunto,
  nicho,
  center,
  totalLinks,
  validatedCount,
  onFlyTo,
}: {
  assunto: string;
  nicho: string;
  center: Coordinates3D;
  totalLinks: number;
  validatedCount: number;
  onFlyTo: (coords: Coordinates3D) => void;
}) {
  const starRef = useRef<THREE.Mesh>(null);
  const coronaRef = useRef<THREE.Mesh>(null);

  const { starColor, starRadius } = useMemo(() => {
    const seed = hashStringToSeed(`${nicho}:${assunto}`);
    // More validated notes & links -> hotter blue-white or radiant gold star
    const color =
      validatedCount >= 2
        ? '#fde68a'
        : totalLinks >= 3
        ? '#7dd3fc'
        : seed % 2 === 0
        ? '#fbbf24'
        : '#fdba74';
    const radius = 0.62 + Math.min(0.48, validatedCount * 0.14 + totalLinks * 0.04);
    return { starColor: color, starRadius: radius };
  }, [assunto, nicho, totalLinks, validatedCount]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (starRef.current) {
      starRef.current.rotation.y = t * 0.2;
    }
    if (coronaRef.current) {
      const pulse = 1 + Math.sin(t * 2.1) * 0.06;
      coronaRef.current.scale.setScalar(pulse);
    }
  });

  return (
    <group position={[center.x, center.y, center.z]}>
      <mesh
        ref={starRef}
        onClick={(e) => {
          e.stopPropagation();
          onFlyTo(center);
        }}
      >
        <sphereGeometry args={[starRadius, 24, 24]} />
        <meshStandardMaterial
          color={starColor}
          emissive={starColor}
          emissiveIntensity={1.65}
          roughness={0.2}
          toneMapped={false}
        />
      </mesh>

      <mesh ref={coronaRef}>
        <sphereGeometry args={[starRadius * 1.45, 20, 20]} />
        <meshBasicMaterial
          color={starColor}
          transparent
          opacity={0.14}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <Html position={[0, starRadius + 0.85, 0]} center distanceFactor={28} zIndexRange={[5, 0]}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onFlyTo(center);
          }}
          className="rounded border border-amber-400/20 bg-[#0b1018]/75 px-1.5 py-0.5 text-[9px] font-mono text-amber-200/90 backdrop-blur-sm hover:border-amber-300/60 whitespace-nowrap"
        >
          ★ {assunto}
        </button>
      </Html>
    </group>
  );
}

/**
 * Custom GLSL Accretion Disk shader for 00_Inbox_Cru Black Holes
 */
function BlackHoleBody({
  note,
  isSelected,
  isInFocus,
  focusColor,
  onSelect,
  onHover,
}: {
  note: VaultNote;
  isSelected: boolean;
  isInFocus: boolean;
  focusColor: string;
  onSelect: () => void;
  onHover: (hovering: boolean) => void;
}) {
  const diskRef = useRef<THREE.Mesh>(null);
  const pulseRef = useRef<THREE.Mesh>(null);

  const diskMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColorInner: { value: new THREE.Color('#fef08a') },
        uColorOuter: { value: new THREE.Color('#ea580c') },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorInner;
        uniform vec3 uColorOuter;
        varying vec2 vUv;
        void main() {
          vec2 centered = vUv - 0.5;
          float dist = length(centered) * 2.0;
          if (dist < 0.36 || dist > 1.0) discard;
          float angle = atan(centered.y, centered.x);
          float swirl = sin(angle * 5.0 - uTime * 3.2 + dist * 12.0) * 0.5 + 0.5;
          float band = smoothstep(0.36, 0.48, dist) * (1.0 - smoothstep(0.68, 1.0, dist));
          vec3 col = mix(uColorInner, uColorOuter, smoothstep(0.38, 0.9, dist));
          float alpha = band * (0.45 + 0.55 * swirl);
          gl_FragColor = vec4(col * 1.4, alpha);
        }
      `,
    });
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    diskMaterial.uniforms.uTime.value = t;
    if (diskRef.current) {
      diskRef.current.rotation.z = t * 0.5;
    }
    if (pulseRef.current && isInFocus) {
      const wave = (t * 0.7) % 1;
      const s = 1 + wave * 1.4;
      pulseRef.current.scale.setScalar(s);
      const mat = pulseRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - wave) * 0.55;
    }
  });

  const { coords, radius, axialTilt } = note.visual;

  return (
    <group position={[coords.x, coords.y, coords.z]}>
      {/* Event Horizon */}
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
          onHover(true);
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
          onHover(false);
        }}
      >
        <sphereGeometry args={[radius * 0.85, 24, 24]} />
        <meshBasicMaterial color="#020305" />
      </mesh>

      {/* Gravitational Lensing Rim */}
      <mesh>
        <sphereGeometry args={[radius * 0.96, 20, 20]} />
        <meshBasicMaterial
          color="#fb923c"
          transparent
          opacity={0.22}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Accretion Disk */}
      <mesh
        ref={diskRef}
        rotation={[Math.PI / 2.3 + axialTilt, 0.25, 0]}
        material={diskMaterial}
      >
        <planeGeometry args={[radius * 4.2, radius * 4.2]} />
      </mesh>

      {/* Selected Reticle */}
      {isSelected && (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius * 2.1, radius * 2.25, 48]} />
          <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} transparent opacity={0.9} />
        </mesh>
      )}

      {/* Active Focus Radar Pulse */}
      {isInFocus && (
        <mesh ref={pulseRef} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius * 1.6, radius * 1.75, 40]} />
          <meshBasicMaterial
            color={focusColor}
            side={THREE.DoubleSide}
            transparent
            opacity={0.5}
          />
        </mesh>
      )}
    </group>
  );
}

/**
 * Planet node for 01_Em_Estudo (forming/volcanic) & 02_Vault_Validado (biosphere + atmosphere + rings + moons)
 */
function PlanetBody({
  note,
  starCenter,
  isSelected,
  isInFocus,
  focusColor,
  onSelect,
  onHover,
}: {
  note: VaultNote;
  starCenter: Coordinates3D;
  isSelected: boolean;
  isInFocus: boolean;
  focusColor: string;
  onSelect: () => void;
  onHover: (hovering: boolean) => void;
}) {
  const planetRef = useRef<THREE.Mesh>(null);
  const moonsGroupRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);

  const isValidated = note.stage === '02_Vault_Validado';
  const { coords, radius, primaryColor, secondaryColor, atmosphereColor, hasRings, ringTilt, moonCount, orbitRadius } =
    note.visual;

  // Orbit ring points around its parent star
  const orbitPoints = useMemo(() => {
    const pts: [number, number, number][] = [];
    const segments = 56;
    const dx = coords.x - starCenter.x;
    const dz = coords.z - starCenter.z;
    const r = Math.sqrt(dx * dx + dz * dz) || orbitRadius;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push([starCenter.x + Math.cos(a) * r, coords.y, starCenter.z + Math.sin(a) * r]);
    }
    return pts;
  }, [coords.x, coords.y, coords.z, starCenter.x, starCenter.z, orbitRadius]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (planetRef.current) {
      planetRef.current.rotation.y += delta * (isValidated ? 0.35 : 0.65);
    }
    if (moonsGroupRef.current) {
      moonsGroupRef.current.rotation.y += delta * 0.85;
    }
    if (pulseRef.current && isInFocus) {
      const wave = (t * 0.65 + (note.visual.seed % 10) * 0.1) % 1;
      const s = 1 + wave * 1.55;
      pulseRef.current.scale.setScalar(s);
      const mat = pulseRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - wave) * 0.65;
    }
  });

  return (
    <>
      {/* Subtle Star Orbit Track */}
      <Line
        points={orbitPoints}
        color={isSelected ? '#38bdf8' : '#334155'}
        lineWidth={isSelected ? 1.2 : 0.6}
        transparent
        opacity={isSelected ? 0.55 : 0.22}
      />

      <group position={[coords.x, coords.y, coords.z]}>
        {/* Planet Core */}
        <mesh
          ref={planetRef}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
            onHover(true);
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
            onHover(false);
          }}
        >
          {isValidated ? (
            <sphereGeometry args={[radius, 28, 28]} />
          ) : (
            <icosahedronGeometry args={[radius, 1]} />
          )}
          <meshStandardMaterial
            color={primaryColor}
            emissive={isValidated ? secondaryColor : primaryColor}
            emissiveIntensity={isValidated ? 0.28 : 0.55}
            roughness={isValidated ? 0.42 : 0.85}
            metalness={isValidated ? 0.18 : 0.1}
            flatShading={!isValidated}
          />
        </mesh>

        {/* Atmosphere Halo for Validated Planets */}
        {isValidated && (
          <mesh>
            <sphereGeometry args={[radius * 1.18, 24, 24]} />
            <meshBasicMaterial
              color={atmosphereColor}
              transparent
              opacity={0.18}
              side={THREE.BackSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        )}

        {/* Planetary Rings */}
        {isValidated && hasRings && (
          <mesh rotation={[Math.PI / 2.2 + ringTilt, 0.2, 0]}>
            <ringGeometry args={[radius * 1.45, radius * 2.15, 48]} />
            <meshBasicMaterial
              color={atmosphereColor}
              transparent
              opacity={0.35}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}

        {/* Orbiting Moons */}
        {isValidated && moonCount > 0 && (
          <group ref={moonsGroupRef}>
            {Array.from({ length: moonCount }).map((_, idx) => {
              const angle = (idx / moonCount) * Math.PI * 2;
              const dist = radius * (1.85 + idx * 0.45);
              return (
                <mesh
                  key={idx}
                  position={[Math.cos(angle) * dist, (idx - 1) * 0.12, Math.sin(angle) * dist]}
                >
                  <sphereGeometry args={[radius * 0.18, 12, 12]} />
                  <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
                </mesh>
              );
            })}
          </group>
        )}

        {/* Active Focus Radar Ring */}
        {isInFocus && (
          <mesh ref={pulseRef} rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[radius * 1.5, radius * 1.68, 40]} />
            <meshBasicMaterial
              color={focusColor}
              side={THREE.DoubleSide}
              transparent
              opacity={0.55}
            />
          </mesh>
        )}

        {/* Selected Target Reticle */}
        {isSelected && (
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[radius * 2.25, radius * 2.4, 48]} />
            <meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} transparent opacity={0.95} />
          </mesh>
        )}
      </group>
    </>
  );
}

/**
 * Glowing energy filaments representing [[wikilinks]] between notes
 */
function WikilinkFilaments({
  notes,
  selectedNoteId,
  hoveredNoteId,
}: {
  notes: VaultNote[];
  selectedNoteId: string | null;
  hoveredNoteId: string | null;
}) {
  const edges = useMemo(() => {
    const bySlug = new Map<string, VaultNote>();
    for (const n of notes) {
      bySlug.set(n.slug, n);
      bySlug.set(slugify(n.title), n);
    }

    const seen = new Set<string>();
    const list: Array<{
      key: string;
      points: [number, number, number][];
      highlighted: boolean;
    }> = [];

    for (const src of notes) {
      for (const link of src.wikilinks) {
        const target = bySlug.get(slugify(link));
        if (!target || target.id === src.id) continue;
        const pairKey = [src.id, target.id].sort().join('::');
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);

        const a = new THREE.Vector3(src.visual.coords.x, src.visual.coords.y, src.visual.coords.z);
        const b = new THREE.Vector3(
          target.visual.coords.x,
          target.visual.coords.y,
          target.visual.coords.z
        );
        const mid = a.clone().add(b).multiplyScalar(0.5);
        mid.y += Math.min(8, a.distanceTo(b) * 0.18);

        const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
        const sampled = curve
          .getPoints(24)
          .map((p) => [p.x, p.y, p.z] as [number, number, number]);

        const highlighted =
          src.id === selectedNoteId ||
          target.id === selectedNoteId ||
          src.id === hoveredNoteId ||
          target.id === hoveredNoteId;

        list.push({ key: pairKey, points: sampled, highlighted });
      }
    }
    return list;
  }, [notes, selectedNoteId, hoveredNoteId]);

  return (
    <>
      {edges.map((edge) => (
        <Line
          key={edge.key}
          points={edge.points}
          color={edge.highlighted ? '#38bdf8' : '#1e3a5f'}
          lineWidth={edge.highlighted ? 1.8 : 0.75}
          transparent
          opacity={edge.highlighted ? 0.85 : 0.25}
        />
      ))}
    </>
  );
}

/**
 * Smooth cinematic Fly-To Camera controller
 */
function CameraFlightController({
  targetCoords,
  flyToSeq,
}: {
  targetCoords: Coordinates3D | null;
  flyToSeq: number;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const flyingRef = useRef(false);
  const goalTargetRef = useRef(new THREE.Vector3(0, 0, 0));
  const goalCameraRef = useRef(new THREE.Vector3(0, 26, 48));

  useEffect(() => {
    if (!targetCoords || flyToSeq === 0) return;
    const isOriginReset =
      targetCoords.x === 0 && targetCoords.y === 0 && targetCoords.z === 0;
    goalTargetRef.current.set(targetCoords.x, targetCoords.y, targetCoords.z);
    if (isOriginReset) {
      goalCameraRef.current.set(0, 28, 52);
    } else {
      goalCameraRef.current.set(
        targetCoords.x + 4.8,
        targetCoords.y + 3.4,
        targetCoords.z + 6.4
      );
    }
    flyingRef.current = true;
  }, [targetCoords, flyToSeq]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (flyingRef.current) {
      const alpha = Math.min(1, delta * 3.6);
      controls.target.lerp(goalTargetRef.current, alpha);
      camera.position.lerp(goalCameraRef.current, alpha);
      if (
        camera.position.distanceTo(goalCameraRef.current) < 0.08 &&
        controls.target.distanceTo(goalTargetRef.current) < 0.05
      ) {
        flyingRef.current = false;
      }
    }
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={2.2}
      maxDistance={130}
      onStart={() => {
        flyingRef.current = false;
      }}
    />
  );
}

export default function UniverseCanvas() {
  const notes = useVaultStore((s) => s.notes);
  const focusProfiles = useVaultStore((s) => s.focusProfiles);
  const selectedNoteId = useVaultStore((s) => s.selectedNoteId);
  const hoveredNoteId = useVaultStore((s) => s.hoveredNoteId);
  const cameraTarget = useVaultStore((s) => s.cameraTarget);
  const flyToSeq = useVaultStore((s) => s.flyToSeq);
  const bloomEnabled = useVaultStore((s) => s.bloomEnabled);

  const selectNote = useVaultStore((s) => s.selectNote);
  const setHoveredNoteId = useVaultStore((s) => s.setHoveredNoteId);
  const resetCamera = useVaultStore((s) => s.resetCamera);
  const toggleBloom = useVaultStore((s) => s.toggleBloom);

  const [manualFlyTarget, setManualFlyTarget] = useState<Coordinates3D | null>(null);
  const [manualFlySeq, setManualFlySeq] = useState(0);

  const activeFocus: ActiveFocusProfile | undefined = useMemo(
    () => focusProfiles.find((f) => f.isActive),
    [focusProfiles]
  );

  const galaxies = useMemo(() => {
    const allNichos = Array.from(new Set(notes.map((n) => n.nicho)));
    return allNichos.map((nicho) => ({
      nicho,
      center: getGalaxyCenter(nicho, allNichos),
      noteCount: notes.filter((n) => n.nicho === nicho).length,
    }));
  }, [notes]);

  const stars = useMemo(() => {
    const allNichos = Array.from(new Set(notes.map((n) => n.nicho)));
    const map = new Map<
      string,
      {
        key: string;
        nicho: string;
        assunto: string;
        center: Coordinates3D;
        totalLinks: number;
        validatedCount: number;
      }
    >();

    for (const note of notes) {
      const key = `${note.nicho}::${note.assunto}`;
      const existing = map.get(key);
      if (existing) {
        existing.totalLinks += note.wikilinks.length;
        if (note.stage === '02_Vault_Validado') existing.validatedCount += 1;
      } else {
        const assuntosInNicho = Array.from(
          new Set(notes.filter((n) => n.nicho === note.nicho).map((n) => n.assunto))
        );
        map.set(key, {
          key,
          nicho: note.nicho,
          assunto: note.assunto,
          center: getStarCenter(note.nicho, note.assunto, allNichos, assuntosInNicho),
          totalLinks: note.wikilinks.length,
          validatedCount: note.stage === '02_Vault_Validado' ? 1 : 0,
        });
      }
    }
    return Array.from(map.values());
  }, [notes]);

  const hoveredNote = useMemo(
    () => notes.find((n) => n.id === hoveredNoteId) ?? null,
    [notes, hoveredNoteId]
  );

  const effectiveFlyTarget =
    manualFlySeq > flyToSeq ? manualFlyTarget : cameraTarget;
  const effectiveFlySeq = Math.max(manualFlySeq, flyToSeq);

  const handleFlyToCoords = (coords: Coordinates3D) => {
    setManualFlyTarget(coords);
    setManualFlySeq(Math.max(manualFlySeq, flyToSeq) + 1);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#04060a]">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 28, 52], fov: 50, near: 0.1, far: 400 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#04060a']} />
        <fog attach="fog" args={['#04060a', 75, 220]} />

        <ambientLight intensity={0.45} />
        <pointLight position={[0, 18, 0]} intensity={1.4} color="#e2e8f0" />
        <pointLight position={[-30, -10, 25]} intensity={0.65} color="#38bdf8" />

        <InstancedStarfield />

        {galaxies.map((g) => (
          <SpiralGalaxy
            key={g.nicho}
            nicho={g.nicho}
            center={g.center}
            noteCount={g.noteCount}
            onFlyTo={handleFlyToCoords}
          />
        ))}

        {stars.map((s) => (
          <SubjectStar
            key={s.key}
            assunto={s.assunto}
            nicho={s.nicho}
            center={s.center}
            totalLinks={s.totalLinks}
            validatedCount={s.validatedCount}
            onFlyTo={handleFlyToCoords}
          />
        ))}

        {notes.map((note) => {
          const isSelected = note.id === selectedNoteId;
          const isInFocus = activeFocus ? noteMatchesFocus(note, activeFocus) : false;
          const focusColor = activeFocus?.accentColor ?? '#38bdf8';

          if (note.stage === '00_Inbox_Cru') {
            return (
              <BlackHoleBody
                key={note.id}
                note={note}
                isSelected={isSelected}
                isInFocus={isInFocus}
                focusColor={focusColor}
                onSelect={() => selectNote(note.id, true)}
                onHover={(h) => setHoveredNoteId(h ? note.id : null)}
              />
            );
          }

          const parentStar =
            stars.find((s) => s.nicho === note.nicho && s.assunto === note.assunto)?.center ?? {
              x: 0,
              y: 0,
              z: 0,
            };

          return (
            <PlanetBody
              key={note.id}
              note={note}
              starCenter={parentStar}
              isSelected={isSelected}
              isInFocus={isInFocus}
              focusColor={focusColor}
              onSelect={() => selectNote(note.id, true)}
              onHover={(h) => setHoveredNoteId(h ? note.id : null)}
            />
          );
        })}

        <WikilinkFilaments
          notes={notes}
          selectedNoteId={selectedNoteId}
          hoveredNoteId={hoveredNoteId}
        />

        <CameraFlightController
          targetCoords={effectiveFlyTarget}
          flyToSeq={effectiveFlySeq}
        />

        {bloomEnabled && (
          <EffectComposer multisampling={0}>
            <Bloom
              mipmapBlur
              luminanceThreshold={0.85}
              luminanceSmoothing={0.25}
              intensity={0.7}
            />
          </EffectComposer>
        )}
      </Canvas>

      {/* Top-Right 3D Controls HUD */}
      <div className="pointer-events-auto absolute right-3 top-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleBloom}
          title="Alternar Bloom HDR"
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium backdrop-blur-md transition ${
            bloomEnabled
              ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
              : 'border-white/10 bg-[#0b1018]/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Bloom
        </button>

        <button
          type="button"
          onClick={resetCamera}
          title="Visão Geral do Universo"
          className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0b1018]/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 backdrop-blur-md transition hover:border-white/25 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Resetar Órbita
        </button>
      </div>

      {/* Hovered Celestial Object Telemetry Card */}
      {hoveredNote && (
        <div className="pointer-events-none absolute left-3 top-3 z-20 max-w-xs rounded-xl border border-white/10 bg-[#0a0e15]/90 p-3 backdrop-blur-md shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-sky-300">
              {hoveredNote.nicho} · {hoveredNote.assunto}
            </span>
            <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-amber-300">
              {hoveredNote.stage}
            </span>
          </div>
          <p className="mt-1 text-xs font-semibold text-white">{hoveredNote.title}</p>
          <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">{hoveredNote.summary}</p>
          <div className="mt-2 flex items-center gap-3 text-[10px] font-mono text-slate-500">
            <span>Seed #{hoveredNote.visual.seed}</span>
            <span>{hoveredNote.wikilinks.length} wikilinks</span>
          </div>
        </div>
      )}

      {/* Bottom-Left Cosmic Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-3 rounded-lg border border-white/10 bg-[#0a0e15]/80 px-3 py-1.5 text-[10px] text-slate-300 backdrop-blur-md">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-black ring-2 ring-orange-500" />
          Buraco Negro (00_Inbox_Cru)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
          Protoplaneta (01_Em_Estudo)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400 ring-2 ring-emerald-400/50" />
          Planeta Maduro (02_Vault_Validado)
        </span>
        {activeFocus && (
          <span className="flex items-center gap-1.5 text-sky-300">
            <Crosshair className="h-3 w-3" />
            Radar: {activeFocus.name}
          </span>
        )}
      </div>
    </div>
  );
}
