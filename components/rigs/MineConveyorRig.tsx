"use client";

/* eslint-disable react-hooks/immutability -- three.js objects are changed in place, outside React */

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useSim } from "@/store/sim";
import { Batch } from "@/components/stage/Batch";
import { Decal, grainTexture, Mat, RBox, RCyl } from "@/components/stage/pbr";
import { BasePlate, BeaconModel, K, Part, PilotLamp, Plc, PushButton, RigRoot, Station, useShown } from "./kit";

type V3 = [number, number, number];
const YELLOW = "#f2b705";
const STEEL = "#5d6970";
const EARTH = "#8f6350";
const ORE = "#5f6368";

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const made = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
  if (!made.has(key)) made.set(key, make());
  return made.get(key) as T;
}

/** A broken lump of ore: a faceted ball with its corners pushed in and out. */
const rock = () =>
  once("rock", () => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position;
    const push = new Map<string, number>();
    for (let i = 0; i < p.count; i++) {
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
      if (!push.has(k)) push.set(k, 0.72 + rnd() * 0.42);
      const f = push.get(k)!;
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.85, p.getZ(i) * f);
    }
    g.computeVertexNormals();
    return g;
  });

const RockMaterial = ({ color = ORE }: { color?: string }) => <meshStandardMaterial color={color} roughness={0.92} flatShading />;

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const S = new THREE.Vector3();

const TROUGH = 0.36;
const FLAT = 0.16;
/** Height of the troughed belt at a distance from its centre line. */
const lift = (z: number) => Math.max(0, Math.abs(z) - FLAT) * 0.62;

/** The carrying belt: a shallow trough with a rubber pattern that scrolls with the belt. */
function BeltSurface({ len, speedKey }: { len: number; speedKey: string }) {
  const map = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#2a2e31";
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = "#3d4347";
    g.lineWidth = 7;
    for (let x = -64; x < 320; x += 64) {
      g.beginPath();
      g.moveTo(x, 12);
      g.lineTo(x + 34, 64);
      g.lineTo(x, 116);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = len / 1.1;
    t.anisotropy = 8;
    return t;
  }, [len]);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(len, TROUGH * 2, 1, 14).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, lift(p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, [len]);
  useFrame((_, dt) => {
    map.offset.x -= (Number(useSim.getState().physical[speedKey] ?? 0) * Math.min(dt, 0.05) * 1.5) / 1.1;
  });
  return (
    <mesh geometry={geometry} userData={{ live: true }}>
      <meshStandardMaterial map={map} roughness={0.85} side={THREE.DoubleSide} />
    </mesh>
  );
}

const LUMPS = 90;

/** Ore riding on a belt. The further the belt is loaded, the more lumps there are, and they move at belt speed. */
function OreOnBelt({ len, speedKey, loadKey }: { len: number; speedKey: string; loadKey: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const phase = useRef(0);
  const lumps = useMemo(
    () =>
      Array.from({ length: LUMPS }, (_, i) => {
        const z = (rnd() + rnd() - 1) * 0.24;
        return { u: i / LUMPS + rnd() * 0.01, z, y: lift(z) + 0.045 + rnd() * 0.05 * (1 - Math.abs(z) * 3), r: 0.045 + rnd() * 0.05, a: rnd() * 6, b: rnd() * 6, order: rnd() };
      }),
    [],
  );
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const { physical } = useSim.getState();
    const load = Number(physical[loadKey] ?? 0);
    phase.current = (phase.current + (Number(physical[speedKey] ?? 0) * Math.min(dt, 0.05) * 1.5) / len) % 1;
    lumps.forEach((l, i) => {
      const u = (l.u + phase.current) % 1;
      const show = load > 0.01 && l.order < Math.min(1, 0.15 + load * 1.3);
      M.compose(P.set(-len / 2 + u * len, l.y, l.z), Q.setFromEuler(E.set(l.a, l.b, 0)), S.setScalar(show ? l.r : 0));
      mesh.setMatrixAt(i, M);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[rock(), undefined, LUMPS]} frustumCulled={false}>
      <RockMaterial />
    </instancedMesh>
  );
}

function Tube({ from, to, r = 0.03, color = STEEL }: { from: V3; to: V3; r?: number; color?: string }) {
  const { mid, q, len } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const d = b.clone().sub(a);
    return { mid: a.clone().add(b).multiplyScalar(0.5), len: d.length(), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()) };
    // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  }, [from.join(), to.join()]);
  return (
    <mesh position={mid} quaternion={q}>
      <cylinderGeometry args={[r, r, len, 8]} />
      <Mat kind="paint" color={color} />
    </mesh>
  );
}

