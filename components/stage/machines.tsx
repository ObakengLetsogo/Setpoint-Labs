"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useSim } from "@/store/sim";
import { Batch } from "./Batch";
import { Cable, Decal, Mat, RBox, RCyl, Screw, type MatKind, type V3 } from "./pbr";

/** RAL 5007, a common motor paint. */
export const MOTOR_BLUE = "#2f6690";
const CAST = "#28587d";

const AXIS_X: V3 = [0, 0, -Math.PI / 2];
const cache = new Map<string, THREE.BufferGeometry>();
function once<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  const hit = cache.get(key) as T | undefined;
  if (hit) return hit;
  const g = make();
  cache.set(key, g);
  return g;
}

/** A turned part along x: the profile is [x, radius] pairs from one end to the other. */
function Turned({ id, profile, color, kind = "paint", segments = 72 }: { id: string; profile: [number, number][]; color: string; kind?: MatKind; segments?: number }) {
  const g = once(`turned-${id}`, () => {
    // One lathe per step of the profile, so edges stay crisp while the turning stays smooth.
    const steps = profile.slice(1).map((b, i) => new THREE.LatheGeometry([profile[i], b].map(([x, r]) => new THREE.Vector2(r, x)), segments));
    return mergeGeometries(steps).rotateZ(-Math.PI / 2);
  });
  return (
    <mesh geometry={g}>
      <Mat kind={kind} color={color} />
    </mesh>
  );
}

/** Cooling fins cast along the frame, taller towards the corners as on a real TEFC motor. */
function Fins({ r, length, count = 44 }: { r: number; length: number; count?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(
    () =>
      once(`fin-${length}`, () => {
        // A tapered section, extruded along the frame.
        const s = new THREE.Shape();
        s.moveTo(-0.032, 0);
        s.lineTo(0.032, 0);
        s.lineTo(0.014, 1);
        s.lineTo(-0.014, 1);
        const g = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
        g.translate(0, 0, -length / 2);
        g.rotateY(Math.PI / 2);
        return g;
      }),
    [length],
  );
  const angles = useMemo(
    () => Array.from({ length: count }, (_, i) => (i / count) * Math.PI * 2).filter((a) => Math.cos(a) < 0.9 && Math.cos(a) > -0.86),
    [count],
  );
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    angles.forEach((a, i) => {
      const reach = r * (0.1 + 0.13 * Math.pow(Math.abs(Math.sin(2 * a)), 0.9));
      q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
      m.compose(new THREE.Vector3(0, Math.cos(a) * r * 0.985, Math.sin(a) * r * 0.985), q, new THREE.Vector3(1, reach, 1));
      ref.current?.setMatrixAt(i, m);
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [angles, r]);
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, angles.length]}>
      <Mat kind="paint" color={MOTOR_BLUE} />
    </instancedMesh>
  );
}

function bladeGeometry(hub: number, tip: number, chord: number, twist: [number, number]) {
  return once(`blade-${hub}-${tip}-${chord}`, () => {
    const nr = 14;
    const nc = 10;
    const pos: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= nr; i++) {
      const t = i / nr;
      const r = hub + (tip - hub) * t;
      const pitch = twist[0] + (twist[1] - twist[0]) * t;
      const c = chord * (0.72 + 0.5 * Math.sin(t * Math.PI * 0.75));
      for (let j = 0; j <= nc; j++) {
        const u = j / nc - 0.5;
        const sweep = 0.16 * t * t;
        const camber = 0.09 * chord * (1 - 4 * u * u);
        const across = u * c * Math.cos(pitch) + sweep;
        const x = u * c * Math.sin(pitch) + camber;
        const a = across / r;
        pos.push(x, Math.cos(a) * r, Math.sin(a) * r);
        if (i < nr && j < nc) {
          const k = i * (nc + 1) + j;
          index.push(k, k + 1, k + nc + 1, k + 1, k + nc + 2, k + nc + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  });
}

function Blades({ count, hub, tip, chord, twist, color, mark }: { count: number; hub: number; tip: number; chord: number; twist: [number, number]; color: string; mark?: string }) {
  const g = bladeGeometry(hub, tip, chord, twist);
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <mesh key={i} geometry={g} rotation={[(i / count) * Math.PI * 2, 0, 0]}>
          <meshPhysicalMaterial color={mark && i === 0 ? mark : color} side={THREE.DoubleSide} roughness={0.38} metalness={0.05} clearcoat={0.4} clearcoatRoughness={0.4} />
        </mesh>
      ))}
    </>
  );
}

