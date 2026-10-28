export type Category = "Tops" | "Bottoms" | "Shoes" | "Accessories";
export type Garment = { id: string; name: string; category: Category; color: string; style: string; tag?: string };
export type Character = { name: string; gender: string; skin: string; hair: string; hairstyle: string; size: number; outfit: Record<Category, string> };

export const skins = ["#f4d1b4", "#e8b28d", "#cb9270", "#a86e4a", "#784c36", "#4c3026"];
export const hairs = ["#372821", "#171b21", "#79503a", "#c49551", "#d6c5a0", "#a94e36", "#9c85b5", "#db9eab"];
export const clothes: Garment[] = [
  { id: "tee-cream", name: "Everyday tee", category: "Tops", color: "#e5dfcf", style: "tee", tag: "ESSENTIAL" },
  { id: "tee-sage", name: "Sage essential", category: "Tops", color: "#8eaa8a", style: "tee" },
  { id: "sweater", name: "Sunday knit", category: "Tops", color: "#b8a0c8", style: "sweater", tag: "NEW" },
  { id: "hoodie", name: "Off-duty hoodie", category: "Tops", color: "#5f748a", style: "hoodie" },
  { id: "tee-dark", name: "Midnight tee", category: "Tops", color: "#343942", style: "tee" },
  { id: "sweater-clay", name: "Clay pullover", category: "Tops", color: "#bd8269", style: "sweater" },
  { id: "jeans", name: "Straight-leg denim", category: "Bottoms", color: "#647c99", style: "pants", tag: "ESSENTIAL" },
  { id: "pants-sand", name: "Weekend chinos", category: "Bottoms", color: "#c8b697", style: "pants" },
  { id: "pants-black", name: "City trousers", category: "Bottoms", color: "#3b3e47", style: "pants" },
  { id: "shorts", name: "Daybreak shorts", category: "Bottoms", color: "#8d9d83", style: "shorts" },
  { id: "skirt", name: "Pleated midi", category: "Bottoms", color: "#b29aad", style: "skirt", tag: "NEW" },
  { id: "sneakers", name: "Cloud sneakers", category: "Shoes", color: "#eee9de", style: "sneakers", tag: "ESSENTIAL" },
  { id: "sneakers-green", name: "Trail runners", category: "Shoes", color: "#78927c", style: "sneakers" },
  { id: "boots", name: "Everywhere boots", category: "Shoes", color: "#7d5542", style: "boots" },
  { id: "shoes-black", name: "Midnight low-tops", category: "Shoes", color: "#32363b", style: "sneakers" },
  { id: "none", name: "Keep it simple", category: "Accessories", color: "#c6c4bc", style: "none" },
  { id: "glasses", name: "The round frames", category: "Accessories", color: "#5c4232", style: "glasses", tag: "NEW" },
  { id: "necklace", name: "Little gold chain", category: "Accessories", color: "#c29b4c", style: "necklace" },
];
export const initial: Character = { name: "Alex", gender: "Female", skin: skins[1], hair: hairs[0], hairstyle: "Bob", size: 45, outfit: { Tops: "tee-cream", Bottoms: "jeans", Shoes: "sneakers", Accessories: "none" } };
export const categories: Category[] = ["Tops", "Bottoms", "Shoes", "Accessories"];
export const garment = (id: string) => clothes.find(item => item.id === id) ?? clothes[0];