function Pulley({ x, y, r, speedKey, color }: { x: number; y: number; r: number; speedKey: string; color: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z -= (Number(useSim.getState().physical[speedKey] ?? 0) * Math.min(dt, 0.05) * 1.5) / r;
  });
  return (
    <group ref={ref} position={[x, y, 0]}>
      <RCyl r={r} h={0.8} rotation={[Math.PI / 2, 0, 0]} kind="rubber" color="#33383b" fillet={0.02} />
      {[-0.405, 0.405].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <RCyl r={r * 0.82} h={0.02} rotation={[Math.PI / 2, 0, 0]} kind="paint" color={color} fillet={0.005} />
          {[0, 1, 2].map((i) => (
            <RBox key={i} size={[r * 1.3, 0.04, 0.03]} rotation={[0, 0, (i * Math.PI) / 3]} radius={0.01} kind="steel" color="#cfd5d8" />
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * A troughed belt conveyor between two points: lattice frame, three roll idlers, return belt,
 * drive at the head, trestles down to the ground, and a pull-wire along the walkway side.
 */
function Belt({ from, to, speedKey, loadKey, pulledKey, label, trestles }: { from: V3; to: V3; speedKey: string; loadKey: string; pulledKey: string; label: string; trestles: number[] }) {
  const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const len = d.length();
  const yaw = Math.atan2(-d.z, d.x);
  const pitch = Math.asin(d.y / len);
  const flat = Math.hypot(d.x, d.z);
  const pulled = useSim((s) => Boolean(s.physical[pulledKey]));
  const bays = Math.round(len / 0.62);
  const bay = (i: number) => -len / 2 + (i * len) / bays;
  const wire = pulled ? "#d23c3c" : YELLOW;
  return (
    <group position={[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]} rotation={[0, yaw, 0]}>
      <Batch>
        {trestles.map((u) => {
          const top = d.y * (u - 0.5) - 0.42;
          const floor = -(from[1] + to[1]) / 2 + 0.02;
          const x = (u - 0.5) * flat;
          return (
            <group key={u}>
              {[-1, 1].map((s) => (
                <Tube key={s} from={[x, floor, s * 0.66]} to={[x, top, s * 0.38]} r={0.045} />
              ))}
              <Tube from={[x, (top + floor) / 2, -0.52]} to={[x, (top + floor) / 2, 0.52]} r={0.028} />
              {[-1, 1].map((s) => (
                <RBox key={`f${s}`} size={[0.3, 0.05, 0.3]} position={[x, floor + 0.02, s * 0.66]} radius={0.01} kind="paint" color="#3b454a" />
              ))}
            </group>
          );
        })}
        <group rotation={[0, 0, pitch]}>
          {[-0.42, 0.42].map((z) => (
            <group key={z}>
              <RBox size={[len, 0.07, 0.05]} position={[0, -0.12, z]} radius={0.012} kind="paint" color={STEEL} />
              <RBox size={[len, 0.05, 0.05]} position={[0, -0.42, z]} radius={0.012} kind="paint" color={STEEL} />
              {Array.from({ length: bays }, (_, i) => (
                <group key={i}>
                  <Tube from={[bay(i), -0.12, z]} to={[bay(i), -0.42, z]} r={0.018} />
                  <Tube from={i % 2 ? [bay(i), -0.12, z] : [bay(i), -0.42, z]} to={i % 2 ? [bay(i + 1), -0.42, z] : [bay(i + 1), -0.12, z]} r={0.014} />
                </group>
              ))}
            </group>
          ))}
          {Array.from({ length: bays - 1 }, (_, i) => (
            <group key={i} position={[bay(i + 1), -0.05, 0]}>
              <RCyl r={0.045} h={0.3} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0]} kind="steel" color="#b9c1c5" fillet={0.01} segments={12} />
              {[-1, 1].map((s) => (
                <RCyl key={s} r={0.045} h={0.24} rotation={[Math.PI / 2 - s * 0.55, 0, 0]} position={[0, 0.062, s * 0.265]} kind="steel" color="#b9c1c5" fillet={0.01} segments={12} />
              ))}
            </group>
          ))}
          <RBox size={[len, 0.02, 0.7]} position={[0, -0.36, 0]} radius={0.008} kind="rubber" color="#2a2e31" />
          {/* Drive: gearbox and motor on the head pulley shaft. */}
          <RBox size={[0.36, 0.34, 0.3]} position={[len / 2, -0.17, -0.64]} radius={0.05} kind="paint" color="#2f6690" />
          <RCyl r={0.15} h={0.5} position={[len / 2 - 0.4, -0.17, -0.66]} rotation={[0, 0, Math.PI / 2]} kind="paint" color="#2f6690" fillet={0.03} />
          <RCyl r={0.155} h={0.1} position={[len / 2 - 0.68, -0.17, -0.66]} rotation={[0, 0, Math.PI / 2]} kind="plastic" color="#2b3338" fillet={0.02} />
          {Array.from({ length: Math.ceil(bays / 2) }, (_, i) => (
            <Tube key={`p${i}`} from={[bay(i * 2 + 1), -0.12, 0.46]} to={[bay(i * 2 + 1), 0.24, 0.56]} r={0.014} />
          ))}
        </group>
      </Batch>
      <group rotation={[0, 0, pitch]}>
        <BeltSurface len={len} speedKey={speedKey} />
        <OreOnBelt len={len} speedKey={speedKey} loadKey={loadKey} />
        <Pulley x={-len / 2} y={-0.17} r={0.17} speedKey={speedKey} color="#8b979c" />
        <Pulley x={len / 2} y={-0.19} r={0.2} speedKey={speedKey} color={K.orange} />
        <Tube from={[-len / 2 + 0.2, 0.24, 0.56]} to={[len / 2 - 0.2, 0.24, 0.56]} r={0.011} color={wire} />
        {[-len / 2 + 0.7, len / 2 - 0.7].map((x) => (
          <group key={x} position={[x, 0.22, 0.6]}>
            <RBox size={[0.24, 0.2, 0.14]} radius={0.03} kind="plastic" color={wire} />
            <RBox size={[0.04, 0.16, 0.03]} position={[0, 0.15, 0.03]} rotation={[0, 0, pulled ? 0.9 : 0]} radius={0.01} kind="plastic" color={pulled ? wire : "#2b3338"} />
          </group>
        ))}
        <group position={[0, -0.27, 0.46]}>
          <RBox size={[0.86, 0.26, 0.02]} radius={0.01} kind="paint" color="#f4f6f6" />
          <Decal text={label} position={[0, 0, 0.013]} width={0.8} height={0.2} color="#1b2430" weight={800} rotation={[0, 0, 0]} />
        </group>
      </group>
    </group>
  );
}

/** An open steel box with sloping sides: hopper, chute and feeder tray are all cut from this. */
function Taper({ top, bottom, h, color, t = 0.05 }: { top: [number, number]; bottom: [number, number]; h: number; color: string; t?: number }) {
  const g = useMemo(() => {
    const ring = ([w, d]: [number, number], y: number, inset: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(a * (w / 2 - inset), y, b * (d / 2 - inset)));
    const oT = ring(top, h / 2, 0);
    const oB = ring(bottom, -h / 2, 0);
    const iT = ring(top, h / 2, t);
    const iB = ring(bottom, -h / 2, t);
    const v: number[] = [];
    const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, e: THREE.Vector3) => [a, b, c, a, c, e].forEach((p) => v.push(p.x, p.y, p.z));
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      quad(oB[i], oT[i], oT[n], oB[n]);
      quad(iB[n], iT[n], iT[i], iB[i]);
      quad(oT[i], iT[i], iT[n], oT[n]);
      quad(oB[n], iB[n], iB[i], oB[i]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    return geo;
    // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  }, [top.join(), bottom.join(), h, t]);
  return (
    <mesh geometry={g}>
      <meshPhysicalMaterial color={color} roughness={0.6} side={THREE.DoubleSide} shadowSide={THREE.BackSide} />
    </mesh>
  );
}

/** Loose lumps scattered over a patch, for a full hopper or the foot of the stockpile. */
function Rubble({ count, place, color }: { count: number; place: (r: () => number) => { at: V3; r: number }; color?: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    let k = 97;
    const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) {
      const { at, r: size } = place(r);
      ref.current?.setMatrixAt(i, M.compose(P.set(...at), Q.setFromEuler(E.set(r() * 6, r() * 6, 0)), S.setScalar(size)));
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  return (
    <instancedMesh ref={ref} args={[rock(), undefined, count]}>
      <RockMaterial color={color} />
    </instancedMesh>
  );
}

function Flywheel() {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z -= Number(useSim.getState().physical.cr ?? 0) * Math.min(dt, 0.05) * 9;
  });
  return (
    <group ref={ref}>
      <mesh>
        <torusGeometry args={[0.74, 0.1, 16, 56]} />
        <Mat kind="paint" color="#39454b" />
      </mesh>
      {[0, 1, 2].map((i) => (
        <RBox key={i} size={[1.42, 0.14, 0.09]} rotation={[0, 0, (i * Math.PI) / 3]} radius={0.03} kind="paint" color={i === 0 ? K.orange : "#39454b"} />
      ))}
      <RCyl r={0.19} h={0.26} rotation={[Math.PI / 2, 0, 0]} kind="steel" color="#cfd5d8" fillet={0.03} />
    </group>
  );
}

/** Hopper, vibrating feeder and jaw crusher on a steel platform. */
function FeederCrusher() {
  const tray = useRef<THREE.Group>(null);
  const jaw = useRef<THREE.Group>(null);
  const trip = useSim((s) => Boolean(s.physical.crTrip));
  useFrame(({ clock }) => {
    const { physical, settings } = useSim.getState();
    const t = clock.elapsedTime;
    if (tray.current) tray.current.position.x = settings.reduceMotion ? 0 : Math.sin(t * 60) * 0.014 * Number(physical.feed ?? 0);
    if (jaw.current) jaw.current.rotation.z = -0.24 + Math.sin(t * 9) * 0.035 * Number(physical.cr ?? 0);
  });
  const legs: [number, number][] = [[-2.0, -0.95], [-2.0, 0.95], [-0.15, -0.95], [-0.15, 0.95]];
  return (
    <Part id="feeder">
      <group position={[-3.7, 0, -1.5]}>
        <Batch>
          {/* platform */}
          {legs.map(([x, z]) => (
            <group key={`${x}${z}`}>
              <RBox size={[0.13, 2.3, 0.13]} position={[x, 1.15, z]} radius={0.02} kind="paint" color={STEEL} />
              <RBox size={[0.36, 0.06, 0.36]} position={[x, 0.04, z]} radius={0.01} kind="paint" color="#3b454a" />
            </group>
          ))}
          {[-0.95, 0.95].map((z) => (
            <group key={z}>
              <Tube from={[-2.0, 0.2, z]} to={[-0.15, 2.1, z]} r={0.035} />
              <Tube from={[-0.15, 0.2, z]} to={[-2.0, 2.1, z]} r={0.035} />
              <RBox size={[2.1, 0.14, 0.12]} position={[-1.08, 2.3, z]} radius={0.02} kind="paint" color={STEEL} />
              {[-2.05, -1.4, -0.75, -0.1].map((x) => <Tube key={x} from={[x, 2.36, z]} to={[x, 2.98, z]} r={0.024} color={YELLOW} />)}
              <Tube from={[-2.05, 2.98, z]} to={[-0.1, 2.98, z]} r={0.026} color={YELLOW} />
              <Tube from={[-2.05, 2.68, z]} to={[-0.1, 2.68, z]} r={0.02} color={YELLOW} />
            </group>
          ))}
          <RBox size={[2.1, 0.05, 1.9]} position={[-1.08, 2.36, 0]} radius={0.01} kind="zinc" color="#8d999e" />
          {/* hopper stand */}
          {[-1.65, -0.75].flatMap((x) => [-0.55, 0.55].map((z) => <Tube key={`${x}${z}`} from={[x, 2.38, z]} to={[x, 3.2, z]} r={0.04} />))}
          {/* crusher: ribbed main frame on a skid */}
          <RBox size={[2.0, 0.2, 1.7]} position={[0.95, 0.28, 0]} radius={0.03} kind="paint" color="#39454b" />
          {[-0.66, 0.66].map((z) => (
            <group key={z}>
              <RBox size={[1.7, 1.5, 0.12]} position={[0.95, 1.12, z]} radius={0.04} kind="paint" color={YELLOW} />
              {[0.3, 0.75, 1.2, 1.62].map((x) => <RBox key={x} size={[0.07, 1.36, 0.1]} position={[x, 1.12, z * 1.13]} radius={0.015} kind="paint" color="#dfa500" />)}
              <RBox size={[1.7, 0.1, 0.12]} position={[0.95, 1.84, z * 1.12]} radius={0.02} kind="paint" color="#dfa500" />
              <RCyl r={0.26} h={0.16} position={[0.95, 1.52, z * 1.2]} rotation={[Math.PI / 2, 0, 0]} kind="paint" color="#39454b" fillet={0.03} />
            </group>
          ))}
          <RBox size={[0.12, 1.5, 1.3]} position={[1.78, 1.12, 0]} radius={0.03} kind="paint" color={YELLOW} />
          {[-0.4, -0.13, 0.13, 0.4].map((z) => <RBox key={z} size={[0.06, 1.2, 0.09]} position={[0.36, 1.2, z]} rotation={[0, 0, 0.18]} radius={0.01} kind="steel" color="#8e979c" />)}
          {/* crusher motor and belt guard */}
          <RCyl r={0.3} h={0.8} position={[2.05, 0.68, -0.95]} rotation={[Math.PI / 2, 0, 0]} kind="paint" color="#2f6690" fillet={0.05} />
          <RBox size={[0.62, 0.14, 0.7]} position={[2.05, 0.36, -0.95]} radius={0.03} kind="paint" color="#28587d" />
        </Batch>
        <group position={[-1.2, 3.45, 0]}>
          <Taper top={[1.9, 1.7]} bottom={[0.9, 1.0]} h={1.0} color="#d3d9da" />
          <Rubble count={70} place={(r) => { const x = (r() - 0.5) * 1.6, z = (r() - 0.5) * 1.4; return { at: [x, 0.36 + 0.24 * (1 - Math.hypot(x, z)), z], r: 0.1 + r() * 0.09 }; }} />
          <mesh position={[0, 0.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.6, 1.4]} />
            <meshStandardMaterial color="#3f4347" roughness={1} />
          </mesh>
        </group>
        <group ref={tray}>
          <group position={[-0.45, 2.68, 0]} rotation={[0, 0, -0.12]}>
            <RBox size={[2.0, 0.07, 0.96]} radius={0.02} kind="paint" color="#39454b" />
            {[-0.48, 0.48].map((z) => <RBox key={z} size={[2.0, 0.3, 0.05]} position={[0, 0.14, z]} radius={0.02} kind="paint" color={K.orange} />)}
            <FeedOre />
          </group>
        </group>
        <group ref={jaw} position={[1.1, 1.75, 0]}>
          <RBox size={[0.24, 1.5, 1.14]} position={[0, -0.6, 0]} radius={0.04} kind="steel" color="#7c868b" />
        </group>
        <group position={[0.95, 1.52, 0.98]}><Flywheel /></group>
        <group position={[1.32, 0.98, 0.735]}>
          <RBox size={[0.72, 0.2, 0.02]} radius={0.006} kind="paint" color="#1b2430" />
          <Decal text="JAW 250 kW" position={[0, 0, 0.013]} width={0.66} height={0.15} color="#ffffff" weight={800} rotation={[0, 0, 0]} />
        </group>
        <group position={[1.78, 2.05, 0.5]}>
          <RCyl r={0.09} h={0.16} kind="lens" color={trip ? "#ff4d3d" : "#7b3a35"} emissive="#ff3524" emissiveIntensity={trip ? 10 : 0} />
        </group>
      </group>
    </Part>
  );
}

/** Ore walking down the feeder tray and dropping into the crusher's mouth. */
function FeedOre() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const phase = useRef(0);
  const N = 34;
  const lumps = useMemo(() => Array.from({ length: N }, (_, i) => ({ u: i / N, z: (rnd() - 0.5) * 0.74, r: 0.07 + rnd() * 0.07, a: rnd() * 6 })), []);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const feed = Number(useSim.getState().physical.feed ?? 0);
    phase.current = (phase.current + feed * Math.min(dt, 0.05) * 0.24) % 1;
    lumps.forEach((l, i) => {
      const u = (l.u + phase.current) % 1;
      const fall = Math.max(0, u - 0.84) / 0.16;
      M.compose(P.set(-0.95 + u * 2.25, 0.1 - fall * fall * 0.9, l.z), Q.setFromEuler(E.set(l.a, l.a + fall * 4, 0)), // Nothing hangs in the air once the feeder stops.
      S.setScalar(fall > 0 && feed < 0.03 ? 0 : l.r));
      mesh.setMatrixAt(i, M);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[rock(), undefined, N]} frustumCulled={false}>
      <RockMaterial />
    </instancedMesh>
  );
}

const PILE: V3 = [5.15, 0.02, 2.75];

/** The stockpile, which grows as ore lands on it, and the stream falling from the head of CV02. */
function Stockpile({ head }: { head: V3 }) {
  const pile = useRef<THREE.Group>(null);
  const stream = useRef<THREE.InstancedMesh>(null);
  const t = useRef(0);
  const cone = useMemo(() => {
    const g = new THREE.ConeGeometry(1, 1, 40, 8, true);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const f = 1 + 0.07 * Math.sin(a * 5) + 0.05 * Math.sin(a * 11 + p.getY(i) * 9);
      p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useFrame((_, dt) => {
    const { physical } = useSim.getState();
    const h = 0.75 + Math.min(1.15, Number(physical.stock ?? 0) / 70);
    pile.current?.scale.set(h * 1.35, h, h * 1.35);
    const mesh = stream.current;
    if (!mesh) return;
    t.current += Math.min(dt, 0.05);
    const on = Number(physical.c2 ?? 0) * Number(physical.ore2 ?? 0) > 0.02;
    for (let i = 0; i < 22; i++) {
      const u = (i / 22 + t.current * 1.3) % 1;
      const y = head[1] - u * u * (head[1] - h);
      const x = head[0] + (PILE[0] - head[0]) * u + (((i * 37) % 7) - 3) * 0.02;
      const z = head[2] + (PILE[2] - head[2]) * u + (((i * 53) % 7) - 3) * 0.02;
      M.compose(P.set(x, y, z), Q.setFromEuler(E.set(i + u * 6, i, 0)), S.setScalar(on ? 0.05 + ((i * 29) % 5) * 0.012 : 0));
      mesh.setMatrixAt(i, M);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <group position={PILE}>
        <group ref={pile} scale={[1, 0.75, 1]}>
          <mesh geometry={cone} position={[0, 0.5, 0]}>
            <meshStandardMaterial color={ORE} roughness={1} flatShading />
          </mesh>
          <Rubble count={150} place={(r) => { const u = Math.sqrt(r()), a = r() * Math.PI * 2; return { at: [Math.cos(a) * u * 1.03, 1 - u, Math.sin(a) * u * 1.03], r: 0.035 + r() * 0.06 }; }} />
        </group>
      </group>
      <instancedMesh ref={stream} args={[rock(), undefined, 22]} frustumCulled={false}>
        <RockMaterial />
      </instancedMesh>
    </>
  );
}

/** Red Highveld earth under the plant, with a concrete slab for the control room. */
function Ground() {
  const g = useMemo(() => {
    const geo = new THREE.PlaneGeometry(12.9, 8.5, 60, 40).rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, 0.055 + 0.022 * (Math.sin(x * 2.1 + z) * Math.cos(z * 2.7 - x * 0.6) + 0.6 * Math.sin(x * 6.3) * Math.sin(z * 5.1)));
    }
    geo.computeVertexNormals();
    return geo;
  }, []);
  return (
    <>
      <mesh geometry={g}>
        <meshStandardMaterial color={EARTH} roughness={1} bumpMap={grainTexture()} bumpScale={0.6} />
      </mesh>
      <Rubble color="#7a5342" count={90} place={(r) => ({ at: [(r() - 0.5) * 12.4, 0.07, (r() - 0.5) * 8], r: 0.02 + r() * 0.045 })} />
      {([[-3.4, 3.15, 4.2, 2.0], [4.3, -2.6, 3.4, 2.6]] as const).map(([x, z, w, d]) => (
        <RBox key={x} size={[w, 0.12, d]} position={[x, 0.07, z]} radius={0.02} kind="paint" color="#b9bfbe" />
      ))}
    </>
  );
}

const CV01: { from: V3; to: V3 } = { from: [-2.9, 0.72, -1.5], to: [1.35, 2.75, -0.75] };
const CV02: { from: V3; to: V3 } = { from: [1.2, 0.95, -0.62], to: [4.75, 2.85, 2.3] };

/** The transfer point: a tall chute that takes ore from CV01's head down onto CV02's tail. */
function TransferChute() {
  const fill = useSim((s) => Math.min(1, Number(s.physical.chute ?? 0)));
  const blocked = fill >= 1;
  return (
    <Part id="chute">
      <group position={[1.62, 0, -0.68]}>
        {[-0.62, 0.62].flatMap((x) => [-0.72, 0.72].map((z) => <Tube key={`${x}${z}`} from={[x, 0.02, z]} to={[x, 3.3, z]} r={0.045} />))}
        {[1.1, 3.28].map((y) => [-0.72, 0.72].map((z) => <Tube key={`${y}${z}`} from={[-0.62, y, z]} to={[0.62, y, z]} r={0.03} />))}
        <group position={[0, 2.78, 0]}><Taper top={[1.05, 1.15]} bottom={[1.0, 1.05]} h={0.8} color={blocked ? "#c8584c" : "#dfe4e4"} /></group>
        <group position={[-0.08, 1.92, 0]}><Taper top={[1.0, 1.05]} bottom={[0.52, 0.56]} h={0.95} color={blocked ? "#c8584c" : "#dfe4e4"} /></group>
        {fill > 0.02 && (
          <group position={[-0.04, 1.6 + fill * 1.35, 0]} scale={[0.55 + fill * 0.4, 1, 0.55 + fill * 0.4]}>
            <Rubble count={40} place={(r) => ({ at: [(r() - 0.5) * 0.8, r() * 0.06, (r() - 0.5) * 0.85], r: 0.07 + r() * 0.05 })} />
          </group>
        )}
        <group position={[0.4, 2.9, 0.68]}>
          <RCyl r={0.07} h={0.3} rotation={[Math.PI / 2, 0, 0]} kind="steel" color="#cfd5d8" />
          <RCyl r={0.1} h={0.14} position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]} kind="plastic" color={blocked ? "#d23c3c" : "#2f6690"} emissive="#ff3524" emissiveIntensity={blocked ? 4 : 0} />
        </group>
      </group>
    </Part>
  );
}

export function MineConveyorRig({ only }: { only?: string[] | null }) {
  const station = useShown("station");
  return (
    <RigRoot only={only}>
      <BasePlate w={13.2} d={8.8} />
      <Ground />
      <FeederCrusher />
      <Part id="cv01">
        <Belt {...CV01} speedKey="c1" loadKey="ore1" pulledKey="pw1Pulled" label="CV01" trestles={[0.36, 0.72]} />
      </Part>
      <TransferChute />
      <Part id="cv02">
        <Belt {...CV02} speedKey="c2" loadKey="ore2" pulledKey="pw2Pulled" label="CV02" trestles={[0.4, 0.78]} />
      </Part>
      <Stockpile head={CV02.to} />
      <group position={[0.2, 0.12, -2.6]}>
        <RBox size={[0.3, 2.4, 0.3]} position={[0, 1.2, 0]} radius={0.04} kind="paint" color={K.paint} />
        <group position={[0, 2.1, 0]}>
          <BeaconModel tag="Siren" color="#ff9f1a" />
        </group>
      </group>
      <Plc position={[4.2, 0.12, -2.6]} inputs={["PW_01", "PW_02", "Sway_01", "Sway_02", "Spd_01", "Spd_02", "Chute_Blk", "Cr_FB"]} outputs={["Siren", "CV02_Run", "CV01_Run", "Crusher_Run", "Feeder_Run", "Run_Lamp", "Fault_Lamp"]} model="CPU 1516 · ET 200 REMOTE I/O" />
      <Station position={[-3.4, 0, 3.15]} w={3.6} d={1.5}>
        {station && (
          <>
            <PilotLamp tag="Run_Lamp" position={[0.9, 0, -0.42]} color="#39d27f" label="RUN" />
            <PilotLamp tag="Fault_Lamp" position={[1.4, 0, -0.42]} color="#ff4f4f" label="TRIP" />
          </>
        )}
      </Station>
      <PushButton part="start" position={[-4.4, 0, 3.2]} color={K.green} label="START" />
      <PushButton part="stop" position={[-3.7, 0, 3.2]} color={K.red} label="STOP" />
      <PushButton part="reset" position={[-3.0, 0, 3.2]} color="#2457a6" label="RESET" />
    </RigRoot>
  );
}
