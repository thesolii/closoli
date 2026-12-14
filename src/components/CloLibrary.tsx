"use client";

import { ArrowLeft, ArrowRight, Pin, Shirt } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { initial, originals } from "@/components/character";
import type { Character, StudioView } from "@/types/api.type";
import styles from "./CloLibrary.module.css";

const Studio3D = dynamic(() => import("@/components/Studio3D"), {
  ssr: false,
  loading: () => <p className={styles.error} role="status">Loading 3D fitting…</p>,
});

const asset = (name: string, width: number) =>
  `https://cdn.clo3d.com/v1/Common/start-faster/${name}.webp?resize=1&w=${width}&f=webp`;

const garments = [
  { id: "dress", label: "dress", crop: "translate(-35%, -23.8%) scale(1.7)" },
  { id: "shirt", label: "shirt", crop: "translate(-60%, -31.2%) scale(2.2)" },
  { id: "jacket", label: "jacket", crop: "translate(-65%, -32.5%) scale(2.3)" },
  { id: "jeans", label: "jeans", crop: "translate(-32.5%, -59.8%) scale(1.65)" },
  { id: "skirt", label: "skirt", crop: "translate(-120%, -124.8%) scale(3.4)" },
  { id: "tshirt", label: "T-shirt", crop: "translate(-125%, -57.5%) scale(3.5)" },
] as const;

const fabrics = ["denim", "jersey", "silk"] as const;
const fabricMaterials = { denim: "denim", jersey: "knit", silk: "satin" } as const;
const trims = ["button", "topstitch", "zipper"] as const;
const accessories = [
  { id: "hat-01", label: "hat 01" },
  { id: "hat-03", label: "hat 03" },
  { id: "hat-04", label: "hat 04" },
  { id: "earrings", label: "earrings" },
  { id: "glasses", label: "glasses" },
  { id: "shoes", label: "shoes" },
] as const;

type Garment = (typeof garments)[number]["id"];
type Outfit = { dress: boolean; top: "shirt" | "jacket" | "tshirt"; bottom: "jeans" | "skirt" };

function Panel({ side, title = "Library", children }: { side: "left" | "right"; title?: string; children: ReactNode }) {
  return (
    <div className={`${styles.panel} ${styles[side]}`}>
      <div className={styles.panelTitle}>{title} <Pin size={16} fill="currentColor" aria-hidden="true" /></div>
      {children}
    </div>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.group} role="group" aria-label={label}>
      <h2>{label}</h2>
      <div className={styles.tiles}>{children}</div>
    </div>
  );
}

function Tile({ label, image, crop, selected, onClick }: {
  label: string; image: string; crop?: string; selected: boolean; onClick: () => void;
}) {
  return (
    <button type="button" className={styles.tile} aria-label={`Apply ${label}`} aria-pressed={selected} onClick={onClick}>
      <span className={`${styles.tileImage} ${crop ? styles.garment : ""}`}>
        <img alt="" src={asset(image, crop ? 420 : 160)} draggable={false} style={crop ? { "--crop": crop } as CSSProperties : undefined} />
      </span>
    </button>
  );
}

