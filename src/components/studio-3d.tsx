"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { Character, Garment, clothes, garment } from "@/lib/character";

type Ring = { y: number; rx: number; rz: number; x?: number; z?: number };
type Fabrics = Record<"cotton" | "knit" | "denim" | "leather" | "hair", THREE.CanvasTexture>;
type Runtime = { renderer: THREE.WebGLRenderer; scene: THREE.Scene; model: THREE.Group; controls: OrbitControls; camera: THREE.PerspectiveCamera; fabrics: Fabrics; invalidate: () => void };

// Continuous elliptical surfaces, rather than stacked primitive body parts.
// Garments use the same body profiles with extra ease so every size stays fitted.
function loft(profile: Ring[], folds = 0, closed = false) {
  const center = new THREE.CatmullRomCurve3(profile.map(p => new THREE.Vector3(p.x ?? 0, p.y, p.z ?? 0)));
  const radii = new THREE.CatmullRomCurve3(profile.map(p => new THREE.Vector3(p.rx, p.rz, 0)));
  const rows = Math.max(24, profile.length * 7), columns = 64;
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const t = row / rows, c = center.getPoint(t), r = radii.getPoint(t);
    for (let column = 0; column <= columns; column++) {
      const u = column / columns, angle = u * Math.PI * 2;
      const wrinkle = folds * (Math.sin(angle * 12 + t * 8) * .55 + Math.sin(angle * 21 - t * 15) * .25) * Math.sin(t * Math.PI);
      positions.push(c.x + (Math.max(.0005, r.x) + wrinkle) * Math.cos(angle), c.y, c.z + (Math.max(.0005, r.y) + wrinkle) * Math.sin(angle));
      uvs.push(u, t);
      if (row < rows && column < columns) {
        const a = row * (columns + 1) + column, b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  if (closed) {
    for (const row of [0, rows]) {
      const offset = row * (columns + 1);
      for (let c = 1; c < columns - 1; c++) indices.push(offset, offset + c + (row === 0 ? 1 : 0), offset + c + (row === 0 ? 0 : 1));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

function mesh(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, position?: [number, number, number]) {
  const object = new THREE.Mesh(geometry, material); object.castShadow = true; object.receiveShadow = true;
  if (position) object.position.set(...position);
  group.add(object); return object;
}
function ellipsoid(group: THREE.Group, material: THREE.Material, position: [number, number, number], scale: [number, number, number]) {
  const object = mesh(group, new THREE.SphereGeometry(1, 40, 32), material, position); object.scale.set(...scale); return object;
}
function line(group: THREE.Group, points: THREE.Vector3[], material: THREE.Material, radius = .0012, closed = false) {
  return mesh(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), Math.max(24, points.length * 3), radius, 6, closed), material);
}
function ringLine(group: THREE.Group, y: number, rx: number, rz: number, material: THREE.Material, z = 0, x = 0, radius = .0015) {
  return line(group, Array.from({ length: 64 }, (_, i) => { const a = i / 64 * Math.PI * 2; return new THREE.Vector3(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz); }), material, radius, true);
}
function fabricTexture(kind: keyof Fabrics) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d")!; const image = context.createImageData(256, 256);
  let seed = 3127;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const noise = (seed / 4294967296 - .5) * 25;
    let value = 180 + noise;
    if (kind === "cotton") value += Math.sin(x * Math.PI) * 14 + (x % 3 === 0 ? -28 : 5) + (y % 3 === 0 ? -24 : 5);
    if (kind === "denim") value += ((x + y * 2) % 7 < 3 ? 30 : -30) + (x % 2 ? 10 : -10);
    if (kind === "knit") value += Math.cos((x + Math.sin(y / 4) * 4) / 2) * 42 + Math.cos(y / 4) * 20;
    if (kind === "leather") value += Math.sin(x * .7 + Math.cos(y)) * 9;
    if (kind === "hair") value += Math.sin(x * 2 + Math.sin(y / 30)) * 45;
    const i = (y * 256 + x) * 4;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = Math.max(0, Math.min(255, value)); image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas); texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(kind === "hair" ? 4 : 8, kind === "hair" ? 1 : 10); texture.anisotropy = 4;
  return texture;
}
function clothMaterial(item: Garment, fabrics: Fabrics) {
  const kind = item.style === "sweater" ? "knit" : item.id === "jeans" ? "denim" : item.style === "boots" ? "leather" : "cotton";
  return new THREE.MeshStandardMaterial({ color: item.color, roughness: kind === "leather" ? .48 : .91, bumpMap: fabrics[kind], bumpScale: kind === "knit" ? .0018 : .00065, side: THREE.DoubleSide });
}
function torso(female: number, ease = 0): Ring[] {
  return [
    { y: .927, rx: .169 + female * .022 + ease, rz: .103 + ease },
    { y: 1.015, rx: .149 + female * .012 + ease, rz: .102 + ease },
    { y: 1.115, rx: .142 - female * .009 + ease, rz: .099 + ease },
    { y: 1.235, rx: .166 + ease, rz: .11 + female * .009 + ease, z: .005 },
    { y: 1.345, rx: .193 - female * .008 + ease, rz: .113 + female * .016 + ease, z: .007 },
    { y: 1.425, rx: .218 - female * .024 + ease, rz: .091 + ease },
    { y: 1.458, rx: .18 - female * .019 + ease, rz: .082 + ease },
    { y: 1.491, rx: .065 + ease * .4, rz: .061 + ease * .4 },
  ];
}

function makeTop(item: Garment, female: number, fabrics: Fabrics) {
  const group = new THREE.Group(), material = clothMaterial(item, fabrics);
  const ease = item.style === "tee" ? .025 : .034;
  const profile = torso(female, ease);
  mesh(group, loft(profile, item.style === "tee" ? .0015 : .003), material);
  const trim = material.clone(); trim.color.multiplyScalar(.9);
  ringLine(group, .939, profile[0].rx + .001, profile[0].rz + .001, trim, 0, 0, .003);
  ringLine(group, 1.489, .071 + ease * .4, .066 + ease * .4, trim, 0, 0, item.style === "sweater" ? .006 : .004);
  for (const side of [-1, 1]) {
    const short = item.style === "tee", shoulder = .208 - female * .02;
    const sleeve: Ring[] = [
      { y: short ? 1.247 : .969, rx: short ? .061 : .038, rz: short ? .064 : .041, x: side * (short ? .268 : .335) },
      ...(!short ? [{ y: 1.1, rx: .05, rz: .05, x: side * .311 }, { y: 1.24, rx: .058, rz: .059, x: side * .273 }] : []),
      { y: 1.35, rx: .065, rz: .075, x: side * .243 },
      { y: 1.423, rx: .056, rz: .077, x: side * shoulder },
      { y: 1.447, rx: .018, rz: .037, x: side * (shoulder - .025) },
    ];
    mesh(group, loft(sleeve, .0025, true), material);
    ringLine(group, sleeve[0].y + .007, sleeve[0].rx + .001, sleeve[0].rz + .001, trim, 0, sleeve[0].x, short ? .002 : .004);
  }
  if (item.style === "hoodie") {
    const hood = mesh(group, new THREE.TorusGeometry(.097, .035, 16, 56, Math.PI * 1.5), material, [0, 1.45, -.064]); hood.rotation.x = Math.PI / 2; hood.rotation.z = Math.PI * .75;
    const string = new THREE.MeshStandardMaterial({ color: "#ddd6c7", roughness: .8 });
    for (const side of [-1, 1]) line(group, [new THREE.Vector3(side * .048, 1.465, .075), new THREE.Vector3(side * .058, 1.37, .146), new THREE.Vector3(side * .053, 1.29, .146)], string, .0025);
    const pocket = mesh(group, new THREE.PlaneGeometry(.18, .105, 12, 6), material, [0, 1.07, .128]);
    pocket.rotation.x = -.04;
    line(group, [new THREE.Vector3(-.09, 1.02, .133), new THREE.Vector3(-.08, 1.105, .133), new THREE.Vector3(.08, 1.105, .133), new THREE.Vector3(.09, 1.02, .133)], trim, .0015);
  }
  return group;
}

function makeBottom(item: Garment, female: number, fabrics: Fabrics) {
  const group = new THREE.Group(), material = clothMaterial(item, fabrics);
  const hip = .169 + female * .022;
  const stitch = new THREE.MeshStandardMaterial({ color: item.id === "jeans" ? "#a99d7d" : new THREE.Color(item.color).multiplyScalar(.76), roughness: .95 });
  if (item.style === "skirt") {
    const geometry = loft([{ y: .52, rx: .29, rz: .2 }, { y: .7, rx: .245, rz: .17 }, { y: .88, rx: hip + .02, rz: .13 }, { y: .99, rx: .17, rz: .112 }]);
    const positions = geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), z = positions.getZ(i), y = positions.getY(i);
      const a = Math.atan2(z / .15, x / .23), amount = .008 * Math.sin(a * 24) * Math.min(1, (.99 - y) * 8);
      positions.setXYZ(i, x + Math.cos(a) * amount, y, z + Math.sin(a) * amount);
    }
    geometry.computeVertexNormals(); mesh(group, geometry, material);
    ringLine(group, .525, .291, .201, stitch);
  } else {
    const short = item.style === "shorts";
    const legs: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const offset = .093 + female * .005;
      const profile: Ring[] = [
        { y: short ? .62 : .115, rx: short ? .087 : .061, rz: short ? .085 : .065, x: side * (short ? .106 : .112) },
        ...(!short ? [{ y: .29, rx: .066, rz: .071, x: side * .108, z: -.012 }, { y: .48, rx: .072, rz: .071, x: side * .104, z: .009 }, { y: .63, rx: .087, rz: .084, x: side * .101 }] : []),
        { y: .79, rx: .092 + female * .008, rz: .108, x: side * offset },
        { y: .88, rx: .091 + female * .008, rz: .116, x: side * offset },
        { y: .99, rx: .085, rz: .115, x: side * .085 },
      ];
      const leg = loft(profile, short ? .0005 : .0012);
      const positions = leg.getAttribute("position"), uv = leg.getAttribute("uv"), index = leg.getIndex()!;
      // Join both trouser legs into a single waist instead of overlapping a
      // separate pelvis. The inner faces stop at the crotch, leaving no seam slab.
      for (let i = 0; i < positions.count; i++) {
        const y = positions.getY(i), angle = uv.getX(i) * Math.PI * 2;
        const blend = THREE.MathUtils.smoothstep(y, .73, .88);
        const waistBlend = THREE.MathUtils.smoothstep(y, .88, .99);
        const width = THREE.MathUtils.lerp(hip + .01, .17, waistBlend);
        const targetX = side * width * Math.max(0, side * Math.cos(angle));
        positions.setX(i, THREE.MathUtils.lerp(positions.getX(i), targetX, blend));
      }
      const keep: number[] = [];
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
        const angle = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3 * Math.PI * 2;
        if ((positions.getY(a) + positions.getY(b) + positions.getY(c)) / 3 < .879 || side * Math.cos(angle) > 0) keep.push(a, b, c);
      }
      leg.setIndex(keep); legs.push(leg);
      ringLine(group, profile[0].y + .009, profile[0].rx + .0005, profile[0].rz + .0005, stitch, 0, profile[0].x);
      line(group, profile.map(p => new THREE.Vector3(p.y >= .88 ? side * (p.y >= .98 ? .17 : hip + .01) : (p.x ?? 0) + side * p.rx, p.y, p.z ?? 0)), stitch, .0007);
      line(group, [new THREE.Vector3(side * .095, .968, .109), new THREE.Vector3(side * .11, .91, .119), new THREE.Vector3(side * .158, .894, .082)], stitch, .0011);
      // Back patch pocket, with a subtle raised edge.
      line(group, [new THREE.Vector3(side * .049, .929, -.125), new THREE.Vector3(side * .137, .928, -.103), new THREE.Vector3(side * .13, .843, -.116), new THREE.Vector3(side * .085, .828, -.132), new THREE.Vector3(side * .046, .85, -.131)], stitch, .001, true);
    }
    const merged = mergeGeometries(legs), joined = mergeVertices(merged, .0001); joined.computeVertexNormals();
    mesh(group, joined, material); merged.dispose(); legs.forEach(leg => leg.dispose());
  }
  ringLine(group, .982, .171, .116, stitch, 0, 0, .002);
  line(group, [new THREE.Vector3(.01, .978, .118), new THREE.Vector3(.01, .91, .136), new THREE.Vector3(0, .875, .136)], stitch, .001);
  ellipsoid(group, new THREE.MeshStandardMaterial({ color: "#aaa18e", metalness: .7, roughness: .35 }), [0, .975, .119], [.005, .005, .002]);
  return group;
}

