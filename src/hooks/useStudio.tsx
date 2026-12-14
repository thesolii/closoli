"use client";

import * as THREE from "three";
import type {
  Ring,
  Fabrics,
  Garment,
  Runtime,
  Character,
  ModelSource,
  StudioView,
} from "@/types/api.type";
import {
  mergeVertices,
  mergeGeometries,
} from "three/addons/utils/BufferGeometryUtils.js";
import type { Section } from "@/types/api.type";
import { useEffect, useRef, useState } from "react";
import { clothes, garment, garmentFabric } from "@/components/character";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const framing: Record<StudioView, { height: number; distance: number; rise: number; min: number }> = {
  full: { height: 1.02, distance: 3.95, rise: 0.11, min: 1.4 },
  upper: { height: 1.5, distance: 1.65, rise: 0.08, min: 0.65 },
  lower: { height: 0.65, distance: 1.95, rise: 0.08, min: 0.65 },
  footwear: { height: 0.2, distance: 1.05, rise: 0.19, min: 0.55 },
};

export default function useStudio({
  character,
  rotation,
  modelSource = null,
  view = "full",
  resetCamera = 0,
  thumbnail = false,
  onModelError,
  onCatalogReady,
  catalogItems = clothes,
}: {
  character: Character;
  rotation: number;
  modelSource?: ModelSource | null;
  view?: StudioView;
  resetCamera?: number;
  thumbnail?: boolean;
  onModelError?: (message: string) => void;
  onCatalogReady?: (images: Record<string, string>) => void;
  catalogItems?: readonly Garment[];
}) {
  const loftColumns = 64;
  const smoothLoftNormals = (geometry: THREE.BufferGeometry) => {
    geometry.computeVertexNormals();
    // The UV wrap needs duplicate vertices, but the fabric surface is continuous.
    const normals = geometry.getAttribute("normal");
    const normal = new THREE.Vector3();
    for (let first = 0; first < normals.count; first += loftColumns + 1) {
      const last = first + loftColumns;
      normal.set(normals.getX(first) + normals.getX(last),
        normals.getY(first) + normals.getY(last), normals.getZ(first) + normals.getZ(last)).normalize();
      normals.setXYZ(first, normal.x, normal.y, normal.z);
      normals.setXYZ(last, normal.x, normal.y, normal.z);
    }
    normals.needsUpdate = true;
  };
  const loft = (profile: Ring[], folds = 0, closed = false) => {
    const center = new THREE.CatmullRomCurve3(
      profile.map((p) => new THREE.Vector3(p.x ?? 0, p.y, p.z ?? 0)),
    );
    const radii = new THREE.CatmullRomCurve3(
      profile.map((p) => new THREE.Vector3(p.rx, p.rz, 0)),
    );
    const rows = Math.max(24, profile.length * 7),
      columns = loftColumns;
    const positions: number[] = [],
      uvs: number[] = [],
      indices: number[] = [];
    for (let row = 0; row <= rows; row++) {
      const t = row / rows,
        c = center.getPoint(t),
        r = radii.getPoint(t);
      for (let column = 0; column <= columns; column++) {
        const u = column / columns,
          angle = u * Math.PI * 2;
        const wrinkle =
          folds *
          (Math.sin(angle * 12 + t * 8) * 0.55 +
            Math.sin(angle * 21 - t * 15) * 0.25) *
          Math.sin(t * Math.PI);
        positions.push(
          c.x + (Math.max(0.0005, r.x) + wrinkle) * Math.cos(angle),
          c.y,
          c.z + (Math.max(0.0005, r.y) + wrinkle) * Math.sin(angle),
        );
        uvs.push(u, t);
        if (row < rows && column < columns) {
          const a = row * (columns + 1) + column,
            b = a + columns + 1;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    if (closed) {
      for (const row of [0, rows]) {
        const offset = row * (columns + 1);
        for (let c = 1; c < columns - 1; c++)
          indices.push(
            offset,
            offset + c + (row === 0 ? 1 : 0),
            offset + c + (row === 0 ? 0 : 1),
          );
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    smoothLoftNormals(geometry);
    return geometry;
  };

  const mesh = (
    group: THREE.Group,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position?: [number, number, number],
  ) => {
    const object = new THREE.Mesh(geometry, material);
    object.castShadow = true;
    object.receiveShadow = true;
    if (position) object.position.set(...position);
    group.add(object);
    return object;
  };

  const ellipsoid = (
    group: THREE.Group,
    material: THREE.Material,
    position: [number, number, number],
    scale: [number, number, number],
  ) => {
    const object = mesh(
      group,
      new THREE.SphereGeometry(1, 40, 32),
      material,
      position,
    );
    object.scale.set(...scale);
    return object;
  };

  const line = (
    group: THREE.Group,
    points: THREE.Vector3[],
    material: THREE.Material,
    radius = 0.0012,
    closed = false,
  ) => {
    return mesh(
      group,
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points, closed),
        Math.max(24, points.length * 3),
        radius,
        6,
        closed,
      ),
      material,
    );
  };

  const ringLine = (
    group: THREE.Group,
    y: number,
    rx: number,
    rz: number,
    material: THREE.Material,
    z = 0,
    x = 0,
    radius = 0.0015,
  ) => {
    return line(
      group,
      Array.from({ length: 64 }, (_, i) => {
        const a = (i / 64) * Math.PI * 2;
        return new THREE.Vector3(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz);
      }),
      material,
      radius,
      true,
    );
  };

  const drape = (
    geometry: THREE.BufferGeometry,
    fold: (angle: number, y: number, t: number) => number,
  ) => {
    const p = geometry.getAttribute("position"),
      uv = geometry.getAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      const angle = uv.getX(i) * Math.PI * 2;
      const offset = fold(angle, p.getY(i), uv.getY(i));
      p.setX(i, p.getX(i) + Math.cos(angle) * offset);
      p.setZ(i, p.getZ(i) + Math.sin(angle) * offset);
    }
    smoothLoftNormals(geometry);
  };

  const clothEdge = (
    group: THREE.Group,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    radius: number,
    row = 0,
  ) => {
    const p = geometry.getAttribute("position");
    const points = Array.from({ length: loftColumns }, (_, column) =>
      new THREE.Vector3().fromBufferAttribute(p, row * (loftColumns + 1) + column),
    );
    return line(group, points, material, radius, true);
  };

  const crease = (distance: number, width: number) =>
    Math.exp(-((distance / width) ** 2));

  // Sample the deformed front of a loft so applique and hardware sit on fabric.
  const clothFront = (geometry: THREE.BufferGeometry, x: number, y: number, lift: number) => {
    const p = geometry.getAttribute("position"), stride = loftColumns + 1;
    let row = 1;
    while (row < p.count / stride - 1 && p.getY(row * stride) < y) row++;
    const sample = (r: number) => {
      const start = r * stride;
      let col = 1;
      while (col < loftColumns / 2 && p.getX(start + col) > x) col++;
      const a = start + col - 1, b = a + 1;
      const t = THREE.MathUtils.clamp((p.getX(a) - x) / (p.getX(a) - p.getX(b)), 0, 1);
      return THREE.MathUtils.lerp(p.getZ(a), p.getZ(b), t);
    };
    const lo = p.getY((row - 1) * stride), hi = p.getY(row * stride);
    const t = THREE.MathUtils.clamp((y - lo) / (hi - lo), 0, 1);
    return new THREE.Vector3(x, y, THREE.MathUtils.lerp(sample(row - 1), sample(row), t) + lift);
  };

  const frontSeam = (group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material,
    point: (t: number) => [number, number], radius = 0.0015) =>
    line(group, Array.from({ length: 23 }, (_, i) => clothFront(geometry, ...point(i / 22), radius + 0.0007)), material, radius);

  const fabricTexture = (kind: keyof Fabrics) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d")!;
    const image = context.createImageData(256, 256);
    let seed = 3127;
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const noise = (seed / 4294967296 - 0.5) * 25;
        const warp = Math.PI * x / 4, weft = Math.PI * y / 4;
        let value = 180 + noise * (kind === "hair" ? 1 : 0.45);
        if (kind === "cotton")
          value += 17 * Math.cos(warp) * Math.cos(weft) + 8 * Math.sin(warp + weft);
        if (kind === "denim")
          value += 24 * Math.cos(warp + weft) + 10 * Math.cos(warp * 2);
        if (kind === "knit")
          value +=
            24 * Math.cos(warp + 0.6 * Math.sin(weft)) * (0.72 + 0.28 * Math.cos(weft));
        if (kind === "leather") value += Math.sin(x * 0.7 + Math.cos(y)) * 9;
        if (kind === "hair") value += Math.sin(x * 2 + Math.sin(y / 30)) * 45;
        const i = (y * 256 + x) * 4;
        image.data[i] =
          image.data[i + 1] =
          image.data[i + 2] =
            Math.max(0, Math.min(255, value));
        image.data[i + 3] = 255;
      }
    context.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(kind === "hair" ? 4 : kind === "knit" ? 3 : 5, kind === "hair" ? 1 : 5);
    texture.anisotropy = 4;
    return texture;
  };

  const clothMaterial = (item: Garment, fabrics: Fabrics) => {
    const kind = garmentFabric(item);
    const texture =
      kind === "satin" || kind === "metallic" ? fabrics.cotton : fabrics[kind];
    const woven = kind === "cotton" || kind === "knit" || kind === "denim";
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(item.color),
      envMapIntensity: woven ? 0.55 : 0.85,
      roughness:
        kind === "metallic"
          ? 0.27
          : kind === "satin"
             ? 0.38
            : kind === "leather"
              ? 0.4
               : kind === "knit" ? 0.9 : 0.8,
      metalness: kind === "metallic" ? 0.78 : 0,
      sheen: kind === "satin" ? 0.68 : kind === "knit" ? 0.48 : woven ? 0.24 : 0,
      sheenRoughness: kind === "satin" ? 0.38 : 0.85,
      sheenColor: new THREE.Color(item.color).lerp(
        new THREE.Color("#ffffff"),
        0.35,
      ),
      clearcoat: kind === "leather" ? 0.22 : 0,
      clearcoatRoughness: 0.38,
      specularIntensity: woven ? 0.34 : 0.8,
      bumpMap: texture,
      bumpScale:
        kind === "knit" ? 0.00055 : kind === "denim" ? 0.00035 : kind === "cotton" ? 0.00022 : 0.00008,
      side: THREE.DoubleSide,
    });
  };

  const torso = (female: number, ease = 0): Ring[] => {
    return [
      { y: 0.927, rx: 0.16 + female * 0.025 + ease, rz: 0.104 + ease },
      { y: 1.015, rx: 0.145 + female * 0.008 + ease, rz: 0.095 + ease },
      { y: 1.115, rx: 0.138 - female * 0.018 + ease, rz: 0.085 + ease },
      {
        y: 1.235,
        rx: 0.159 - female * 0.008 + ease,
        rz: 0.101 + female * 0.008 + ease,
        z: 0.005,
      },
      {
        y: 1.345,
        rx: 0.185 - female * 0.019 + ease,
        rz: 0.106 + female * 0.015 + ease,
        z: 0.007,
      },
      { y: 1.425, rx: 0.206 - female * 0.035 + ease, rz: 0.083 + ease },
      { y: 1.458, rx: 0.161 - female * 0.025 + ease, rz: 0.071 + ease },
      { y: 1.491, rx: 0.058 + ease * 0.4, rz: 0.054 + ease * 0.4 },
    ];
  };

  const sculptTorso = (female: number, profile = torso(female)) => {
    const geometry = loft(profile),
      p = geometry.getAttribute("position");
    const gaussian = (v: number, center: number, width: number) =>
      Math.exp(-(((v - center) / width) ** 2));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      if (z < 0) continue;
      const front = THREE.MathUtils.smoothstep(z, 0.015, 0.075);
      const chest =
        gaussian(Math.abs(x), 0.069, 0.047) *
        gaussian(y, 1.327, 0.052) *
        0.032 *
        female;
      const abdomen =
        (gaussian(Math.abs(x), 0.04, 0.032) * 0.005 -
          gaussian(x, 0, 0.012) * 0.003) *
        gaussian(y, 1.17, 0.12) *
        (1 - female * 0.7);
      p.setZ(i, z + (chest + abdomen) * front);
    }
    smoothLoftNormals(geometry);
    return geometry;
  };

  const makeTop = (item: Garment, female: number, fabrics: Fabrics) => {
    const group = new THREE.Group(),
      material = clothMaterial(item, fabrics);
    const dress = item.style === "dress",
      cropped = item.style === "crop",
      sleeveless = item.style === "tank",
      knit = item.style === "sweater",
      fleece = item.style === "hoodie";
    const atelier = item.design === "atelier", turnUp = item.design === "turn-up";
    const ease = atelier ? 0.047 : turnUp ? 0.029 : item.style === "tee" || sleeveless || cropped || dress ? 0.018 : 0.034;
    const profile = torso(female, ease).filter((p) => !cropped || p.y > 1.1);
    // Full-length tops sit over the waistband and raised pocket seams.
    // Leave clearance around the whole hip ellipse, including the back.
    if (dress) {
      profile[0].rx = 0.213 + female * 0.016;
      profile[0].rz = 0.137;
      profile[1].rx = 0.167;
      profile[1].rz = 0.114;
      profile.unshift(
        { y: 0.48, rx: 0.31, rz: 0.213 },
        { y: 0.65, rx: 0.281, rz: 0.175 },
        { y: 0.81, rx: 0.254, rz: 0.147 },
      );
    } else if (!cropped) {
      profile[0].rx = Math.max(profile[0].rx, 0.203 + female * 0.022);
      profile[0].rz = Math.max(profile[0].rz, 0.145);
      profile[1].rx = Math.max(profile[1].rx, 0.185);
      profile[1].rz = Math.max(profile[1].rz, 0.13);
    }
    if (sleeveless)
      profile[profile.length - 2] = { y: 1.458, rx: 0.13, rz: 0.09 };
    const neckline = profile[profile.length - 1];
    const torsoMesh = sculptTorso(female, profile);
    const fabric = garmentFabric(item);
    const softness = knit || fleece ? 1.2 : fabric === "leather" ? 0.65 : fabric === "satin" ? 1.35 : 1;
    drape(torsoMesh, (a, y, t) => {
      const flank = Math.abs(Math.cos(a)) ** 3;
      const vertical = 0.005 * Math.sin(5 * a + y * 7) * crease(y - 1.14, 0.23);
      const underarm = 0.004 * flank * Math.sin(110 * y + 3 * Math.sin(a)) * crease(y - 1.31, 0.068);
      const hem = 0.006 * Math.cos(4 * a + 23 * y) * (1 - THREE.MathUtils.smoothstep(t, 0, 0.65));
      const fall = 0.008 * Math.sin(7 * a + 0.9 * Math.sin(a) + (y - 1.1) * 3) * crease(y - 1.055, 0.15);
      const skirtFold = dress ? 0.015 * Math.sin(11 * a + 5 * y) * (1 - THREE.MathUtils.smoothstep(y, 0.48, 0.93)) : 0;
      return (vertical + underarm + hem + fall + skirtFold) * softness * (1 - THREE.MathUtils.smoothstep(t, 0.9, 1));
    });
    mesh(group, torsoMesh, material);
    const trim = material.clone();
    trim.color.multiplyScalar(0.9);
    // Turn the open fabric edge inward to meet the neck instead of capping
    // the opening with a flat disc or leaving a gap around the mannequin.
    mesh(
      group,
      loft([{ y: 1.473, rx: 0.04, rz: 0.037 }, neckline]),
      trim,
    );
    clothEdge(group, torsoMesh, trim, knit || fleece ? 0.0028 : 0.0015, 1);
    if (knit || fleece) clothEdge(group, torsoMesh, trim, 0.0014, 3);
    ringLine(
      group,
      neckline.y,
      neckline.rx,
      neckline.rz,
      trim,
      0,
      0,
      item.style === "sweater" ? 0.006 : 0.004,
    );
    for (const side of sleeveless ? [] : [-1, 1]) {
      const short = item.style === "tee" || cropped || dress,
        shoulder = 0.196 - female * 0.025;
      const sleeve: Ring[] = [
        {
          y: short ? 1.247 : 0.989,
          rx: short ? 0.056 : 0.034,
          rz: short ? 0.058 : 0.037,
          x: side * (short ? 0.266 : 0.334),
        },
        ...(!short
          ? [
              { y: 1.02, rx: knit || fleece ? 0.044 : 0.038, rz: knit || fleece ? 0.046 : 0.04, x: side * 0.329 },
              { y: 1.1, rx: 0.043, rz: 0.044, x: side * 0.313 },
              { y: 1.24, rx: 0.053, rz: 0.055, x: side * 0.274 },
            ]
          : []),
        { y: 1.35, rx: 0.057, rz: 0.064, x: side * (0.225 - female * 0.012) },
        { y: 1.423, rx: 0.048, rz: 0.066, x: side * shoulder },
        { y: 1.447, rx: 0.012, rz: 0.03, x: side * (shoulder - 0.025) },
      ];
      if (dress || turnUp) {
        sleeve[1].rx += dress ? 0.019 : 0.007;
        sleeve[1].rz += dress ? 0.023 : 0.007;
      }
      const sleeveMesh = loft(sleeve, 0, true);
      drape(sleeveMesh, (a, y, t) => {
        const bunch = short ? crease(y - 1.305, 0.044) : crease(y - 1.17, 0.07) + 0.6 * crease(y - 1.03, 0.032);
        return Math.sin(Math.PI * t) * softness * (
          0.003 * Math.cos(3 * a + side * 11 * y) +
          0.006 * bunch * Math.sin(125 * y + 1.6 * Math.cos(a + side * 0.6))
        );
      });
      mesh(group, sleeveMesh, material);
      clothEdge(group, sleeveMesh, trim, short ? 0.0014 : 0.002, 1);
      if (!short) clothEdge(group, sleeveMesh, trim, 0.0012, 3);
      if (turnUp || dress) {
        const cuff = sleeve[0];
        mesh(group, loft([
          { ...cuff, rx: cuff.rx + 0.002, rz: cuff.rz + 0.002 },
          { ...cuff, y: cuff.y + (turnUp ? 0.019 : 0.014), rx: cuff.rx + (dress ? 0.017 : 0.009), rz: cuff.rz + (dress ? 0.017 : 0.009) },
        ]), trim);
      }
    }
    if (dress) {
      const belt = material.clone();
      belt.color.multiplyScalar(0.65);
      mesh(group, loft([
        { y: 1.082, rx: 0.151, rz: 0.116 },
        { y: 1.104, rx: 0.151, rz: 0.114 },
      ]), belt);
      const buckle = new THREE.MeshStandardMaterial({ color: "#c6a274", roughness: 0.32, metalness: 0.72 });
      const clasp = mesh(group, new THREE.TorusGeometry(0.012, 0.0019, 8, 24), buckle, [0.027, 1.093, 0.117]);
      clasp.scale.y = 0.73;
    }
    if (atelier || turnUp) {
      const pockets = atelier ? [-0.115, 0.115] : [0.084];
      for (const center of pockets) {
        const width = atelier ? 0.078 : 0.063, height = atelier ? 0.084 : 0.058, bottom = atelier ? 1.001 : 1.255;
        const patch = new THREE.PlaneGeometry(1, 1, 10, 8);
        const points = patch.getAttribute("position");
        for (let i = 0; i < points.count; i++) {
          const u = points.getX(i), v = points.getY(i) + 0.5;
          const point = clothFront(torsoMesh, center + width * u, bottom + v * height, 0.002 + 0.002 * Math.sin(v * Math.PI) * (1 - 4 * u * u));
          points.setXYZ(i, point.x, point.y, point.z);
        }
        patch.computeVertexNormals();
        mesh(group, patch, trim);
        frontSeam(group, torsoMesh, trim, (t) => [center + (t - 0.5) * width, bottom + height], 0.0016);
      }
      if (atelier) frontSeam(group, torsoMesh, trim, (t) => [(t - 0.5) * 0.31, 1.378 + 0.018 * Math.abs(t - 0.5)], 0.0016);
    }
    if (item.style === "shirt" || item.style === "jacket") {
      const metal = new THREE.MeshStandardMaterial({
        color: "#d4c4e7",
        metalness: 0.8,
        roughness: 0.23,
      });
      line(
        group,
        Array.from({ length: 27 }, (_, i) => clothFront(torsoMesh, 0, 0.94 + i * 0.0205, 0.002)),
        trim,
        0.003,
      );
      for (const side of [-1, 1]) {
        if (item.design === "pintuck") {
          for (const offset of [0.026, 0.039, 0.052])
            frontSeam(group, torsoMesh, trim, (t) => [side * offset, 1.075 + t * 0.279], 0.0014);
        }
        const collar = new THREE.PlaneGeometry(1, 1, 12, 12);
        const positions = collar.getAttribute("position");
        const collarPoint = (u: number, t: number) => clothFront(torsoMesh,
          side * THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.021, 0.093, u), 0.054, t),
          THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.482, 1.418, u), 1.367, t),
          0.004 + 0.009 * Math.sin(Math.PI * t * 0.85) + 0.002 * u);
        for (let i = 0; i < positions.count; i++) {
          const point = collarPoint(positions.getX(i) + 0.5, positions.getY(i) + 0.5);
          positions.setXYZ(i, point.x, point.y, point.z);
        }
        collar.computeVertexNormals();
        mesh(group, collar, trim);
        line(group, Array.from({ length: 15 }, (_, i) => collarPoint(1, i / 14)), trim, 0.0012);
        if (item.style === "jacket" && !atelier)
          line(
            group,
            [
              clothFront(torsoMesh, side * 0.07, 1.08, 0.003),
              clothFront(torsoMesh, side * 0.105, 1.12, 0.003),
              clothFront(torsoMesh, side * 0.14, 1.16, 0.003),
            ],
            metal,
            0.0025,
          );
      }
      for (let i = 0; i < 6; i++)
        ellipsoid(
          group,
          metal,
          clothFront(torsoMesh, 0.008, 1.01 + i * 0.065, 0.005).toArray(),
          [0.0035, 0.0035, 0.002],
        );
    }
    if (item.style === "hoodie") {
      const hood = mesh(
        group,
        new THREE.TorusGeometry(0.097, 0.035, 16, 56, Math.PI * 1.5),
        material,
        [0, 1.45, -0.064],
      );
      hood.rotation.x = Math.PI / 2;
      hood.rotation.z = Math.PI * 0.75;
      const string = new THREE.MeshStandardMaterial({
        color: "#ddd6c7",
        roughness: 0.8,
      });
      for (const side of [-1, 1])
        line(
          group,
          [
            clothFront(torsoMesh, side * 0.048, 1.465, 0.003),
            clothFront(torsoMesh, side * 0.058, 1.37, 0.003),
            clothFront(torsoMesh, side * 0.053, 1.29, 0.003),
          ],
          string,
          0.0025,
        );
      const pocket = new THREE.PlaneGeometry(2, 1, 24, 16);
      const positions = pocket.getAttribute("position");
      const pocketPoint = (u: number, t: number) => clothFront(
        torsoMesh, u * THREE.MathUtils.lerp(0.091, 0.058, t), 1.021 + 0.084 * t,
        0.002 + 0.003 * Math.sin(Math.PI * t) * (1 - u * u),
      );
      for (let i = 0; i < positions.count; i++) {
        const point = pocketPoint(positions.getX(i), positions.getY(i) + 0.5);
        positions.setXYZ(i, point.x, point.y, point.z);
      }
      pocket.computeVertexNormals();
      mesh(group, pocket, trim);
      for (const side of [-1, 1])
        line(group, Array.from({ length: 10 }, (_, i) => pocketPoint(side, i / 9)), trim, 0.0011);
    }
    return group;
  };

  const makeBottom = (item: Garment, female: number, fabrics: Fabrics) => {
    const group = new THREE.Group(),
      material = clothMaterial(item, fabrics);
    const hip = 0.169 + female * 0.022;
    const stitch = new THREE.MeshStandardMaterial({
      color:
        item.id === "jeans" || item.style === "flare"
          ? "#a99d7d"
          : new THREE.Color(item.color).multiplyScalar(0.76),
      roughness: 0.95,
    });
    if (["skirt", "mini", "wrap"].includes(item.style)) {
      const mini = item.style === "mini", wrap = item.style === "wrap", hem = mini ? 0.72 : 0.52;
      const geometry = loft([
        { y: hem, rx: mini ? 0.24 : 0.29, rz: mini ? 0.155 : 0.2 },
        { y: (hem + 0.88) / 2, rx: mini ? 0.22 : 0.245, rz: mini ? 0.145 : 0.17 },
        { y: 0.88, rx: hip + 0.02, rz: 0.13 },
        { y: 0.99, rx: 0.17, rz: 0.112 },
      ]);
      drape(geometry, (a, y) => {
        const flare = 1 - THREE.MathUtils.smoothstep(y, hem, 0.98);
        const pleat = (mini ? 6 : 12) * a + 0.55 * Math.sin(3 * a) + (y - hem) * 3;
        if (wrap) return flare * (0.011 * Math.sin(5 * a + y * 5) + 0.009 * Math.cos(3 * a - y * 8));
        return flare * ((mini ? 0.006 : 0.014) * Math.sin(pleat) + 0.004 * Math.cos(3 * a));
      });
      mesh(group, geometry, material);
      clothEdge(group, geometry, stitch, 0.0012, 1);
      if (wrap) frontSeam(group, geometry, stitch, (t) => [-0.113 + 0.27 * t, 0.535 + 0.44 * t], 0.0022);
    } else {
      const short = item.style === "shorts";
      const legs: THREE.BufferGeometry[] = [];
      for (const side of [-1, 1]) {
        const offset = 0.093 + female * 0.005;
        const profile: Ring[] = [
          {
            y: short ? 0.62 : 0.115,
            rx: short ? 0.087 : 0.061,
            rz: short ? 0.085 : 0.065,
            x: side * (short ? 0.106 : 0.112),
          },
          ...(!short
            ? [
                { y: 0.29, rx: 0.066, rz: 0.071, x: side * 0.108, z: -0.012 },
                { y: 0.48, rx: 0.072, rz: 0.071, x: side * 0.104, z: 0.009 },
                { y: 0.63, rx: 0.087, rz: 0.084, x: side * 0.101 },
              ]
            : []),
          { y: 0.79, rx: 0.092 + female * 0.008, rz: 0.108, x: side * offset },
          { y: 0.88, rx: 0.091 + female * 0.008, rz: 0.116, x: side * offset },
          { y: 0.99, rx: 0.085, rz: 0.115, x: side * 0.085 },
        ];
        if (item.style === "wide" || item.style === "cargo" || item.style === "flare") {
          for (const p of profile) {
            const extra =
              item.style === "flare" ? 0.054 * (1 - THREE.MathUtils.smoothstep(p.y, 0.115, 0.52)) :
                (item.style === "wide" ? 0.039 : 0.022) * (1 - THREE.MathUtils.smoothstep(p.y, 0.65, 0.9));
            p.rx += extra;
            p.rz += extra * 0.7;
          }
        }
        if (item.style === "cargo") {
          const pocket = mesh(
            group,
            new THREE.BoxGeometry(0.065, 0.12, 0.12, 2, 2, 2),
            material,
            [side * 0.19, 0.64, 0],
          );
          pocket.rotation.z = side * 0.04;
          line(
            group,
            [
              new THREE.Vector3(side * 0.225, 0.69, -0.05),
              new THREE.Vector3(side * 0.228, 0.69, 0.05),
            ],
            stitch,
            0.002,
          );
        }
        const leg = loft(profile);
        drape(leg, (a, y) => {
          const phase = side * 0.6;
          const knee = short ? 0 : 0.005 * crease(y - 0.49, 0.09) * Math.sin(110 * y + 2 * Math.cos(a + phase));
          const ankle = short ? 0 : 0.004 * crease(y - 0.16, 0.055) * Math.sin(125 * y + 2 * Math.sin(a + phase));
          const thigh = 0.003 * crease(y - 0.71, 0.08) * Math.cos(86 * y - 2.2 * Math.cos(a + phase));
          return (knee + ankle + thigh) * (1 - THREE.MathUtils.smoothstep(y, 0.78, 0.87));
        });
        const positions = leg.getAttribute("position"),
          uv = leg.getAttribute("uv"),
          index = leg.getIndex()!;

        for (let i = 0; i < positions.count; i++) {
          const y = positions.getY(i),
            angle = uv.getX(i) * Math.PI * 2;
          const blend = THREE.MathUtils.smoothstep(y, 0.73, 0.88);
          const waistBlend = THREE.MathUtils.smoothstep(y, 0.88, 0.99);
          const width = THREE.MathUtils.lerp(hip + 0.01, 0.17, waistBlend);
          const targetX = side * width * Math.max(0, side * Math.cos(angle));
          positions.setX(
            i,
            THREE.MathUtils.lerp(positions.getX(i), targetX, blend),
          );
        }
        const keep: number[] = [];
        for (let i = 0; i < index.count; i += 3) {
          const a = index.getX(i),
            b = index.getX(i + 1),
            c = index.getX(i + 2);
          const angle =
            ((uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3) * Math.PI * 2;
          if (
            (positions.getY(a) + positions.getY(b) + positions.getY(c)) / 3 <
              0.879 ||
            side * Math.cos(angle) > 0
          )
            keep.push(a, b, c);
        }
        leg.setIndex(keep);
        legs.push(leg);
        clothEdge(group, leg, stitch, 0.0011, 1);
        line(
          group,
          Array.from({ length: positions.count / (loftColumns + 1) }, (_, row) =>
            new THREE.Vector3().fromBufferAttribute(
              positions, row * (loftColumns + 1) + (side === 1 ? 0 : loftColumns / 2),
            ),
          ),
          stitch,
          0.0007,
        );
        line(
          group,
          [
            new THREE.Vector3(side * 0.095, 0.968, 0.109),
            new THREE.Vector3(side * 0.11, 0.91, 0.119),
            new THREE.Vector3(side * 0.158, 0.894, 0.082),
          ],
          stitch,
          0.0011,
        );
        // Back patch pocket, with a subtle raised edge.
        line(
          group,
          [
            new THREE.Vector3(side * 0.049, 0.929, -0.125),
            new THREE.Vector3(side * 0.137, 0.928, -0.103),
            new THREE.Vector3(side * 0.13, 0.843, -0.116),
            new THREE.Vector3(side * 0.085, 0.828, -0.132),
            new THREE.Vector3(side * 0.046, 0.85, -0.131),
          ],
          stitch,
          0.001,
          true,
        );
      }
      const merged = mergeGeometries(legs),
        joined = mergeVertices(merged, 0.0001);
      joined.computeVertexNormals();
      mesh(group, joined, material);
      merged.dispose();
      legs.forEach((leg) => leg.dispose());
    }
    ringLine(group, 0.982, 0.171, 0.116, stitch, 0, 0, 0.002);
    line(
      group,
      [
        new THREE.Vector3(0.01, 0.978, 0.118),
        new THREE.Vector3(0.01, 0.91, 0.136),
        new THREE.Vector3(0, 0.875, 0.136),
      ],
      stitch,
      0.001,
    );
    ellipsoid(
      group,
      new THREE.MeshStandardMaterial({
        color: "#aaa18e",
        metalness: 0.7,
        roughness: 0.35,
      }),
      [0, 0.975, 0.119],
      [0.005, 0.005, 0.002],
    );
    return group;
  };

  const makeShoes = (item: Garment, fabrics: Fabrics) => {
    const group = new THREE.Group(),
      material = clothMaterial(item, fabrics);
    const boot = item.style === "boots" || item.style === "platform";
    const sole = new THREE.MeshStandardMaterial({
      color: boot || item.style === "loafers" ? "#25212f" : "#e3e0e9",
      roughness: 0.65,
    });
    const laces = new THREE.MeshStandardMaterial({
      color: item.style === "boots" ? "#a18762" : "#e5e0d6",
      roughness: 0.95,
    });
    for (const side of [-1, 1]) {
      const x = side * 0.112;
      ellipsoid(group, sole, [x, 0.035, 0.043], [0.069, 0.026, 0.144]);
      if (item.style === "platform")
        mesh(
          group,
          loft(
            [
              { y: 0.015, rx: 0.071, rz: 0.144, x, z: 0.043 },
              { y: 0.075, rx: 0.071, rz: 0.144, x, z: 0.043 },
            ],
            0,
            true,
          ),
          sole,
        );
      if (item.style === "heels") {
        ellipsoid(group, material, [x, 0.071, 0.07], [0.059, 0.025, 0.117]);
        mesh(
          group,
          new THREE.CylinderGeometry(0.011, 0.015, 0.08, 16),
          material,
          [x, 0.045, -0.055],
        );
        ringLine(group, 0.137, 0.043, 0.049, material, -0.014, x, 0.005);
        continue;
      }
      const upper = loft(
        [
          { y: 0.047, rx: 0.065, rz: 0.131, x, z: 0.045 },
          { y: 0.075, rx: 0.064, rz: 0.129, x, z: 0.045 },
          { y: 0.105, rx: 0.056, rz: 0.092, x, z: 0.016 },
          { y: 0.135, rx: 0.046, rz: 0.053, x, z: -0.012 },
          {
            y: boot ? 0.285 : item.style === "loafers" ? 0.115 : 0.15,
            rx: 0.043,
            rz: 0.047,
            x,
            z: -0.014,
          },
        ],
        0,
        true,
      );
      mesh(group, upper, material);
      if (item.style === "loafers") {
        line(
          group,
          [
            new THREE.Vector3(x - 0.045, 0.104, 0.07),
            new THREE.Vector3(x, 0.12, 0.08),
            new THREE.Vector3(x + 0.045, 0.104, 0.07),
          ],
          laces,
          0.006,
        );
      }
      for (let i = 0; i < (item.style === "loafers" ? 0 : boot ? 9 : 4); i++) {
        const y = 0.104 + i * 0.016,
          z = 0.074 - i * 0.012;
        line(
          group,
          [
            new THREE.Vector3(x - 0.028, y, z),
            new THREE.Vector3(x, y + 0.003, z + 0.006),
            new THREE.Vector3(x + 0.028, y + 0.004, z - 0.003),
          ],
          laces,
          0.0018,
        );
      }
      ringLine(group, 0.059, 0.065, 0.133, sole, 0.045, x, 0.0013);
    }
    return group;
  };

  const makeAccessory = (item: Garment) => {
    const group = new THREE.Group(),
      material = new THREE.MeshStandardMaterial({
        color: item.color,
        metalness: 0.8,
        roughness: 0.25,
      });
    if (item.style === "glasses" || item.style === "sunglasses") {
      for (const side of [-1, 1]) {
        mesh(group, new THREE.TorusGeometry(0.033, 0.0021, 10, 48), material, [
          side * 0.045,
          1.672,
          0.102,
        ]);
        if (item.style === "sunglasses")
          ellipsoid(
            group,
            new THREE.MeshPhysicalMaterial({
              color: "#252039",
              metalness: 0.35,
              roughness: 0.15,
              transparent: true,
              opacity: 0.88,
            }),
            [side * 0.045, 1.672, 0.103],
            [0.031, 0.028, 0.004],
          );
        line(
          group,
          [
            new THREE.Vector3(side * 0.078, 1.68, 0.102),
            new THREE.Vector3(side * 0.098, 1.68, 0.015),
            new THREE.Vector3(side * 0.094, 1.665, -0.02),
          ],
          material,
          0.0017,
        );
      }
      line(
        group,
        [
          new THREE.Vector3(-0.012, 1.677, 0.105),
          new THREE.Vector3(0, 1.683, 0.11),
          new THREE.Vector3(0.012, 1.677, 0.105),
        ],
        material,
        0.0017,
      );
    }
    if (item.style === "necklace") {
      line(
        group,
        [
          new THREE.Vector3(-0.065, 1.483, 0.031),
          new THREE.Vector3(-0.07, 1.432, 0.099),
          new THREE.Vector3(0, 1.34, 0.155),
          new THREE.Vector3(0.07, 1.432, 0.099),
          new THREE.Vector3(0.065, 1.483, 0.031),
          new THREE.Vector3(0, 1.484, -0.069),
        ],
        material,
        0.0015,
        true,
      );
      const pendant = mesh(
        group,
        new THREE.OctahedronGeometry(0.01),
        material,
        [0, 1.328, 0.157],
      );
      pendant.scale.set(0.7, 1.3, 0.3);
    }
    if (item.style === "earrings")
      for (const side of [-1, 1]) {
        const hoop = mesh(
          group,
          new THREE.TorusGeometry(0.023, 0.003, 12, 40),
          material,
          [side * 0.104, 1.607, 0.009],
        );
        hoop.rotation.y = side * 0.45;
        mesh(group, new THREE.OctahedronGeometry(0.008), material, [
          side * 0.104,
          1.578,
          0.009,
        ]);
      }
    if (item.style === "choker") {
      ringLine(group, 1.526, 0.055, 0.055, material, 0, 0, 0.006);
      mesh(
        group,
        new THREE.OctahedronGeometry(0.011),
        new THREE.MeshStandardMaterial({
          color: "#e1d8ef",
          metalness: 0.8,
          roughness: 0.2,
        }),
        [0, 1.512, 0.058],
      );
    }
    if (item.style === "bag") {
      const leather = new THREE.MeshPhysicalMaterial({
        color: item.color,
        roughness: 0.4,
        clearcoat: 0.3,
      });
      ellipsoid(group, leather, [0.28, 1.01, 0.035], [0.085, 0.075, 0.045]);
      line(
        group,
        [
          new THREE.Vector3(0.23, 1.04, 0.03),
          new THREE.Vector3(0.21, 1.4, 0.02),
          new THREE.Vector3(0.27, 1.37, 0.01),
          new THREE.Vector3(0.33, 1.04, 0.03),
        ],
        leather,
        0.007,
      );
      mesh(
        group,
        new THREE.BoxGeometry(0.025, 0.015, 0.005),
        material,
        [0.28, 1.02, 0.08],
      );
    }
    return group;
  };

  const makeHair = (character: Character, fabrics: Fabrics) => {
    const group = new THREE.Group();
    const material = new THREE.MeshPhysicalMaterial({
      color: character.hair,
      roughness: 0.42,
      sheen: 0.65,
      sheenColor: new THREE.Color(character.hair).lerp(
        new THREE.Color("#c9b39b"),
        0.3,
      ),
      bumpMap: fabrics.hair,
      bumpScale: 0.0012,
      side: THREE.DoubleSide,
    });
    const geometry = new THREE.SphereGeometry(
      1,
      64,
      40,
      0,
      Math.PI * 2,
      0,
      Math.PI * (character.hairstyle === "Buzz" ? 0.54 : 0.72),
    );
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      const front = THREE.MathUtils.smoothstep(z, -0.3, 0.5);
      const bottom = THREE.MathUtils.smoothstep(-y, -0.2, 0.6);
      position.setXYZ(
        i,
        x * 0.108,
        y * 0.137 + 1.691 + bottom * front * 0.075,
        z * 0.104 - 0.008,
      );
    }
    geometry.computeVertexNormals();
    mesh(group, geometry, material);
    if (character.hairstyle === "Bob" || character.hairstyle === "Long") {
      const long = character.hairstyle === "Long";
      const curtain = loft(
        [
          {
            y: long ? 1.25 : 1.52,
            rx: long ? 0.139 : 0.12,
            rz: 0.088,
            z: -0.019,
          },
          { y: 1.59, rx: 0.115, rz: 0.105, z: -0.009 },
          { y: 1.72, rx: 0.105, rz: 0.1, z: -0.008 },
        ],
        0.001,
      );
      const indices = curtain.getIndex()!,
        positions = curtain.getAttribute("position"),
        keep: number[] = [];
      for (let i = 0; i < indices.count; i += 3) {
        const a = indices.getX(i),
          b = indices.getX(i + 1),
          c = indices.getX(i + 2);
        const x =
          (positions.getX(a) + positions.getX(b) + positions.getX(c)) / 3;
        const z =
          (positions.getZ(a) + positions.getZ(b) + positions.getZ(c)) / 3;
        if (z < 0.012 || Math.abs(x) > 0.092) keep.push(a, b, c);
      }
      curtain.setIndex(keep);
      curtain.computeVertexNormals();
      mesh(group, curtain, material);
      const strand = material.clone();
      strand.color.multiplyScalar(0.85);
      for (let i = 0; i < 28; i++) {
        const a = Math.PI * (1.04 + (i / 27) * 0.91);
        line(
          group,
          [
            new THREE.Vector3(
              Math.cos(a) * 0.104,
              1.73,
              Math.sin(a) * 0.098 - 0.008,
            ),
            new THREE.Vector3(
              Math.cos(a) * 0.116,
              1.6,
              Math.sin(a) * 0.106 - 0.009,
            ),
            new THREE.Vector3(
              Math.cos(a) * (long ? 0.139 : 0.121),
              long ? 1.26 : 1.525,
              Math.sin(a) * 0.09 - 0.019,
            ),
          ],
          strand,
          0.00065,
        );
      }
    }
    if (character.hairstyle === "Curly") {
      for (let i = 0; i < 70; i++) {
        const a = i * 2.39996,
          y = 1 - (i / 70) * 1.05,
          r = Math.sqrt(1 - y * y);
        const z = Math.sin(a) * r;
        if (z > 0.4 && y < 0.25) continue;
        ellipsoid(
          group,
          material,
          [Math.cos(a) * r * 0.108, 1.695 + y * 0.14, z * 0.108 - 0.008],
          [0.019, 0.02, 0.018],
        );
      }
    }
    return group;
  };

  const mannequinMaterial = (color: string) => {
    const dark = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }).l < 0.2;
    return new THREE.MeshPhysicalMaterial({
      color,
      metalness: dark ? 0.1 : 0,
      roughness: dark ? 0.39 : 0.52,
      clearcoat: dark ? 0.28 : 0.17,
      clearcoatRoughness: 0.42,
      envMapIntensity: 0.8,
    });
  };

  const makeMannequin = (character: Character, fabrics: Fabrics) => {
    const group = new THREE.Group(),
      body = new THREE.Group();
    group.add(body);
    const female =
      character.gender === "Female" ? 1 : character.gender === "Male" ? 0 : 0.5;
    body.scale.set(
      0.86 + character.size / 270,
      1.15,
      0.88 + character.size / 330,
    );
    const material = mannequinMaterial(character.skin),
      dressed = character.outfitVisible !== false;
    const geometry = mannequinGeometry(female);
    if (dressed) {
      const p = geometry.getAttribute("position"),
        keep: number[] = [];
      const withFabric = (id: string) => {
        const item = garment(id);
        return character.fabricOverride ? { ...item, fabric: character.fabricOverride } : item;
      };
      const topItem = withFabric(character.outfit.Tops), bottomItem = withFabric(character.outfit.Bottoms);
      const top = topItem.style, bottom = bottomItem.style, dress = top === "dress";
      const legHem =
        dress ? 0.48 : bottom === "mini"
          ? 0.72
          : bottom === "skirt" || bottom === "wrap"
            ? 0.52
            : bottom === "shorts"
              ? 0.62
              : 0;
      const armHem =
        top === "tank" ? 1.45 : ["tee", "crop", "dress"].includes(top) ? 1.247 : 0.985;
      for (let i = 0; i < p.count; i += 3) {
        const x = Math.abs((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3),
          y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3,
          z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
        const underCollar =
          y > 1.46 && (x / 0.072) ** 2 + (z / 0.069) ** 2 < 1;
        const arm = x > 0.23 || (top === "tank" && x > 0.16 && y > 1.28);
        if (
          y > 1.49 ||
          underCollar ||
          (arm && y < armHem && y > 0.8) ||
          (top === "crop" && y < 1.116 && y > 0.984 && x < 0.22) ||
          (y < legHem && y > 0.14) ||
          (garment(character.outfit.Shoes).style === "heels" && y < 0.14)
        )
          keep.push(i, i + 1, i + 2);
      }
      geometry.setIndex(keep);
      body.add(makeTop(topItem, female, fabrics));
      if (!dress) body.add(makeBottom(bottomItem, female, fabrics));
      body.add(makeShoes(garment(character.outfit.Shoes), fabrics));
      body.add(makeAccessory(garment(character.outfit.Accessories)));
    }
    mesh(body, geometry, material);
    if (character.hairstyle && character.hairstyle !== "None")
      body.add(makeHair(character, fabrics));
    for (const side of [-1, 1]) {
      const hand = new THREE.Group();
      body.add(hand);
      hand.position.set(side * 0.338, 0.965, 0);
      hand.rotation.z = side * 0.14;
      for (let finger = 0; finger < 4; finger++) {
        const length = [0.04, 0.052, 0.048, 0.035][finger];
        const digit = ellipsoid(
          hand,
          material,
          [side * (-0.018 + finger * 0.011), -0.065 - length / 2, 0.008],
          [0.006, length / 2 + 0.006, 0.006],
        );
        digit.rotation.z = side * (finger - 1.5) * 0.04;
      }
      const thumb = ellipsoid(
        hand,
        material,
        [-side * 0.029, -0.032, 0.015],
        [0.009, 0.026, 0.009],
      );
      thumb.rotation.z = -side * 0.5;
    }
    return group;
  };

  const disposeObject = (object: THREE.Object3D) => {
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    object.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        for (const material of Array.isArray(child.material)
          ? child.material
          : [child.material])
          materials.add(material);
        if (object.userData.imported && child instanceof THREE.SkinnedMesh)
          child.skeleton.dispose();
      }
    });
    materials.forEach((material) => {
      if (object.userData.imported)
        for (const value of Object.values(material))
          if (value instanceof THREE.Texture) textures.add(value);
      material.dispose();
    });
    textures.forEach((texture) => texture.dispose());
  };

  const renderCatalog = (
    renderer: THREE.WebGLRenderer,
    environment: THREE.Texture,
    fabrics: Fabrics,
    items: readonly Garment[],
  ) => {
    const scene = new THREE.Scene();
    scene.environment = environment;
    scene.environmentIntensity = 0.65;
    scene.add(new THREE.HemisphereLight("#ffffff", "#b4b1ac", 0.9));
    const key = new THREE.DirectionalLight("#fff8ef", 2.2);
    key.position.set(-2, 3, 4);
    scene.add(key);
    const camera = new THREE.PerspectiveCamera(32, 1.3, 0.01, 30);
    const result: Record<string, string> = {};
    const previousSize = renderer.getSize(new THREE.Vector2()),
      previousRatio = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(312, 240, false);
    try {
      for (const item of items) {
        if (item.style === "none") continue;
        const model =
          item.category === "Tops"
            ? makeTop(item, 0.5, fabrics)
            : item.category === "Bottoms"
              ? makeBottom(item, 0.5, fabrics)
              : item.category === "Shoes"
                ? makeShoes(item, fabrics)
                : makeAccessory(item);
        const box = new THREE.Box3().setFromObject(model),
          center = box.getCenter(new THREE.Vector3()),
          size = box.getSize(new THREE.Vector3());
        model.position.sub(center);
        model.rotation.y = -0.27;
        scene.add(model);
        const distance =
          (Math.max(size.y, size.x / 1.3) /
            (2 * Math.tan(THREE.MathUtils.degToRad(16)))) *
          1.3;
        camera.position.set(0, distance * 0.1, distance);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        result[item.id] = renderer.domElement.toDataURL("image/png");
        scene.remove(model);
        disposeObject(model);
      }
    } finally {
      renderer.setPixelRatio(previousRatio);
      renderer.setSize(previousSize.x, previousSize.y, false);
    }
    return result;
  };

  const cache = useRef(new Map<number, THREE.BufferGeometry>()).current;

  const blend = (a: number, b: number, k: number) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  };

  const ellipsoidDistance = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
  ) => {
    const k0 = Math.hypot(x / rx, y / ry, z / rz);
    const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
    return k1 < 0.00001 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  };

  const capsule = (
    x: number,
    y: number,
    z: number,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    ra: number,
    rb: number,
  ) => {
    const dx = bx - ax,
      dy = by - ay;
    const t = THREE.MathUtils.clamp(
      ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy),
      0,
      1,
    );
    return (
      Math.hypot(x - ax - dx * t, y - ay - dy * t, z) -
      THREE.MathUtils.lerp(ra, rb, t)
    );
  };

  const sections = (profile: Section[], resolution: number, extent: number) => {
    const curve = new THREE.CatmullRomCurve3(
      profile.map((p) => new THREE.Vector3(p.rx, p.y, p.rz)),
    );
    const centers = new THREE.CatmullRomCurve3(
      profile.map((p) => new THREE.Vector3(p.x ?? 0, p.y, p.z ?? 0)),
    );
    const samples = Array.from({ length: 257 }, (_, i) => ({
      r: curve.getPoint(i / 256),
      c: centers.getPoint(i / 256),
    }));
    return Array.from({ length: resolution }, (_, i) => {
      const y = ((i / resolution) * 2 - 1) * extent + 0.9;
      const clamped = THREE.MathUtils.clamp(
        y,
        profile[0].y,
        profile[profile.length - 1].y,
      );
      let a = 0;
      while (a < samples.length - 2 && samples[a + 1].r.y < clamped) a++;
      const t = THREE.MathUtils.clamp(
        (clamped - samples[a].r.y) /
          Math.max(0.00001, samples[a + 1].r.y - samples[a].r.y),
        0,
        1,
      );
      return {
        rx: THREE.MathUtils.lerp(samples[a].r.x, samples[a + 1].r.x, t),
        rz: THREE.MathUtils.lerp(samples[a].r.z, samples[a + 1].r.z, t),
        x: THREE.MathUtils.lerp(samples[a].c.x, samples[a + 1].c.x, t),
        z: THREE.MathUtils.lerp(samples[a].c.z, samples[a + 1].c.z, t),
        cap: Math.max(profile[0].y - y, y - profile[profile.length - 1].y),
      };
    });
  };

  const mannequinGeometry = (female: number) => {
    const cached = cache.get(female);
    if (cached) return cached.clone();
    const resolution = 128,
      extent = 1.05;
    const material = new THREE.MeshBasicMaterial();
    const surface = new MarchingCubes(
      resolution,
      material,
      false,
      false,
      80000,
    );
    surface.isolation = 0;
    const trunk = sections(
      [
        { y: 0.93, rx: 0.16 + female * 0.025, rz: 0.104 },
        { y: 1.015, rx: 0.145 + female * 0.008, rz: 0.095 },
        { y: 1.115, rx: 0.138 - female * 0.018, rz: 0.085 },
        {
          y: 1.235,
          rx: 0.159 - female * 0.008,
          rz: 0.101 + female * 0.008,
          z: 0.005,
        },
        {
          y: 1.345,
          rx: 0.185 - female * 0.019,
          rz: 0.106 + female * 0.015,
          z: 0.007,
        },
        { y: 1.425, rx: 0.206 - female * 0.035, rz: 0.083 },
        { y: 1.458, rx: 0.161 - female * 0.025, rz: 0.071 },
        { y: 1.49, rx: 0.058, rz: 0.054 },
      ],
      resolution,
      extent,
    );
    const legs = sections(
      [
        { y: 0.075, rx: 0.032, rz: 0.035, x: 0.112 },
        { y: 0.23, rx: 0.04, rz: 0.046, x: 0.109, z: -0.012 },
        { y: 0.36, rx: 0.057, rz: 0.063, x: 0.106, z: -0.011 },
        { y: 0.49, rx: 0.049, rz: 0.053, x: 0.104, z: 0.009 },
        { y: 0.59, rx: 0.063, rz: 0.07, x: 0.101, z: 0.004 },
        { y: 0.74, rx: 0.079 + female * 0.007, rz: 0.091, x: 0.097 },
        { y: 0.88, rx: 0.091 + female * 0.008, rz: 0.113, x: 0.092 },
        { y: 0.96, rx: 0.082, rz: 0.103, x: 0.082 },
      ],
      resolution,
      extent,
    );
    for (let iz = 1; iz < resolution - 1; iz++) {
      const z = ((iz / resolution) * 2 - 1) * extent;
      for (let iy = 1; iy < resolution - 1; iy++) {
        const y = ((iy / resolution) * 2 - 1) * extent + 0.9,
          t = trunk[iy],
          l = legs[iy];
        for (let ix = 1; ix < resolution - 1; ix++) {
          const x = ((ix / resolution) * 2 - 1) * extent,
            ax = Math.abs(x);
          // Tight bounds avoid most distance evaluations in the empty studio.
          if (ax > 0.41 || Math.abs(z) > 0.2 || y < -0.015 || y > 1.83) {
            surface.field[iz * resolution * resolution + iy * resolution + ix] =
              -1;
            continue;
          }
          let d = Math.max(
            (Math.hypot(x / t.rx, (z - t.z) / t.rz) - 1) * Math.min(t.rx, t.rz),
            t.cap,
          );
          if (y < 1.09) {
            const leg = Math.max(
              (Math.hypot((ax - l.x) / l.rx, (z - l.z) / l.rz) - 1) *
                Math.min(l.rx, l.rz),
              l.cap,
            );
            d = blend(d, leg, 0.025);
            d = blend(
              d,
              ellipsoidDistance(x, y - 0.935, z, 0.16 + female * 0.025, 0.14, 0.11),
              0.035,
            );
            if (y < 0.15)
              d = blend(
                d,
                ellipsoidDistance(
                  ax - 0.112,
                  y - 0.044,
                  z - 0.052,
                  0.044,
                  0.039,
                  0.112,
                ),
                0.025,
              );
          }
          if (y > 0.88 && y < 1.49) {
            const shoulder = 0.203 - female * 0.025;
            let arm = capsule(
              ax,
              y,
              z,
              shoulder,
              1.406,
              0.25 - female * 0.009,
              1.29,
              0.05,
              0.046,
            );
            arm = blend(
              arm,
              capsule(
                ax,
                y,
                z,
                0.25 - female * 0.009,
                1.29,
                0.292,
                1.175,
                0.046,
                0.039,
              ),
              0.012,
            );
            arm = blend(
              arm,
              capsule(ax, y, z, 0.292, 1.175, 0.321, 1.065, 0.039, 0.034),
              0.012,
            );
            arm = blend(
              arm,
              capsule(ax, y, z, 0.321, 1.065, 0.338, 0.965, 0.034, 0.024),
              0.012,
            );
            d = blend(d, arm, 0.035);
            d = blend(
              d,
              ellipsoidDistance(ax - 0.343, y - 0.932, z - 0.003, 0.026, 0.043, 0.018),
              0.012,
            );
          }
          if (y > 1.45) {
            d = blend(
              d,
              ellipsoidDistance(x, y - 1.516, z, 0.046, 0.085, 0.046),
              0.025,
            );
            const taper =
              0.79 + 0.21 * THREE.MathUtils.smoothstep(y, 1.565, 1.69);
            d = blend(
              d,
              ellipsoidDistance(x, y - 1.686, z + 0.002, 0.089 * taper, 0.125, 0.083),
              0.018,
            );
          }
          if (female > 0 && y > 1.24 && y < 1.4 && z > 0.035) {
            const chest = ellipsoidDistance(
              ax - 0.067,
              y - 1.327,
              z - 0.087,
              0.06,
              0.055,
              0.059 * female,
            );
            d = blend(d, chest, 0.025);
          }
          surface.field[iz * resolution * resolution + iy * resolution + ix] =
            -d;
        }
      }
    }
    surface.update();
    const geometry = new THREE.BufferGeometry(),
      count = surface.geometry.drawRange.count;
    for (const name of ["position", "normal"]) {
      const values = surface.geometry
        .getAttribute(name)
        .array.slice(0, count * 3);
      geometry.setAttribute(name, new THREE.BufferAttribute(values, 3));
    }
    geometry.scale(extent, extent, extent);
    geometry.translate(0, 0.9, 0);
    surface.geometry.dispose();
    material.dispose();
    cache.set(female, geometry);
    return geometry.clone();
  };

  const container = useRef<HTMLDivElement>(null),
    runtime = useRef<Runtime | null>(null);
  const catalogCallback = useRef(onCatalogReady);
  catalogCallback.current = onCatalogReady;
  const modelErrorCallback = useRef(onModelError);
  modelErrorCallback.current = onModelError;
  const [error, setError] = useState(false),
    [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!container.current) return;
    const element = container.current;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: !thumbnail,
        powerPreference: "high-performance",
      });
    } catch {
      setError(true);
      setLoading(false);
      return;
    }
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, thumbnail ? 1.25 : 2),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.enabled = !thumbnail;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.setAttribute(
      "aria-label",
      "3D fashion fitting preview. Drag to rotate; scroll or pinch to zoom.",
    );
    renderer.domElement.setAttribute("role", "img");
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(32, 1, 0.05, 30);
    camera.position.set(0.1, 1.13, 3.95);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.02, 0);
    controls.enablePan = false;
    controls.minDistance = 2;
    controls.maxDistance = 5.8;
    controls.minPolarAngle = Math.PI * 0.25;
    controls.maxPolarAngle = Math.PI * 0.68;
    controls.enabled = !thumbnail;
    controls.update();
    const pmrem = new THREE.PMREMGenerator(renderer),
      room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, 0.04);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.65;
    room.dispose();
    pmrem.dispose();
    scene.add(new THREE.HemisphereLight("#ffffff", "#b4b1ac", 0.9));
    const key = new THREE.DirectionalLight("#fff8ef", 2.2);
    key.position.set(-2, 5, 3);
    key.target.position.y = 1;
    key.castShadow = !thumbnail;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -1.3;
    key.shadow.camera.right = 1.3;
    key.shadow.camera.top = 1.7;
    key.shadow.camera.bottom = -1.7;
    key.shadow.normalBias = 0.008;
    key.shadow.bias = -0.0003;
    key.shadow.radius = 4;
    scene.add(key, key.target);
    const rim = new THREE.DirectionalLight("#f5f6ff", 1.5);
    rim.position.set(2, 2.5, -2);
    scene.add(rim);
    const fill = new THREE.DirectionalLight("#ffffff", 0.55);
    fill.position.set(2, 1.5, 3);
    scene.add(fill);
    // A transparent floor keeps the contact shadow in PNGs without baking in a background.
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 80),
      new THREE.ShadowMaterial({ opacity: 0.17 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.012;
    floor.receiveShadow = true;
    scene.add(floor);
    const fabrics = Object.fromEntries(
      (["cotton", "knit", "denim", "leather", "hair"] as const).map((kind) => [
        kind,
        fabricTexture(kind),
      ]),
    ) as Fabrics;
    const model = new THREE.Group();
    scene.add(model);
    let frame = 0,
      catalogTimer = 0,
      disposed = false;
    const invalidate = () => {
      if (disposed || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        renderer.render(scene, camera);
      });
    };
    controls.addEventListener("change", invalidate);
    const resize = () => {
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      // Keep a full body in frame on narrower studio panels.
      camera.fov = width / height < 0.66 ? 38 : 32;
      camera.updateProjectionMatrix();
      invalidate();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    const contextLost = (event: Event) => {
      event.preventDefault();
      setError(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", contextLost);
    runtime.current = {
      renderer,
      scene,
      model,
      controls,
      camera,
      fabrics,
      invalidate,
    };
    if (!thumbnail && catalogCallback.current)
      catalogTimer = window.setTimeout(() => {
        if (!disposed) {
          catalogCallback.current?.(
            renderCatalog(renderer, environment.texture, fabrics, catalogItems),
          );
          invalidate();
        }
      }, 150);
    setLoading(false);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(catalogTimer);
      observer.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", contextLost);
      model.children.forEach(disposeObject);
      model.clear();
      disposeObject(scene);
      Object.values(fabrics).forEach((texture) => texture.dispose());
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      runtime.current = null;
    };
  }, [thumbnail, catalogItems]);

  useEffect(() => {
    const current = runtime.current;
    if (!current) return;
    if (modelSource) return;
    current.model.children.forEach(disposeObject);
    current.model.clear();
    current.model.add(makeMannequin(character, current.fabrics));
    setLoading(false);
    current.invalidate();
  }, [character, modelSource, thumbnail, catalogItems]);

  useEffect(() => {
    const current = runtime.current;
    if (!current || !modelSource) return;
    let cancelled = false;
    setLoading(true);
    current.model.children.forEach(disposeObject);
    current.model.clear();
    current.invalidate();
    const manager = new THREE.LoadingManager();
    manager.setURLModifier((url) => {
      if (url.startsWith("blob:") || url.startsWith("data:")) return url;
      throw new Error("External model resources are not supported");
    });
    const loader = new GLTFLoader(manager);
    loader
      .parseAsync(modelSource.data, "")
      .then((gltf) => {
        const root = gltf.scene;
        root.userData.imported = true;
        if (cancelled) {
          disposeObject(root);
          return;
        }
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root),
          size = box.getSize(new THREE.Vector3()),
          center = box.getCenter(new THREE.Vector3());
        if (!Number.isFinite(size.y) || size.y <= 0) {
          disposeObject(root);
          throw new Error("Model has no visible geometry");
        }
        const scale = 1.8 / size.y;
        root.scale.multiplyScalar(scale);
        root.position
          .multiplyScalar(scale)
          .sub(
            new THREE.Vector3(center.x, box.min.y, center.z).multiplyScalar(
              scale,
            ),
          );
        root.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        current.model.add(root);
        setLoading(false);
        current.invalidate();
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
        modelErrorCallback.current?.(
          "Couldn’t open this model. Use a self-contained, uncompressed .glb file with embedded textures.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [modelSource, thumbnail, catalogItems]);

  useEffect(() => {
    const current = runtime.current;
    if (!current) return;
    current.model.rotation.y = rotation;
    current.invalidate();
  }, [rotation, thumbnail, catalogItems]);

  useEffect(() => {
    const current = runtime.current;
    if (!current) return;
    const { height, distance, rise, min } = framing[view];
    current.controls.minDistance = min;
    current.controls.maxDistance = 5.8;
    current.camera.position.set(0, height + rise, distance);
    current.controls.target.set(0, height, 0);
    current.controls.update();
    current.invalidate();
  }, [view, resetCamera, thumbnail, catalogItems]);

  return {
    error,

    loading,

    container,
  };
}