/** Concentric wire rings with spokes, as fitted over a fan. */
function WireGuard({ r, x, rings, spokes = 4, wire = 0.018, dome = 0, color = "#c9d0d3" }: { r: number; x: number; rings: number; spokes?: number; wire?: number; dome?: number; color?: string }) {
  const material = <meshStandardMaterial color={color} metalness={0.8} roughness={0.35} />;
  const spoke = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([-1, -0.6, 0, 0.6, 1].map((t) => new THREE.Vector3(dome * (1 - t * t), t * r, 0)));
    return new THREE.TubeGeometry(c, 24, wire * 1.15, 6);
  }, [r, dome, wire]);
  return (
    <group position={[x, 0, 0]}>
      {Array.from({ length: rings }, (_, i) => {
        const t = (i + 1) / rings;
        return (
          <mesh key={i} position={[dome * (1 - t * t), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[r * t, i === rings - 1 ? wire * 1.6 : wire, 6, 64]} />
            {material}
          </mesh>
        );
      })}
      {Array.from({ length: spokes }, (_, i) => (
        <mesh key={`s${i}`} geometry={spoke} rotation={[(i / spokes) * Math.PI, 0, 0]}>
          {material}
        </mesh>
      ))}
    </group>
  );
}

const speedOf = (key: string) => Number(useSim.getState().physical[key] ?? 0);

/** Turns with the motor. Real motors blur; this one stays just slow enough to see which way it goes. */
function Spinner({ speedKey, children, x = 0 }: { speedKey: string; children: React.ReactNode; x?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.x -= speedOf(speedKey) * Math.min(dt, 0.05) * 13;
  });
  return (
    <group ref={ref} position={[x, 0, 0]}>
      {children}
    </group>
  );
}

/**
 * A foot mounted three phase induction motor, shaft along +x, centred on the shaft at y = 0.
 * Frame radius 0.9; feet reach down to y = -1.3.
 */