export default function CloLibrary() {
  const [collection, setCollection] = useState<"reference" | "originals">("reference");
  const [outfit, setOutfit] = useState<Outfit>({ dress: true, top: "shirt", bottom: "jeans" });
  const [fabric, setFabric] = useState<(typeof fabrics)[number]>("denim");
  const [detail, setDetail] = useState<{ image: string; label: string } | null>(null);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [originalLook, setOriginalLook] = useState({ top: "solstice-dress", bottom: "indigo-flare" });
  const [originalFabric, setOriginalFabric] = useState<(typeof fabrics)[number] | null>(null);
  const [featuredId, setFeaturedId] = useState("solstice-dress");
  const [originalImages, setOriginalImages] = useState<Record<string, string>>({});
  const [rotation, setRotation] = useState(0);
  const [view, setView] = useState<StudioView>("full");
  const isOriginal = collection === "originals";
  const featured = originals.find((item) => item.id === featuredId) ?? originals[0];
  const originalCharacter = useMemo<Character>(() => ({
    ...initial,
    fabricOverride: originalFabric ? fabricMaterials[originalFabric] : undefined,
    outfit: { ...initial.outfit, Tops: originalLook.top, Bottoms: originalLook.bottom, Shoes: "loafers" },
  }), [originalLook, originalFabric]);

  const applyGarment = (id: Garment) => {
    setDetail(null);
    setOutfit((current) => {
      if (id === "dress") return { ...current, dress: true };
      if (id === "jeans" || id === "skirt") return { ...current, dress: false, bottom: id };
      return { ...current, dress: false, top: id };
    });
  };

  const look = outfit.dress ? "dress" : `${outfit.top}-${outfit.bottom}`;
  const preview = detail?.image ?? `avatar-${look}-${fabric}`;
  const description = detail?.label ?? `CLO avatar in ${fabric}: ${look.replaceAll("-", " ")}`;

  return (
    <section className={`clo-library ${styles.library}`} aria-labelledby="library-title">
      <div className={styles.intro}>
        <h1 id="library-title">Start faster</h1>
        <p>{isOriginal ? "Explore six original pieces and style them in 3D." : "Build from 2,000+ official assets to jumpstart your design instantly."}</p>
        <div className={styles.collections} role="group" aria-label="Clothing collection">
          <button type="button" aria-pressed={!isOriginal} onClick={() => setCollection("reference")}>CLO reference</button>
          {/* <button type="button" aria-pressed={isOriginal} onClick={() => setCollection("originals")}>CLOSOLI originals</button> */}
        </div>
      </div>
      {isOriginal ? <div className={styles.layout}>
        <div className={`${styles.preview} ${styles.originalPreview}`} aria-label="Original outfit 3D preview">
          <Studio3D character={originalCharacter} rotation={rotation} view={view} catalogItems={originals}
            onCatalogReady={setOriginalImages} />
        </div>
        <Panel side="left">
          <Group label="Garments">
            {originals.map((item) => (
              <button key={item.id} type="button" className={`${styles.tile} ${styles.originalTile}`}
                aria-label={`Apply ${item.name}`}
                aria-pressed={originalLook.top === item.id || (originalLook.top !== "solstice-dress" && originalLook.bottom === item.id)}
                onClick={() => {
                  setFeaturedId(item.id);
                  setOriginalLook((current) => item.category === "Tops" ? { ...current, top: item.id } :
                    { top: current.top === "solstice-dress" ? "pintuck-shirt" : current.top, bottom: item.id });
                }}>
                <span className={`${styles.tileImage} ${styles.garment}`}>
                  {originalImages[item.id] ? <img src={originalImages[item.id]} alt="" draggable={false} /> : <Shirt size={22} aria-hidden="true" />}
                </span>
                <span>{item.name}</span>
              </button>
            ))}
          </Group>
          <Group label="Fabrics">
            {fabrics.map((item) => (
              <Tile key={item} label={`${item} fabric`} image={`fabric-${item}-icon`}
                selected={originalFabric === item} onClick={() => setOriginalFabric(item)} />
            ))}
          </Group>
        </Panel>
        <Panel side="right" title="CLOSOLI studio">
          <div className={styles.designDetails}>
            <p className={styles.designLabel}>ORIGINAL DESIGN</p>
            <h2>{featured.name}</h2>
            <p>{featured.description}</p>
            {originalFabric && <button type="button" className={styles.textButton} onClick={() => setOriginalFabric(null)}>Restore original fabrics</button>}
          </div>
          <div className={styles.previewControls} role="group" aria-label="3D preview controls">
            <button type="button" aria-label="Rotate outfit left" onClick={() => setRotation((value) => value - Math.PI / 4)}><ArrowLeft size={15} /></button>
            <select aria-label="Camera framing" value={view} onChange={(event) => setView(event.target.value as StudioView)}>
              <option value="full">Full body</option>
              <option value="upper">Upper body</option>
              <option value="lower">Lower body</option>
            </select>
            <button type="button" aria-label="Rotate outfit right" onClick={() => setRotation((value) => value + Math.PI / 4)}><ArrowRight size={15} /></button>
          </div>
        </Panel>
      </div> : <div className={styles.layout}>
        <div className={styles.preview}>
          <img
            key={preview}
            data-clo-avatar
            className={styles.avatar}
            src={asset(preview, 828)}
            alt={description}
            width={419}
            height={645}
            onError={() => setFailedImage(preview)}
            onLoad={() => setFailedImage((current) => current === preview ? null : current)}
            fetchPriority="high"
          />
          {failedImage === preview && <p className={styles.error} role="status">This preview couldn’t load.</p>}
        </div>
        <Panel side="left">
          <Group label="Garments">
            {garments.map(({ id, label, crop }) => (
              <Tile key={id} label={label} image={`avatar-${id}-white`} crop={crop}
                selected={!detail && (outfit.dress ? id === "dress" : id === outfit.top || id === outfit.bottom)}
                onClick={() => applyGarment(id)} />
            ))}
          </Group>
          <Group label="Fabrics">
            {fabrics.map((item) => (
              <Tile key={item} label={`${item} fabric`} image={`fabric-${item}-icon`}
                selected={!detail && fabric === item} onClick={() => { setDetail(null); setFabric(item); }} />
            ))}
          </Group>
        </Panel>
        <Panel side="right">
          <Group label="Trims">
            {trims.map((item) => (
              <Tile key={item} label={`${item} trim`} image={`trim-${item}-icon`}
                selected={detail?.image === `trim-${item}-hq`}
                onClick={() => setDetail({ image: `trim-${item}-hq`, label: `${item} trim` })} />
            ))}
          </Group>
          <Group label="Accessories">
            {accessories.map(({ id, label }) => (
              <Tile key={id} label={label} image={`acc-${id}-icon`}
                selected={detail?.image === `acc-${id}-hq`}
                onClick={() => setDetail({ image: `acc-${id}-hq`, label })} />
            ))}
          </Group>
        </Panel>
      </div>}
      {!isOriginal && <a className={styles.credit} href="https://www.clo3d.com/en">Reference renders by CLO Virtual Fashion</a>}
    </section>
  );
}
