"use client";

import useStudio from "@/hooks/useStudio";
import type { Character, Garment, ModelSource, StudioView } from "@/types/api.type";

export default function Studio3D({
  character,
  rotation,
  modelSource = null,
  view = "full",
  resetCamera = 0,
  thumbnail = false,
  onModelError,
  onCatalogReady,
  catalogItems,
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
  const { error, loading, container } = useStudio({
    rotation,
    view,
    resetCamera,
    thumbnail,
    character,
    modelSource,
    onModelError,
    onCatalogReady,
    catalogItems,
  });
  
  return (
    <div
      className={`studio-3d ${thumbnail ? "studio-3d-thumbnail" : ""}`}
      ref={container}
    >
      {loading && !error && (
        <div className="scene-loading">
          <span />
          {modelSource ? "Loading your 3D model…" : "Preparing your 3D studio…"}
        </div>
      )}
      {error && (
        <div className="scene-error">
          <strong>3D preview unavailable</strong>
          <p>
            Enable WebGL / hardware acceleration in your browser, then reload to
            see your mannequin.
          </p>
        </div>
      )}
    </div>
  );
}
