"use client";

/* eslint-disable react-hooks/immutability -- three.js objects are changed in place, outside React */

import { useContext, useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GlowCtxValue } from "./pbr";

const look = (m: THREE.MeshPhysicalMaterial) =>
  [m.type, m.color?.getHexString(), m.metalness, m.roughness, m.clearcoat, m.side, m.map?.uuid, m.roughnessMap?.uuid].join("|");

/**
 * Draws many small fixed parts as a few big ones. A panel is mostly screws, clamps and slots that
 * never move, and each one costs a draw call; merged by material they cost almost nothing, which is
 * what keeps a detailed machine smooth on a cheap laptop. Only wrap parts that never move or change
 * colour. The originals stay in the scene, unseen, so clicks and hover still find them, and they
 * come back while the part is highlighted.
 */
export function Batch({ children }: { children: ReactNode }) {
  const root = useRef<THREE.Group>(null);
  const merged = useRef<THREE.Group>(null);
  const originals = useRef<THREE.Mesh[]>([]);
  const glow = useContext(GlowCtxValue) > 0;

  useEffect(() => {
    const group = root.current;
    const out = merged.current;
    if (!group || !out) return;
    group.updateWorldMatrix(true, true);
    const inverse = group.matrixWorld.clone().invert();
    const sets = new Map<string, { material: THREE.Material; meshes: THREE.Mesh[] }>();
    group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const material = mesh.material as THREE.MeshPhysicalMaterial;
      // Parts that change as the machine runs say so in userData.live.
      if (!mesh.isMesh || !mesh.visible || mesh.userData.live || (mesh as THREE.InstancedMesh).isInstancedMesh || mesh.children.length || Array.isArray(material) || material.transparent || material.emissiveIntensity > 1) return;
      const key = look(material);
      const set = sets.get(key) ?? { material, meshes: [] };
      set.meshes.push(mesh);
      sets.set(key, set);
    });
    const made: THREE.Mesh[] = [];
    for (const { material, meshes } of sets.values()) {
      if (meshes.length < 2) continue;
      const parts = meshes.map((m) => {
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal" && name !== "uv") g.deleteAttribute(name);
        if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        g.morphAttributes = {};
        return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, m.matrixWorld));
      });
      const geometry = mergeGeometries(parts);
      parts.forEach((g) => g.dispose());
      if (!geometry) continue;
      const own = material.clone();
      const mesh = new THREE.Mesh(geometry, own);
      mesh.raycast = () => null;
      out.add(mesh);
      made.push(mesh);
      originals.current.push(...meshes);
    }
    for (const m of originals.current) m.visible = false;
    return () => {
      for (const m of originals.current) m.visible = true;
      originals.current = [];
      for (const m of made) {
        out.remove(m);
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    };
  }, []);

  useEffect(() => {
    if (merged.current) merged.current.visible = !glow;
    for (const m of originals.current) m.visible = glow;
  }, [glow]);

  return (
    <>
      <group ref={root}>{children}</group>
      <group ref={merged} />
    </>
  );
}
