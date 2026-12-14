import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export type Category = "Tops" | "Bottoms" | "Shoes" | "Accessories";
export type StudioView = "full" | "upper" | "lower" | "footwear";

export type Garment = {
  id: string;
  name: string;
  category: Category;
  color: string;
  style: string;
  fabric?: "cotton" | "knit" | "denim" | "leather" | "satin" | "metallic";
  design?: "solstice" | "pintuck" | "atelier" | "turn-up";
  tag?: string;
};

export type Character = {
  name: string;
  skin: string;
  hair: string;
  size: number;
  gender: string;
  hairstyle: string;
  outfitVisible?: boolean;
  fabricOverride?: Garment["fabric"];
  outfit: Record<Category, string>;
};

export type ModelSource = { name: string; data: ArrayBuffer };

export type Section = {
  y: number;
  rx: number;
  rz: number;
  x?: number;
  z?: number;
};

export type SavedCharacter = Character & { preview?: string };

export type Ring = {
  y: number;
  rx: number;
  rz: number;
  x?: number;
  z?: number;
};

export type Fabrics = Record<
  "cotton" | "knit" | "denim" | "leather" | "hair",
  THREE.CanvasTexture
>;

export type Runtime = {
  fabrics: Fabrics;
  scene: THREE.Scene;
  model: THREE.Group;
  invalidate: () => void;
  controls: OrbitControls;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
};