function makeShoes(item: Garment, fabrics: Fabrics) {
  const group = new THREE.Group(), material = clothMaterial(item, fabrics);
  const sole = new THREE.MeshStandardMaterial({ color: item.style === "boots" ? "#342e28" : "#e3e0d6", roughness: .82 });
  const laces = new THREE.MeshStandardMaterial({ color: item.style === "boots" ? "#a18762" : "#e5e0d6", roughness: .95 });
  for (const side of [-1, 1]) {
    const x = side * .112;
    ellipsoid(group, sole, [x, .035, .043], [.069, .026, .144]);
    const upper = loft([
      { y: .047, rx: .065, rz: .131, x, z: .045 },
      { y: .075, rx: .064, rz: .129, x, z: .045 },
      { y: .105, rx: .056, rz: .092, x, z: .016 },
      { y: .135, rx: .046, rz: .053, x, z: -.012 },
      { y: item.style === "boots" ? .255 : .15, rx: .043, rz: .047, x, z: -.014 },
    ], 0, true);
    mesh(group, upper, material);
    for (let i = 0; i < (item.style === "boots" ? 7 : 4); i++) {
      const y = .104 + i * .016, z = .074 - i * .012;
      line(group, [new THREE.Vector3(x - .028, y, z), new THREE.Vector3(x, y + .003, z + .006), new THREE.Vector3(x + .028, y + .004, z - .003)], laces, .0018);
    }
    ringLine(group, .059, .065, .133, sole, .045, x, .0013);
  }
  return group;
}

