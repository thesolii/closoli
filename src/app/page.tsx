"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ArrowDownToLine, ArrowLeft, ArrowRight, Check, ChevronDown, Diamond, Heart, Layers, Maximize2, Plus, RotateCcw, Search, Shirt, Shuffle, SlidersHorizontal, Sparkles, UserRound, X } from "lucide-react";
import { Category, Character, categories, clothes, hairs, initial, skins } from "@/lib/character";

const Studio3D = dynamic(() => import("@/components/studio-3d"), { ssr: false, loading: () => <div className="scene-loading"><span/>Loading 3D studio…</div> });
type SavedCharacter = Character & { preview?: string };

export default function Home() {
  const [character, setCharacter] = useState<Character>(initial);
  const [category, setCategory] = useState<Category>("Tops");
  const [tab, setTab] = useState("Create a character");
  const [search, setSearch] = useState("");
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [saved, setSaved] = useState<SavedCharacter[]>([]);
  const [catalog, setCatalog] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  useEffect(() => {
    try { const data = localStorage.getItem("forma-looks"); if (data) { const parsed: unknown = JSON.parse(data); if (Array.isArray(parsed)) setSaved(parsed.filter(look => look && typeof look.name === "string" && look.outfit && categories.every(c => clothes.some(item => item.category === c && item.id === look.outfit[c])))); } } catch { /* Start fresh when browser storage is unavailable. */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) { try { localStorage.setItem("forma-looks", JSON.stringify(saved)); } catch { setNotice("Browser storage is full. Export your character to keep a copy."); } } }, [saved, ready]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(""), 3500); return () => clearTimeout(timer); }, [notice]);
  useEffect(() => {
    if (!zoom) return;
    const previous = document.body.style.overflow; document.body.style.overflow = "hidden";
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setZoom(false); };
    window.addEventListener("keydown", escape);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", escape); };
  }, [zoom]);
  const update = <K extends keyof Character>(key: K, value: Character[K]) => setCharacter(current => ({ ...current, [key]: value }));
  function randomize() {
    const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];
    setCharacter(current => ({ ...current, gender: pick(["Female", "Male", "Non-binary"]), skin: pick(skins), hair: pick(hairs), hairstyle: pick(["Bob", "Long", "Curly", "Buzz"]), size: Math.floor(Math.random() * 101), outfit: Object.fromEntries(categories.map(c => [c, pick(clothes.filter(item => item.category === c)).id])) as Character["outfit"] }));
  }
  function capturePreview() {
    const canvas = document.querySelector<HTMLCanvasElement>(".character-stage canvas");
    if (!canvas) return undefined;
    const thumbnail = document.createElement("canvas"); thumbnail.width = 240; thumbnail.height = 340;
    const context = thumbnail.getContext("2d"); if (!context) return undefined;
    context.fillStyle = "#e8eedc"; context.fillRect(0, 0, 240, 340);
    const scale = Math.min(240 / canvas.width, 340 / canvas.height), w = canvas.width * scale, h = canvas.height * scale;
    context.drawImage(canvas, (240 - w) / 2, (340 - h) / 2, w, h);
    return thumbnail.toDataURL("image/jpeg", .8);
  }
  function saveLook() {
    setSaved(current => [...current, { ...structuredClone(character), preview: capturePreview() }]);
    setNotice(`${character.name || "Your character"}'s look saved to My characters`);
  }
  function exportLook() {
    const canvas = document.querySelector<HTMLCanvasElement>(".character-stage canvas");
    if (!canvas) { setNotice("Wait for the 3D preview to finish loading, then try again."); return; }
    canvas.toBlob(blob => {
      if (!blob) { setNotice("Image export failed. Please try again."); return; }
      const url = URL.createObjectURL(blob), link = document.createElement("a"); link.href = url; link.download = `${character.name || "character"}-closoli.png`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000); setNotice("3D character exported as a PNG image");
    }, "image/png");
  }
  const filtered = clothes.filter(item => item.category === category && item.name.toLowerCase().includes(search.toLowerCase()) && (!onlyFavorites || favorites.includes(item.id)));
  return <div className="app-shell">
    <header className="header">
      <a className="brand" href="/" aria-label="CLOSOLI home — closely, by Soli"><span className="brand-icon"><Diamond size={24} strokeWidth={1.8}/></span><span className="brand-copy"><span className="brand-name">CLOSOLI</span><span className="brand-slogan">closely, by Soli</span></span></a>
      <nav aria-label="Main navigation">{["Create a character", "My characters"].map(item => <button key={item} className={tab === item ? "nav-tab active" : "nav-tab"} onClick={() => { setTab(item); setZoom(false); }}>{item}{item === "My characters" && saved.length > 0 && <span className="count">{saved.length}</span>}</button>)}</nav>
      <div className="header-right"><span className="studio-label"><span/>YOUR LITTLE CREATIVE SPACE</span><button className="profile" aria-label="Open my characters" onClick={() => setTab("My characters")}>A</button></div>
    </header>

    <main>
      <section className="page-heading"><div><div className="eyebrow"><Sparkles size={13}/> THE 3D CHARACTER STUDIO</div><h1>{tab === "My characters" ? "A world of your own." : "A little more you."}</h1><p>{tab === "My characters" ? "All your personalities, in one place. Pick a look and make it your own." : "Human proportions. Tactile fabrics. A face left to the imagination."}</p></div><div className="heading-note"><span className="little-diamond">✧</span> No rules. Just you.</div></section>

      {tab === "My characters" ? <section className="saved-grid">{saved.map((look, index) => <article className="saved-card" key={index}><div className="saved-preview">{look.preview ? <img src={look.preview} alt={`${look.name}, saved faceless 3D character`}/> : <div className="legacy-preview"><UserRound size={48}/><span>Open to see your look in 3D</span></div>}</div><div className="saved-detail"><div><h3>{look.name || "Untitled character"}</h3><p>{look.gender} · Look {index + 1}</p></div><button className="icon-button" aria-label={`Delete saved look ${index + 1}`} onClick={() => setSaved(current => current.filter((_, i) => i !== index))}><X size={17}/></button></div><button className="primary" onClick={() => { const { preview: _preview, ...settings } = look; setCharacter(structuredClone(settings)); setRotation(0); setTab("Create a character"); }}>Edit character <ArrowRight size={15}/></button></article>)}<button className="new-character" onClick={() => { setCharacter(structuredClone(initial)); setRotation(0); setTab("Create a character"); }}><Plus size={28}/><h3>Create someone new</h3><p>Your next character starts here.</p></button></section> : <>
      <div className="studio-grid">
        <aside className="customizer panel">
          <div className="panel-heading"><div className="section-icon"><UserRound size={18}/></div><div><h2>Make it you</h2><p>It’s all in the details.</p></div><span className="step-number">01</span></div>
          <div className="controls">
            <label className="field-label" htmlFor="character-name">CHARACTER NAME</label><div className="name-field"><input id="character-name" value={character.name} maxLength={24} onChange={event => update("name", event.target.value)} placeholder="Your character's name"/><span>✧</span></div>
            <fieldset><legend>GENDER</legend><div className="segmented">{["Female", "Male", "Non-binary"].map(gender => <button key={gender} className={character.gender === gender ? "selected" : ""} onClick={() => update("gender", gender)} aria-pressed={character.gender === gender}>{gender}</button>)}</div></fieldset>
            <fieldset><legend>SKIN TONE <span>Find your shade</span></legend><div className="swatches skin-swatches">{skins.map((skin, index) => <button key={skin} style={{ background: skin }} className={character.skin === skin ? "swatch selected" : "swatch"} onClick={() => update("skin", skin)} aria-label={`Skin tone ${index + 1}`} aria-pressed={character.skin === skin}>{character.skin === skin && <Check size={15} color={index > 3 ? "white" : "#573d2d"}/>}</button>)}</div></fieldset>
            <fieldset><legend>HAIR STYLE</legend><div className="hair-styles">{["Bob", "Long", "Curly", "Buzz"].map(style => <button key={style} className={character.hairstyle === style ? "hair-option selected" : "hair-option"} onClick={() => update("hairstyle", style)} aria-pressed={character.hairstyle === style}><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 23Q15 10 24 10T33 23L31 33Q24 42 17 33Z" fill="#dfc4aa"/><path d={style === "Bob" ? "M13 33V19Q13 6 24 7 37 6 36 21V34L31 36V20Q24 23 20 15L17 25V36Z" : style === "Long" ? "M11 42 13 19Q14 7 24 7 35 7 36 19L38 42H30L31 21Q23 24 19 15L17 41Z" : style === "Curly" ? "M13 26Q6 19 12 16 9 8 17 10 21 2 27 8 36 4 36 12 44 17 35 26L31 19Q24 23 17 19Z" : "M14 23Q9 8 24 8 39 8 34 23L30 17 18 17Z"} fill={character.hair}/></svg><span>{style}</span></button>)}</div></fieldset>
            <fieldset><legend>HAIR COLOR</legend><div className="swatches hair-swatches">{hairs.map((hair, index) => <button key={hair} style={{ background: hair }} className={character.hair === hair ? "swatch selected" : "swatch"} onClick={() => update("hair", hair)} aria-label={`Hair color ${index + 1}`} aria-pressed={character.hair === hair}>{character.hair === hair && <Check size={13} color="white"/>}</button>)}</div></fieldset>
            <fieldset className="body-field"><legend>BODY SIZE <span className="size-value">{character.size}%</span></legend><input aria-label="Body size" type="range" min="0" max="100" value={character.size} onChange={event => update("size", Number(event.target.value))} style={{ "--range": `${character.size}%` } as React.CSSProperties}/><div className="range-labels"><span>Slender</span><span>Fuller</span></div></fieldset>
            <button className="randomize" onClick={randomize}><Shuffle size={15}/> Surprise me <span>A little happy accident</span></button>
          </div>
        </aside>

        <section className={`character-stage ${zoom ? "zoomed" : ""}`} aria-label="Live faceless 3D character preview">
          <div className="stage-top"><span className="live-badge"><span/>LIVE 3D · FACELESS</span><button className="stage-icon" onClick={() => setZoom(!zoom)} aria-label={zoom ? "Exit expanded preview" : "Expand preview"}>{zoom ? <X size={17}/> : <Maximize2 size={17}/>}</button></div>
          <div className="stage-word" aria-hidden="true">uniquely<br/><span>you.</span></div>
          <Studio3D character={character} rotation={rotation} onCatalogReady={setCatalog}/>
          <div className="rotate-controls"><button aria-label="Rotate character left 45 degrees" onClick={() => setRotation(current => current - Math.PI / 4)}><ArrowLeft size={15}/></button><span>Drag to rotate · Scroll to zoom</span><button aria-label="Rotate character right 45 degrees" onClick={() => setRotation(current => current + Math.PI / 4)}><ArrowRight size={15}/></button></div>
          <div className="character-caption"><div><h2>{character.name || "Your character"}<span>✧</span></h2><p>Real dimensions. No facial features.</p></div><button className="stage-icon" aria-label="Reset character and camera" onClick={() => { setCharacter(structuredClone(initial)); setRotation(current => Math.round(current / (Math.PI * 2)) * Math.PI * 2 + Math.PI * 2); }}><RotateCcw size={17}/></button></div>
        </section>

        <aside className="wardrobe panel">
          <div className="panel-heading"><div className="section-icon"><Shirt size={19}/></div><div><h2>The wardrobe</h2><p>Dimensional pieces. Tactile textures.</p></div><span className="step-number">02</span></div>
          <div className="wardrobe-body"><div className="wardrobe-tabs" role="tablist" aria-label="Clothing categories">{categories.map(item => <button key={item} role="tab" aria-selected={category === item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div>
            <div className="wardrobe-search"><Search size={15}/><input aria-label="Search wardrobe" placeholder="Find your next favorite…" value={search} onChange={event => setSearch(event.target.value)}/><button className={onlyFavorites ? "filter active" : "filter"} onClick={() => setOnlyFavorites(!onlyFavorites)} aria-label="Show favorite clothing only" aria-pressed={onlyFavorites}><SlidersHorizontal size={16}/></button></div>
            <div className="collection-heading"><span>{onlyFavorites ? "YOUR FAVORITES" : "THE EVERYDAY COLLECTION"}</span><span>{filtered.length} pieces <ChevronDown size={12}/></span></div>
            <div className="clothes-grid">{filtered.map(item => <div className={`clothing-card ${character.outfit[category] === item.id ? "equipped" : ""}`} key={item.id}>
              <button className="clothing-select" onClick={() => update("outfit", { ...character.outfit, [category]: item.id })} aria-label={`Wear ${item.name}`} aria-pressed={character.outfit[category] === item.id}><div className="clothing-image">{item.tag && <span className={`item-tag ${item.tag === "NEW" ? "new" : ""}`}>{item.tag}</span>}{catalog[item.id] ? <img src={catalog[item.id]} alt={`${item.name}, 3D garment preview`}/> : <div className="garment-placeholder">{item.style === "none" ? <span className="no-accessory">∅</span> : <><Shirt size={27}/><span>Preparing 3D piece</span></>}</div>}{character.outfit[category] === item.id && <span className="equipped-check"><Check size={12}/></span>}</div><div className="clothing-info"><h3>{item.name}</h3><span className="item-color" style={{ background: item.color }}/><span className="color-options">{character.outfit[category] === item.id ? "Currently wearing" : "Tap to try on"}</span></div></button>
              <button className={`favorite-button ${favorites.includes(item.id) ? "is-favorite" : ""}`} aria-label={`${favorites.includes(item.id) ? "Unfavorite" : "Favorite"} ${item.name}`} aria-pressed={favorites.includes(item.id)} onClick={() => setFavorites(current => current.includes(item.id) ? current.filter(id => id !== item.id) : [...current, item.id])}><Heart size={13} fill={favorites.includes(item.id) ? "currentColor" : "none"}/></button>
            </div>)}</div>
            {filtered.length === 0 && <div className="empty-state"><Search size={24}/><p>No pieces found.</p><button onClick={() => { setSearch(""); setOnlyFavorites(false); }}>Show all pieces</button></div>}
            <div className="wardrobe-tip"><Sparkles size={16}/><p>Cotton, knit, denim & leather.<br/><strong>Zoom in. It’s all in the texture.</strong></p></div>
          </div>
        </aside>
      </div>
      <section className="bottom-bar"><div className="outfit-summary"><div className="outfit-icon"><Layers size={19}/></div><div><strong>Your look, coming together</strong><p>{categories.filter(c => character.outfit[c] !== "none").length} pieces styled <span>·</span> Faceless by design</p></div></div><div className="bottom-actions"><button className="export-button" onClick={exportLook}><ArrowDownToLine size={16}/> Export PNG</button><button className="primary" onClick={saveLook}>Save my character <ArrowRight size={16}/></button></div></section>
      </>}
      <footer><span>MADE FOR YOUR IMAGINATION</span><span className="footer-center">closely, by Soli <Sparkles size={12}/></span><span>CLOSOLI STUDIO <span className="footer-version">3D</span></span></footer>
    </main>
    {notice && <div className="toast" role="status"><Check size={17}/>{notice}<button aria-label="Dismiss notification" onClick={() => setNotice("")}><X size={15}/></button></div>}
  </div>;
}
