"use client";

import {
  clothes,
  initial,
  finishes,
  categories,
  hairstyles,
  hairColors,
  finishForGender,
} from "@/components/character";
import {
  X,
  Plus,
  Shirt,
  Check,
  Heart,
  Upload,
  Search,
  Layers,
  Shuffle,
  Diamond,
  RotateCcw,
  UserRound,
  ArrowLeft,
  Maximize2,
  ArrowRight,
  ChevronDown,
  ArrowDownToLine,
  SlidersHorizontal,
} from "lucide-react";
import dynamic from "next/dynamic";
import useHome from "@/hooks/useHome";

const Studio3D = dynamic(() => import("@/components/Studio3D"), {
  ssr: false,
  loading: () => (
    <div className="scene-loading">
      <span />
      Loading 3D studio…
    </div>
  ),
});

export default function Home() {
  const {
    zoom, setZoom,
    search, setSearch,
    notice, setNotice,
    rotation, setRotation,
    portrait, setPortrait,
    tab, setTab,
    saved, setSaved,
    favorites, setFavorites,
    onlyFavorites, setOnlyFavorites,
    category, setCategory,
    character, setCharacter,
    catalog, setCatalog,
    modelSource, setModelSource,
    update, randomize, saveLook, exportLook, filtered,
  } = useHome();

  return (
    <div className="app-shell">
      <header className="header">
        <a
          className="brand"
          href="/"
          aria-label="CLOSOLI home — closely, by Soli"
        >
          <span className="brand-icon">
            <Diamond size={24} strokeWidth={1.8} />
          </span>
          <span className="brand-copy">
            <span className="brand-name">CLOSOLI</span>
            <span className="brand-slogan">closely, by Soli</span>
          </span>
        </a>
        <nav aria-label="Main navigation">
          {["Create a character", "My characters"].map((item) => (
            <button
              key={item}
              className={tab === item ? "nav-tab active" : "nav-tab"}
              onClick={() => {
                setTab(item);
                setZoom(false);
              }}
            >
              {item}
              {item === "My characters" && saved.length > 0 && (
                <span className="count">{saved.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="header-right">
          <span className="studio-label">
            <span />
            THE AFTER-DARK EDITION
          </span>
          <button
            className="profile"
            aria-label="Open my characters"
            onClick={() => setTab("My characters")}
          >
            {character.name.slice(0, 1).toUpperCase() || "A"}
          </button>
        </div>
      </header>

      <main>
        <section className="page-heading">
          <div>
            <div className="eyebrow">YOUR AFTER-HOURS FASHION ATELIER</div>
            <h1>
              {tab === "My characters" ? (
                "Your constellation of characters."
              ) : (
                <>
                  Your silhouette.
                  <span className="heading-glow"> Your signature style.</span>
                </>
              )}
            </h1>
            <p>
              {tab === "My characters"
                ? "All your personalities, in one place. Pick a look and make it your own."
                : "Sculptural forms. Glossy finishes. A whole universe of style, in 3D."}
            </p>
          </div>
        </section>

        {tab === "My characters" ? (
          <section className="saved-grid">
            {saved.map((look, index) => (
              <article className="saved-card" key={index}>
                <div className="saved-preview">
                  {look.preview ? (
                    <img
                      src={look.preview}
                      alt={`${look.name}, saved 3D character`}
                    />
                  ) : (
                    <div className="legacy-preview">
                      <UserRound size={48} />
                      <span>Open to see your look in 3D</span>
                    </div>
                  )}
                </div>
                <div className="saved-detail">
                  <div>
                    <h3>{look.name || "Untitled character"}</h3>
                    <p>
                      {look.gender} · Look {index + 1}
                    </p>
                  </div>
                  <button
                    className="icon-button"
                    aria-label={`Delete saved look ${index + 1}`}
                    onClick={() =>
                      setSaved((current) =>
                        current.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <X size={17} />
                  </button>
                </div>
                <button
                  className="primary"
                  onClick={() => {
                    const { preview: _preview, ...settings } = look;
                    setCharacter(structuredClone(settings));
                    setRotation(0);
                    setTab("Create a character");
                  }}
                >
                  Edit character <ArrowRight size={15} />
                </button>
              </article>
            ))}
            <button
              className="new-character"
              onClick={() => {
                setCharacter(structuredClone(initial));
                setRotation(0);
                setTab("Create a character");
              }}
            >
              <Plus size={28} />
              <h3>Create someone new</h3>
              <p>Your next character starts here.</p>
            </button>
          </section>
        ) : (
          <>
            <div className="studio-grid">
              <aside className="customizer panel">
                <div className="panel-heading">
                  <div className="section-icon">
                    <UserRound size={18} />
                  </div>
                  <div>
                    <h2>The mannequin</h2>
                    <p>A blank canvas for your style.</p>
                  </div>
                  <span className="step-number">01</span>
                </div>
                <div className="controls">
                  <label className="field-label" htmlFor="character-name">
                    CHARACTER NAME
                  </label>
                  <div className="name-field">
                    <input
                      id="character-name"
                      value={character.name}
                      maxLength={24}
                      onChange={(event) => update("name", event.target.value)}
                      placeholder="Your character's name"
                    />
                  </div>
                  <fieldset disabled={!!modelSource}>
                    <legend>FORM</legend>
                    <div className="segmented">
                      {["Female", "Male", "Non-binary"].map((gender) => (
                        <button
                          key={gender}
                          className={
                            character.gender === gender ? "selected" : ""
                          }
                          onClick={() =>
                            setCharacter((current) => ({
                              ...current,
                              gender,
                              skin: finishForGender(gender),
                            }))
                          }
                          aria-pressed={character.gender === gender}
                        >
                          {gender}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  {/* <fieldset disabled={!!modelSource}><legend>MANNEQUIN FINISH <span>Gloss lacquer</span></legend><div className="finish-options">{finishes.map(finish => <button key={finish.color} className={`finish-option ${character.skin === finish.color ? "selected" : ""}`} onClick={() => update("skin", finish.color)} aria-pressed={character.skin === finish.color}><span className="finish-orb" style={{ "--finish": finish.color } as React.CSSProperties}/><span>{finish.name}</span>{character.skin === finish.color && <Check size={12}/>}</button>)}</div></fieldset> */}
                  <fieldset disabled={!!modelSource}>
                    <legend>HAIR STYLE</legend>
                    <div className="hair-styles">
                      {hairstyles.map((style) => (
                        <button
                          key={style}
                          className={
                            character.hairstyle === style
                              ? "hair-option selected"
                              : "hair-option"
                          }
                          onClick={() => update("hairstyle", style)}
                          aria-pressed={character.hairstyle === style}
                        >
                          {style === "None" ? (
                            <UserRound size={29} aria-hidden="true" />
                          ) : (
                            <svg viewBox="0 0 48 48" aria-hidden="true">
                              <path
                                d="M15 23Q15 10 24 10T33 23L31 33Q24 42 17 33Z"
                                fill="#dfc4aa"
                              />
                              <path
                                d={
                                  style === "Bob"
                                    ? "M13 33V19Q13 6 24 7 37 6 36 21V34L31 36V20Q24 23 20 15L17 25V36Z"
                                    : style === "Long"
                                      ? "M11 42 13 19Q14 7 24 7 35 7 36 19L38 42H30L31 21Q23 24 17 19L17 41Z"
                                      : style === "Curly"
                                        ? "M13 26Q6 19 12 16 9 8 17 10 21 2 27 8 36 4 36 12 44 17 35 26L31 19Q24 23 17 19Z"
                                        : "M14 23Q9 8 24 8 39 8 34 23L30 17 18 17Z"
                                }
                                fill={character.hair}
                              />
                            </svg>
                          )}
                          <span>{style}</span>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset disabled={!!modelSource}>
                    <legend>HAIR COLOR</legend>
                    <div className="finish-options">
                      {hairColors.map((hair) => (
                        <button
                          key={hair.color}
                          className={`finish-option ${character.hair === hair.color ? "selected" : ""}`}
                          onClick={() => update("hair", hair.color)}
                          aria-pressed={character.hair === hair.color}
                        >
                          <span
                            className="finish-orb"
                            style={
                              { "--finish": hair.color } as React.CSSProperties
                            }
                          />
                          <span>{hair.name}</span>
                          {character.hair === hair.color && <Check size={12} />}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset disabled={!!modelSource} className="body-field">
                    <legend>
                      BODY SIZE{" "}
                      <span className="size-value">{character.size}%</span>
                    </legend>
                    <input
                      aria-label="Body size"
                      type="range"
                      min="0"
                      max="100"
                      value={character.size}
                      onChange={(event) =>
                        update("size", Number(event.target.value))
                      }
                      style={
                        {
                          "--range": `${character.size}%`,
                        } as React.CSSProperties
                      }
                    />
                    <div className="range-labels">
                      <span>Slender</span>
                      <span>Fuller</span>
                    </div>
                  </fieldset>
                  <div className="mannequin-note">
                    <Diamond size={16} />
                    <p>
                      Pure form. No face.
                      <br />
                      <span>Choose a style to make it yours.</span>
                    </p>
                  </div>
                  <div className="model-import">
                    <div className="import-heading">
                      <Upload size={15} />
                      <strong>Your own 3D mannequin</strong>
                    </div>
                    <p>
                      Import a detailed .glb model with its original geometry
                      and materials.
                    </p>
                    <label
                      className="import-button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          event.currentTarget.querySelector("input")?.click();
                        }
                      }}
                    >
                      <Upload size={13} />
                      Import .glb model
                      <input
                        type="file"
                        accept=".glb"
                        aria-label="Import 3D mannequin model"
                        onChange={async (event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          if (!file) return;
                          if (!file.name.toLowerCase().endsWith(".glb")) {
                            setNotice("Choose a .glb 3D model file.");
                            return;
                          }
                          try {
                            setModelSource({
                              name: file.name,
                              data: await file.arrayBuffer(),
                            });
                            setPortrait(false);
                            setRotation(0);
                          } catch {
                            setNotice(
                              "Couldn’t read this file. Please try again.",
                            );
                          }
                        }}
                      />
                    </label>
                    {modelSource && (
                      <div className="imported-status">
                        <span>{modelSource.name}</span>
                        <button
                          onClick={() => setModelSource(null)}
                          aria-label="Return to studio mannequin"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    )}
                    <small>
                      {modelSource
                        ? "Custom model preview · Export PNG to keep an image."
                        : "Self-contained GLB · Previewed locally in your browser"}
                    </small>
                  </div>
                  <button className="randomize" onClick={randomize}>
                    <Shuffle size={15} /> Surprise me{" "}
                    <span>A little happy accident</span>
                  </button>
                </div>
              </aside>

              <section
                className={`character-stage ${zoom ? "zoomed" : ""}`}
                aria-label="Live faceless 3D mannequin preview"
              >
                <div className="stage-top">
                  <span className="live-badge">
                    <span />
                    LIVE 3D
                  </span>
                  <div className="stage-actions">
                    <button
                      className={`preview-toggle ${portrait ? "active" : ""}`}
                      onClick={() => setPortrait(!portrait)}
                      aria-pressed={portrait}
                    >
                      <UserRound size={12} />
                      {portrait ? "Full body" : "Detail view"}
                    </button>
                    {!modelSource && (
                      <button
                        className={`preview-toggle ${character.outfitVisible !== false ? "active" : ""}`}
                        onClick={() =>
                          update(
                            "outfitVisible",
                            character.outfitVisible === false,
                          )
                        }
                        aria-pressed={character.outfitVisible !== false}
                      >
                        <Shirt size={12} />
                        {character.outfitVisible === false
                          ? "Show outfit"
                          : "Hide outfit"}
                      </button>
                    )}
                    <button
                      className="stage-icon"
                      onClick={() => setZoom(!zoom)}
                      aria-label={
                        zoom ? "Exit expanded preview" : "Expand preview"
                      }
                    >
                      {zoom ? <X size={17} /> : <Maximize2 size={17} />}
                    </button>
                  </div>
                </div>
                {/* <div className="stage-word" aria-hidden="true">be your<br/><span>own muse.</span></div> */}
                <Studio3D
                  character={character}
                  rotation={rotation}
                  modelSource={modelSource}
                  portrait={portrait}
                  onModelError={(message) => {
                    setModelSource(null);
                    setNotice(message);
                  }}
                  onCatalogReady={setCatalog}
                />
                <div className="rotate-controls">
                  <button
                    aria-label="Rotate character left 45 degrees"
                    onClick={() =>
                      setRotation((current) => current - Math.PI / 4)
                    }
                  >
                    <ArrowLeft size={15} />
                  </button>
                  <span>Drag to rotate · Scroll to zoom</span>
                  <button
                    aria-label="Rotate character right 45 degrees"
                    onClick={() =>
                      setRotation((current) => current + Math.PI / 4)
                    }
                  >
                    <ArrowRight size={15} />
                  </button>
                </div>
                <div className="character-caption">
                  <div>
                    <h2>{character.name || "Your character"}</h2>
                    <p>
                      {modelSource
                        ? "Imported 3D geometry · Original materials"
                        : `${finishes.find((finish) => finish.color === character.skin)?.name ?? "Gloss finish"} · Faceless studio form`}
                    </p>
                  </div>
                  <button
                    className="stage-icon"
                    aria-label="Reset character and camera"
                    onClick={() => {
                      setModelSource(null);
                      setPortrait(false);
                      setCharacter(structuredClone(initial));
                      setRotation(
                        (current) =>
                          Math.round(current / (Math.PI * 2)) * Math.PI * 2 +
                          Math.PI * 2,
                      );
                    }}
                  >
                    <RotateCcw size={17} />
                  </button>
                </div>
              </section>

              <aside className="wardrobe panel">
                <div className="panel-heading">
                  <div className="section-icon">
                    <Shirt size={19} />
                  </div>
                  <div>
                    <h2>The wardrobe</h2>
                    <p>Dimensional pieces. Tactile textures.</p>
                  </div>
                  <span className="step-number">02</span>
                </div>
                <div className="wardrobe-body">
                  <div
                    className="wardrobe-tabs"
                    role="tablist"
                    aria-label="Clothing categories"
                  >
                    {categories.map((item) => (
                      <button
                        key={item}
                        role="tab"
                        aria-selected={category === item}
                        className={category === item ? "active" : ""}
                        onClick={() => setCategory(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                  <div className="wardrobe-search">
                    <Search size={15} />
                    <input
                      aria-label="Search wardrobe"
                      placeholder="Find your next favorite…"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                    <button
                      className={onlyFavorites ? "filter active" : "filter"}
                      onClick={() => setOnlyFavorites(!onlyFavorites)}
                      aria-label="Show favorite clothing only"
                      aria-pressed={onlyFavorites}
                    >
                      <SlidersHorizontal size={16} />
                    </button>
                  </div>
                  <div className="collection-heading">
                    <span>
                      {onlyFavorites
                        ? "YOUR FAVORITES"
                        : "THE AFTER-DARK COLLECTION"}
                    </span>
                    <span>
                      {filtered.length} pieces <ChevronDown size={12} />
                    </span>
                  </div>
                  <div className="clothes-grid">
                    {filtered.map((item) => (
                      <div
                        className={`clothing-card ${character.outfit[category] === item.id && character.outfitVisible !== false && !modelSource ? "equipped" : ""}`}
                        key={item.id}
                      >
                        <button
                          className="clothing-select"
                          onClick={() => {
                            if (modelSource) {
                              setNotice(
                                "Styling uses the fitted studio mannequin. Your imported model has been closed.",
                              );
                              setModelSource(null);
                            }
                            setCharacter((current) => ({
                              ...current,
                              outfitVisible: true,
                              outfit: {
                                ...current.outfit,
                                [category]: item.id,
                              },
                            }));
                          }}
                          aria-label={`Wear ${item.name}`}
                          aria-pressed={
                            character.outfit[category] === item.id &&
                            character.outfitVisible !== false &&
                            !modelSource
                          }
                        >
                          <div className="clothing-image">
                            {item.tag && (
                              <span
                                className={`item-tag ${item.tag === "NEW" ? "new" : ""}`}
                              >
                                {item.tag}
                              </span>
                            )}
                            {catalog[item.id] ? (
                              <img
                                src={catalog[item.id]}
                                alt={`${item.name}, 3D garment preview`}
                              />
                            ) : (
                              <div className="garment-placeholder">
                                {item.style === "none" ? (
                                  <span className="no-accessory">∅</span>
                                ) : (
                                  <>
                                    <Shirt size={27} />
                                    <span>Preparing 3D piece</span>
                                  </>
                                )}
                              </div>
                            )}
                            {character.outfit[category] === item.id &&
                              character.outfitVisible !== false &&
                              !modelSource && (
                                <span className="equipped-check">
                                  <Check size={12} />
                                </span>
                              )}
                          </div>
                          <div className="clothing-info">
                            <h3>{item.name}</h3>
                            <span
                              className="item-color"
                              style={{ background: item.color }}
                            />
                            <span className="color-options">
                              {character.outfit[category] === item.id &&
                              character.outfitVisible !== false &&
                              !modelSource
                                ? "Currently wearing"
                                : "Tap to try on"}
                            </span>
                          </div>
                        </button>
                        <button
                          className={`favorite-button ${favorites.includes(item.id) ? "is-favorite" : ""}`}
                          aria-label={`${favorites.includes(item.id) ? "Unfavorite" : "Favorite"} ${item.name}`}
                          aria-pressed={favorites.includes(item.id)}
                          onClick={() =>
                            setFavorites((current) =>
                              current.includes(item.id)
                                ? current.filter((id) => id !== item.id)
                                : [...current, item.id],
                            )
                          }
                        >
                          <Heart
                            size={13}
                            fill={
                              favorites.includes(item.id)
                                ? "currentColor"
                                : "none"
                            }
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                  {filtered.length === 0 && (
                    <div className="empty-state">
                      <Search size={24} />
                      <p>No pieces found.</p>
                      <button
                        onClick={() => {
                          setSearch("");
                          setOnlyFavorites(false);
                        }}
                      >
                        Show all pieces
                      </button>
                    </div>
                  )}
                  <div className="wardrobe-tip">
                    <p>
                      {modelSource
                        ? "Custom models keep their own geometry."
                        : `${clothes.length - 1} pieces. Endless possibilities.`}
                      <br />
                      <strong>
                        {modelSource
                          ? "Choose a piece to return to the fitted studio form."
                          : "Satin, leather, knits & more."}
                      </strong>
                    </p>
                  </div>
                </div>
              </aside>
            </div>
            <section className="bottom-bar">
              <div className="outfit-summary">
                <div className="outfit-icon">
                  <Layers size={19} />
                </div>
                <div>
                  <strong>Your look, written in the stars</strong>
                  <p>
                    {modelSource
                      ? "Custom model preview"
                      : character.outfitVisible === false
                        ? "Mannequin form preview"
                        : `${categories.filter((c) => character.outfit[c] !== "none").length} pieces styled`}{" "}
                    <span>·</span> Uniquely yours, in 3D
                  </p>
                </div>
              </div>
              <div className="bottom-actions">
                <button className="export-button" onClick={exportLook}>
                  <ArrowDownToLine size={16} /> Export PNG
                </button>
                <button
                  className="primary"
                  disabled={!!modelSource}
                  title={
                    modelSource
                      ? "Custom models can be exported as PNG; saved looks use studio mannequins."
                      : undefined
                  }
                  onClick={saveLook}
                >
                  Save my character <ArrowRight size={16} />
                </button>
              </div>
            </section>
          </>
        )}
        <footer>
          <span>MADE FOR YOUR IMAGINATION</span>
          <span className="footer-center">closely, by Soli</span>
          <span>
            CLOSOLI STUDIO <span className="footer-version">3D</span>
          </span>
        </footer>
      </main>
      {notice && (
        <div className="toast" role="status">
          <Check size={17} />
          {notice}
          <button
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