function makeAccessory(item: Garment) {
  const group = new THREE.Group(), material = new THREE.MeshStandardMaterial({ color: item.color, metalness: .8, roughness: .25 });
  if (item.style === "glasses") {
    for (const side of [-1, 1]) {
      mesh(group, new THREE.TorusGeometry(.033, .0021, 10, 48), material, [side * .045, 1.672, .102]);
      line(group, [new THREE.Vector3(side * .078, 1.68, .102), new THREE.Vector3(side * .098, 1.68, .015), new THREE.Vector3(side * .094, 1.665, -.02)], material, .0017);
    }
    line(group, [new THREE.Vector3(-.012, 1.677, .105), new THREE.Vector3(0, 1.683, .11), new THREE.Vector3(.012, 1.677, .105)], material, .0017);
  }
  if (item.style === "necklace") {
    line(group, [new THREE.Vector3(-.065, 1.483, .031), new THREE.Vector3(-.07, 1.432, .099), new THREE.Vector3(0, 1.34, .155), new THREE.Vector3(.07, 1.432, .099), new THREE.Vector3(.065, 1.483, .031), new THREE.Vector3(0, 1.484, -.069)], material, .0015, true);
    const pendant = mesh(group, new THREE.OctahedronGeometry(.01), material, [0, 1.328, .157]); pendant.scale.set(.7, 1.3, .3);
  }
  return group;
}

