"use client";

import type {
  Category,
  Character,
  ModelSource,
  SavedCharacter,
} from "@/types/api.type";
import {
  hairs,
  initial,
  clothes,
  finishes,
  hairstyles,
  categories,
  finishForGender,
} from "@/components/character";
import { useEffect, useState } from "react";

export default function useHome() {
  const [zoom, setZoom] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [portrait, setPortrait] = useState(false);
  const [tab, setTab] = useState("Create a character");
  const [saved, setSaved] = useState<SavedCharacter[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [category, setCategory] = useState<Category>("Tops");
  const [character, setCharacter] = useState<Character>(initial);
  const [catalog, setCatalog] = useState<Record<string, string>>({});
  const [modelSource, setModelSource] = useState<ModelSource | null>(null);

  const update = <K extends keyof Character>(key: K, value: Character[K]) =>
    setCharacter((current) => ({ ...current, [key]: value }));

  const randomize = () => {
    const pick = <T,>(items: T[]) =>
      items[Math.floor(Math.random() * items.length)];
    setModelSource(null);
    const gender = pick(["Female", "Male", "Non-binary"]);
    setCharacter((current) => ({
      ...current,
      gender,
      skin: finishForGender(gender),
      hair: pick(hairs),
      hairstyle: pick(hairstyles),
      size: Math.floor(Math.random() * 101),
      outfitVisible: true,
      outfit: Object.fromEntries(
        categories.map((c) => [
          c,
          pick(clothes.filter((item) => item.category === c)).id,
        ]),
      ) as Character["outfit"],
    }));
  };

  const capturePreview = () => {
    const canvas = document.querySelector<HTMLCanvasElement>(
      ".character-stage canvas",
    );
    if (!canvas) return undefined;
    const thumbnail = document.createElement("canvas");
    thumbnail.width = 240;
    thumbnail.height = 340;
    const context = thumbnail.getContext("2d");
    if (!context) return undefined;
    context.fillStyle = "#eef2fc";
    context.fillRect(0, 0, 240, 340);
    const scale = Math.min(240 / canvas.width, 340 / canvas.height),
      w = canvas.width * scale,
      h = canvas.height * scale;
    context.drawImage(canvas, (240 - w) / 2, (340 - h) / 2, w, h);
    return thumbnail.toDataURL("image/jpeg", 0.8);
  };

  const saveLook = () => {
    setSaved((current) => [
      ...current,
      { ...structuredClone(character), preview: capturePreview() },
    ]);
    setNotice(
      `${character.name || "Your character"}'s look saved to My characters`,
    );
  };

  const exportLook = () => {
    const canvas = document.querySelector<HTMLCanvasElement>(
      ".character-stage canvas",
    );
    if (!canvas) {
      setNotice("Wait for the 3D preview to finish loading, then try again.");
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        setNotice("Image export failed. Please try again.");
        return;
      }
      const url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = `${character.name || "character"}-closoli.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("3D character exported as a PNG image");
    }, "image/png");
  };

  const filtered = clothes.filter(
    (item) =>
      item.category === category &&
      item.name.toLowerCase().includes(search.toLowerCase()) &&
      (!onlyFavorites || favorites.includes(item.id)),
  );

  useEffect(() => {
    try {
      const data = localStorage.getItem("forma-looks");
      if (data) {
        const parsed: unknown = JSON.parse(data);
        if (Array.isArray(parsed))
          setSaved(
            parsed
              .filter(
                (look) =>
                  look &&
                  typeof look.name === "string" &&
                  look.outfit &&
                  categories.every((c) =>
                    clothes.some(
                      (item) =>
                        item.category === c && item.id === look.outfit[c],
                    ),
                  ),
              )
              .map((look) => ({
                ...look,
                skin: finishes.some((finish) => finish.color === look.skin)
                  ? look.skin
                  : finishForGender(look.gender),
                hair: hairs.includes(look.hair) ? look.hair : initial.hair,
                hairstyle: hairstyles.includes(look.hairstyle)
                  ? look.hairstyle
                  : initial.hairstyle,
              })),
          );
      }
    } catch {
      /* Start fresh when browser storage is unavailable. */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) {
      try {
        localStorage.setItem("forma-looks", JSON.stringify(saved));
      } catch {
        setNotice(
          "Browser storage is full. Export your character to keep a copy.",
        );
      }
    }
  }, [saved, ready]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (tab === "My characters") {
      setModelSource(null);
      setPortrait(false);
    }
  }, [tab]);

  useEffect(() => {
    if (!zoom) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setZoom(false);
    };
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", escape);
    };
  }, [zoom]);

  return {
    tab,
    zoom,
    saved,
    update,
    search,
    notice,
    setTab,
    setZoom,
    catalog,
    rotation,
    portrait,
    category,
    saveLook,
    filtered,
    setSaved,
    setSearch,
    setNotice,
    randomize,
    favorites,
    character,
    exportLook,
    setCatalog,
    setCategory,
    setPortrait,
    setRotation,
    modelSource,
    setCharacter,
    setFavorites,
    onlyFavorites,
    setModelSource,
    setOnlyFavorites,
  };
}