export function InductionMotor({ speedKey, plate }: { speedKey: string; plate: string }) {
  const shake = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = shake.current;
    if (!g) return;
    const { settings } = useSim.getState();
    // The shake is strongest while the motor is still pulling up to speed.
    const s = speedOf(speedKey);
    const a = settings.reduceMotion ? 0 : s * (1.15 - s) * 0.012 + s * 0.0012;
    g.position.y = Math.sin(clock.elapsedTime * 71) * a;
    g.position.z = Math.sin(clock.elapsedTime * 53) * a * 0.6;
  });
  const bolts = [0.55, 1.95, 3.4, 4.8, 6.0].map((a) => a - 0.3);
  return (
    <group ref={shake}>
      <Batch>
      <Turned id="frame" color={MOTOR_BLUE} profile={[[-1.1, 0], [-1.1, 0.9], [1.1, 0.9], [1.1, 0]]} />
      <Fins r={0.9} length={2.12} />
      {/* Drive end bell, with a stepped bearing boss. */}
      <Turned id="de" color={CAST} profile={[[1.08, 0], [1.08, 1.0], [1.14, 1.02], [1.24, 1.02], [1.3, 0.97], [1.36, 0.8], [1.4, 0.52], [1.5, 0.46], [1.54, 0.42], [1.54, 0.2], [1.5, 0.18], [1.5, 0]]} />
      <Turned id="nde" color={CAST} profile={[[-1.22, 0], [-1.26, 0.9], [-1.24, 1.0], [-1.1, 1.0], [-1.08, 0]]} />
      {bolts.map((a) => (
        <group key={a} rotation={[a, 0, 0]}>
          <group position={[1.31, 0.86, 0]} rotation={AXIS_X}>
            <RCyl r={0.055} h={0.09} segments={6} kind="zinc" color="#cfd5d8" fillet={0.01} />
          </group>
          <group position={[1.53, 0.31, 0]} rotation={AXIS_X}>
            <RCyl r={0.032} h={0.05} segments={6} kind="zinc" color="#cfd5d8" fillet={0.006} />
          </group>
        </group>
      ))}
      {/* Fan cowl: a pressed steel cover, open at the back behind a wire grille. */}
      <Turned id="cowl" color="#2b3338" profile={[[-1.2, 0.98], [-1.84, 0.98], [-1.95, 0.94], [-2.0, 0.84], [-2.04, 0.84], [-2.04, 0.9], [-1.98, 1.0], [-1.86, 1.04], [-1.2, 1.04], [-1.2, 0.98]]} />
      <WireGuard x={-2.03} r={0.86} rings={8} spokes={3} wire={0.013} color="#59646a" />
      <mesh position={[-1.3, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <circleGeometry args={[0.97, 48]} />
        <meshStandardMaterial color="#12171a" roughness={0.95} />
      </mesh>
      {/* Feet cast into the frame. */}
      {[-0.78, 0.78].map((x) => (
        <group key={x}>
          {[-1, 1].map((s) => (
            <group key={s}>
              <RBox size={[0.42, 0.62, 0.2]} position={[x, -0.95, s * 0.52]} rotation={[s * 0.42, 0, 0]} radius={0.05} kind="paint" color={CAST} />
              <RBox size={[0.52, 0.12, 0.62]} position={[x, -1.24, s * 0.72]} radius={0.04} kind="paint" color={CAST} />
              <group position={[x, -1.14, s * 0.86]}>
                <RCyl r={0.12} h={0.03} kind="zinc" color="#d6dbde" fillet={0.008} />
                <RCyl r={0.085} h={0.09} position={[0, 0.05, 0]} segments={6} kind="zinc" color="#c8ced1" fillet={0.012} />
              </group>
            </group>
          ))}
        </group>
      ))}
      {/* Terminal box and lifting eye. */}
      <RBox size={[0.98, 0.2, 0.8]} position={[-0.2, 1.0, 0]} radius={0.05} kind="paint" color={CAST} />
      <RBox size={[0.92, 0.42, 0.86]} position={[-0.2, 1.22, 0]} radius={0.09} kind="paint" color={MOTOR_BLUE} />
      <RBox size={[0.98, 0.09, 0.92]} position={[-0.2, 1.46, 0]} radius={0.04} kind="paint" color={CAST} />
      {[-0.58, 0.18].flatMap((x) => [-0.36, 0.36].map((z) => <Screw key={`${x}${z}`} position={[x, 1.5, z]} r={0.045} />))}
      <Decal text="⚠ 400 V" position={[-0.2, 1.507, 0]} width={0.5} height={0.13} color="#16222b" background="#f5c518" weight={800} />
      <group position={[0.72, 1.0, 0]}>
        <RCyl r={0.11} h={0.12} position={[0, 0, 0]} kind="zinc" color="#c8ced1" />
        <mesh position={[0, 0.2, 0]}>
          <torusGeometry args={[0.14, 0.04, 14, 40]} />
          <Mat kind="zinc" color="#c8ced1" />
        </mesh>
      </group>
      {/* Rating plate on the side facing the learner. */}
      <group position={[0.3, 0.5, 0.98]} rotation={[1.08, 0, 0]}>
        <RBox size={[1.02, 0.02, 0.54]} radius={0.008} kind="zinc" color="#d9dfe2" />
        <Decal text={plate} position={[0, 0.012, 0]} width={0.92} height={0.46} align="left" color="#1f242a" family="ui-monospace, Menlo, monospace" weight={600} />
      </group>
      </Batch>
      <Spinner speedKey={speedKey} x={-1.68}>
        <Blades count={7} hub={0.2} tip={0.78} chord={0.36} twist={[0.9, 0.6]} color="#e8e2d2" />
        <group rotation={AXIS_X}>
          <RCyl r={0.22} h={0.3} kind="plastic" color="#e8e2d2" fillet={0.04} />
        </group>
      </Spinner>
      <Spinner speedKey={speedKey}>
        <group position={[1.72, 0, 0]} rotation={AXIS_X}>
          <RCyl r={0.13} h={0.56} kind="steel" color="#dfe4e6" fillet={0.02} segments={40} />
        </group>
        <RBox size={[0.34, 0.06, 0.07]} position={[1.76, 0.13, 0]} radius={0.01} kind="steel" color="#aab3b8" />
      </Spinner>
    </group>
  );
}

/** The load: an axial extraction fan on the motor shaft, in a ring with wire guards. Hub at x = 0. */
export function ExtractionFan({ speedKey, floor }: { speedKey: string; floor: number }) {
  const R = 1.2;
  return (
    <group>
      <Batch>
      <Turned id="fanring" color="#d7dcdd" kind="paint" profile={[[-0.3, R + 0.02], [-0.34, R + 0.13], [-0.31, R + 0.15], [-0.27, R + 0.09], [0.27, R + 0.09], [0.31, R + 0.15], [0.34, R + 0.13], [0.3, R + 0.02], [-0.3, R + 0.02]]} />
      <WireGuard x={0.33} r={R + 0.06} rings={9} spokes={3} wire={0.014} dome={0.14} />
      <WireGuard x={-0.33} r={R + 0.06} rings={5} spokes={3} wire={0.014} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <RBox size={[0.4, 0.12, 0.4]} position={[0, floor + 0.06, s * 0.92]} radius={0.03} kind="paint" color="#39454b" />
          <RBox size={[0.24, 0.72, 0.1]} position={[0, floor + 0.4, s * 0.93]} rotation={[s * 0.18, 0, 0]} radius={0.03} kind="paint" color="#39454b" />
          <Screw position={[0, floor + 0.13, s * 1.05]} r={0.06} />
        </group>
      ))}
      </Batch>
      <Spinner speedKey={speedKey}>
        <Blades count={5} hub={0.24} tip={1.13} chord={0.78} twist={[0.8, 0.36]} color="#f26b1d" />
        <group rotation={AXIS_X}>
          <RCyl r={0.27} h={0.36} kind="paint" color="#39454b" fillet={0.07} />
        </group>
      </Spinner>
    </group>
  );
}

/** A corded cable gland with its cable leaving towards the viewer. */
export function GlandCable({ from, points }: { from: V3; points: V3[] }) {
  return (
    <group>
      <group position={from} rotation={[Math.PI / 2, 0, 0]}>
        <RCyl r={0.17} h={0.12} segments={6} kind="plastic" color="#20272b" fillet={0.015} />
        <RCyl r={0.14} h={0.16} position={[0, 0.12, 0]} kind="plastic" color="#20272b" fillet={0.04} />
      </group>
      <Cable color="#262d31" radius={0.1} points={points} />
    </group>
  );
}