function makeHair(character: Character, fabrics: Fabrics) {
  const group = new THREE.Group();
  const material = new THREE.MeshPhysicalMaterial({ color: character.hair, roughness: .42, sheen: .65, sheenColor: new THREE.Color(character.hair).lerp(new THREE.Color("#c9b39b"), .3), bumpMap: fabrics.hair, bumpScale: .0012 });
  // Hairline recedes above the blank face; the back extends for bob/long styles.
  const geometry = new THREE.SphereGeometry(1, 64, 40, 0, Math.PI * 2, 0, Math.PI * .72);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const front = THREE.MathUtils.smoothstep(z, -.3, .5);
    const bottom = THREE.MathUtils.smoothstep(-y, -.2, .6);
    position.setXYZ(i, x * .108, y * .137 + 1.691 + bottom * front * .075, z * .104 - .008);
  }
  geometry.computeVertexNormals(); mesh(group, geometry, material);
  if (character.hairstyle === "Bob" || character.hairstyle === "Long") {
    const long = character.hairstyle === "Long";
    const curtain = loft([{ y: long ? 1.25 : 1.52, rx: long ? .139 : .12, rz: .088, z: -.019 }, { y: 1.59, rx: .115, rz: .105, z: -.009 }, { y: 1.72, rx: .105, rz: .1, z: -.008 }], .001);
    const indices = curtain.getIndex()!, positions = curtain.getAttribute("position"), keep: number[] = [];
    for (let i = 0; i < indices.count; i += 3) {
      const a = indices.getX(i), b = indices.getX(i + 1), c = indices.getX(i + 2);
      const x = (positions.getX(a) + positions.getX(b) + positions.getX(c)) / 3;
      const z = (positions.getZ(a) + positions.getZ(b) + positions.getZ(c)) / 3;
      if (z < .012 || Math.abs(x) > .092) keep.push(a, b, c);
    }
    curtain.setIndex(keep); curtain.computeVertexNormals(); material.side = THREE.DoubleSide; mesh(group, curtain, material);
    const strand = material.clone(); strand.color.multiplyScalar(.85);
    for (let i = 0; i < 28; i++) {
      const a = Math.PI * (1.04 + i / 27 * .91);
      line(group, [new THREE.Vector3(Math.cos(a) * .104, 1.73, Math.sin(a) * .098 - .008), new THREE.Vector3(Math.cos(a) * .116, 1.6, Math.sin(a) * .106 - .009), new THREE.Vector3(Math.cos(a) * (long ? .139 : .121), long ? 1.26 : 1.525, Math.sin(a) * .09 - .019)], strand, .00065);
    }
  }
  if (character.hairstyle === "Curly") {
    for (let i = 0; i < 70; i++) {
      const a = i * 2.39996, y = 1 - i / 70 * 1.05, r = Math.sqrt(1 - y * y);
      const z = Math.sin(a) * r;
      if (z > .4 && y < .25) continue;
      ellipsoid(group, material, [Math.cos(a) * r * .108, 1.695 + y * .14, z * .108 - .008], [.019, .02, .018]);
    }
  }
  return group;
}

function makeCharacter(character: Character, fabrics: Fabrics) {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const female = character.gender === "Female" ? 1 : character.gender === "Male" ? 0 : .5;
  body.scale.set(.86 + character.size / 270, 1, .88 + character.size / 330);
  const skin = new THREE.MeshPhysicalMaterial({ color: character.skin, roughness: .59, metalness: 0, clearcoat: .08, clearcoatRoughness: .65 });
  const bottomStyle = garment(character.outfit.Bottoms).style;
  // Mask skin hidden by garments, as in a dressed-avatar pipeline. This avoids
  // thigh poke-through where a fitted trouser silhouette joins at the crotch.
  for (const side of [-1, 1]) {
    if (bottomStyle !== "pants") mesh(body, loft([
      { y: .1, rx: .038, rz: .044, x: side * .112 },
      { y: .27, rx: .053, rz: .065, x: side * .108, z: -.014 },
      { y: .44, rx: .057, rz: .057, x: side * .104, z: .008 },
      { y: .53, rx: .064, rz: .063, x: side * .101, z: .012 },
      { y: bottomStyle === "shorts" ? .64 : .7, rx: .077 + female * .007, rz: .087, x: side * .096 },
      ...(bottomStyle === "skirt" ? [{ y: .86, rx: .085 + female * .008, rz: .103, x: side * (.087 + female * .008) }] : []),
    ], 0, true), skin);
    mesh(body, loft([
      { y: .92, rx: .026, rz: .025, x: side * .34 },
      { y: 1.04, rx: .036, rz: .037, x: side * .322 },
      { y: 1.17, rx: .044, rz: .044, x: side * .294 },
      { y: 1.3, rx: .05, rz: .057, x: side * .257 },
      { y: 1.406, rx: .055, rz: .065, x: side * (.216 - female * .015) },
    ], 0, true), skin);
    const palm = ellipsoid(body, skin, [side * .345, .874, .003], [.032, .054, .021]); palm.rotation.z = side * .12;
    for (let finger = 0; finger < 4; finger++) {
      const x = side * (.323 + finger * .013), length = [.047, .059, .055, .042][finger];
      const digit = ellipsoid(body, skin, [x, .837 - length / 2, .008], [.007, length / 2 + .008, .0075]); digit.rotation.z = side * (finger - 1.5) * .045;
    }
    const thumb = ellipsoid(body, skin, [side * .31, .866, .017], [.011, .032, .01]); thumb.rotation.z = -side * .5;
  }
  mesh(group, loft([{ y: 1.461, rx: .064, rz: .06 }, { y: 1.526, rx: .052, rz: .051 }, { y: 1.583, rx: .054, rz: .054 }], 0, true), skin);
  // Deliberately featureless: no eyes, nose, mouth, ears, or facial textures.
  mesh(group, loft([
    { y: 1.554, rx: .028, rz: .035, z: .012 },
    { y: 1.584, rx: .061, rz: .06, z: .01 },
    { y: 1.645, rx: .089, rz: .083, z: .006 },
    { y: 1.712, rx: .096, rz: .087 },
    { y: 1.772, rx: .075, rz: .074, z: -.008 },
    { y: 1.806, rx: .025, rz: .028, z: -.013 },
    { y: 1.809, rx: .001, rz: .001, z: -.013 },
  ], 0, true), skin);
  body.add(makeTop(garment(character.outfit.Tops), female, fabrics));
  body.add(makeBottom(garment(character.outfit.Bottoms), female, fabrics));
  body.add(makeShoes(garment(character.outfit.Shoes), fabrics));
  group.add(makeAccessory(garment(character.outfit.Accessories)));
  group.add(makeHair(character, fabrics));
  return group;
}

function disposeObject(object: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  object.traverse(child => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      for (const material of Array.isArray(child.material) ? child.material : [child.material]) materials.add(material);
    }
  });
  materials.forEach(material => material.dispose());
}

// Catalog images are rendered from the exact same 3D garments as the mannequin.
function renderCatalog(renderer: THREE.WebGLRenderer, environment: THREE.Texture, fabrics: Fabrics) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#f0f1eb"); scene.environment = environment;
  scene.environmentIntensity = .45;
  scene.add(new THREE.HemisphereLight("#fffaf3", "#9da58f", 1.3));
  const key = new THREE.DirectionalLight("#fff7e9", 2.7); key.position.set(-2, 3, 4); scene.add(key);
  const camera = new THREE.PerspectiveCamera(32, 1.3, .01, 30);
  const result: Record<string, string> = {};
  const previousSize = renderer.getSize(new THREE.Vector2()), previousRatio = renderer.getPixelRatio();
  // Render to the display framebuffer so catalog images receive the same
  // tone mapping and sRGB conversion as the live scene.
  renderer.setPixelRatio(1); renderer.setSize(312, 240, false);
  try {
    for (const item of clothes) {
      if (item.style === "none") continue;
      const model = item.category === "Tops" ? makeTop(item, .5, fabrics) : item.category === "Bottoms" ? makeBottom(item, .5, fabrics) : item.category === "Shoes" ? makeShoes(item, fabrics) : makeAccessory(item);
      const box = new THREE.Box3().setFromObject(model), center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
      model.position.sub(center); model.rotation.y = -.27; scene.add(model);
      const distance = Math.max(size.y, size.x / 1.3) / (2 * Math.tan(THREE.MathUtils.degToRad(16))) * 1.3;
      camera.position.set(0, distance * .1, distance); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
      renderer.render(scene, camera); result[item.id] = renderer.domElement.toDataURL("image/png");
      scene.remove(model); disposeObject(model);
    }
  } finally { renderer.setPixelRatio(previousRatio); renderer.setSize(previousSize.x, previousSize.y, false); }
  return result;
}

type Props = { character: Character; rotation: number; thumbnail?: boolean; onCatalogReady?: (images: Record<string, string>) => void };
export default function Studio3D({ character, rotation, thumbnail = false, onCatalogReady }: Props) {
  const container = useRef<HTMLDivElement>(null), runtime = useRef<Runtime | null>(null);
  const catalogCallback = useRef(onCatalogReady); catalogCallback.current = onCatalogReady;
  const [error, setError] = useState(false), [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!container.current) return;
    const element = container.current;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !thumbnail, powerPreference: "high-performance" }); }
    catch { setError(true); setLoading(false); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, thumbnail ? 1.25 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !thumbnail; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute("aria-label", "Faceless 3D character. Drag to rotate; scroll or pinch to zoom.");
    renderer.domElement.setAttribute("role", "img"); element.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .05, 30);
    camera.position.set(.1, 1.03, 3.95);
    const controls = new OrbitControls(camera, renderer.domElement); controls.target.set(0, .92, 0); controls.enablePan = false;
    controls.minDistance = 2; controls.maxDistance = 5.8; controls.minPolarAngle = Math.PI * .25; controls.maxPolarAngle = Math.PI * .68;
    controls.enabled = !thumbnail; controls.update();
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, .04); scene.environment = environment.texture; scene.environmentIntensity = .55; room.dispose(); pmrem.dispose();
    scene.add(new THREE.HemisphereLight("#fff5e7", "#8e9c86", 1.6));
    const key = new THREE.DirectionalLight("#fff4e6", 2.7); key.position.set(-2.5, 4, 3); key.castShadow = !thumbnail;
    key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -1.3; key.shadow.camera.right = 1.3; key.shadow.camera.top = 2.4; key.shadow.camera.bottom = -.2;
    key.shadow.normalBias = .015; key.shadow.bias = -.0003; key.shadow.radius = 4; scene.add(key);
    const rim = new THREE.DirectionalLight("#e7f0ff", 1.4); rim.position.set(2, 2.5, -2); scene.add(rim);
    const fill = new THREE.DirectionalLight("#fff8f1", .8); fill.position.set(2, 1.5, 3); scene.add(fill);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.8, 80), new THREE.ShadowMaterial({ opacity: .17 })); floor.rotation.x = -Math.PI / 2; floor.position.y = .006; floor.receiveShadow = true; scene.add(floor);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(.48, .49, .027, 96), new THREE.MeshStandardMaterial({ color: "#d7dfcc", roughness: .65 })); plinth.position.y = -.014; plinth.receiveShadow = true; scene.add(plinth);
    const fabrics = Object.fromEntries((["cotton", "knit", "denim", "leather", "hair"] as const).map(kind => [kind, fabricTexture(kind)])) as Fabrics;
    const model = new THREE.Group(); scene.add(model);
    let frame = 0, catalogTimer = 0, disposed = false;
    const invalidate = () => { if (disposed || frame) return; frame = requestAnimationFrame(() => { frame = 0; renderer.render(scene, camera); }); };
    controls.addEventListener("change", invalidate);
    const resize = () => {
      const { width, height } = element.getBoundingClientRect(); if (!width || !height) return;
      renderer.setSize(width, height); camera.aspect = width / height;
      // Keep a full body in frame on narrower studio panels.
      camera.fov = width / height < .66 ? 38 : 32; camera.updateProjectionMatrix(); invalidate();
    };
    const observer = new ResizeObserver(resize); observer.observe(element); resize();
    const contextLost = (event: Event) => { event.preventDefault(); setError(true); };
    renderer.domElement.addEventListener("webglcontextlost", contextLost);
    runtime.current = { renderer, scene, model, controls, camera, fabrics, invalidate };
    if (!thumbnail && catalogCallback.current) catalogTimer = window.setTimeout(() => { if (!disposed) { catalogCallback.current?.(renderCatalog(renderer, environment.texture, fabrics)); invalidate(); } }, 150);
    setLoading(false);
    return () => {
      disposed = true; cancelAnimationFrame(frame); clearTimeout(catalogTimer); observer.disconnect(); controls.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", contextLost); disposeObject(scene); Object.values(fabrics).forEach(texture => texture.dispose());
      environment.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); runtime.current = null;
    };
  }, [thumbnail]);

  useEffect(() => {
    const current = runtime.current; if (!current) return;
    current.model.children.forEach(disposeObject); current.model.clear();
    current.model.add(makeCharacter(character, current.fabrics)); current.invalidate();
  }, [character, thumbnail]);

  useEffect(() => {
    const current = runtime.current; if (!current) return;
    current.model.rotation.y = rotation;
    // Button controls also reset any previous drag orbit for a predictable view.
    current.camera.position.set(.1, 1.03, 3.95); current.controls.target.set(0, .92, 0); current.controls.update(); current.invalidate();
  }, [rotation]);

  return <div className={`studio-3d ${thumbnail ? "studio-3d-thumbnail" : ""}`} ref={container}>
    {loading && !error && <div className="scene-loading"><span/>Preparing your 3D studio…</div>}
    {error && <div className="scene-error"><strong>3D preview unavailable</strong><p>Enable WebGL / hardware acceleration in your browser, then reload to see your mannequin.</p></div>}
  </div>;
}
