"use client";

import useStudio from "@/hooks/useStudio";
import { Character, ModelSource } from "@/types/api.type";

export default function Studio3D({
  character,
  rotation,
  modelSource = null,
  portrait = false,
  thumbnail = false,
  onModelError,
  onCatalogReady,
}: {
  character: Character;
  rotation: number;
  modelSource?: ModelSource | null;
  portrait?: boolean;
  thumbnail?: boolean;
  onModelError?: (message: string) => void;
  onCatalogReady?: (images: Record<string, string>) => void;
}) {
  const { error, loading, container } = useStudio({
    rotation,
    portrait,
    thumbnail,
    character,
    modelSource,
    onModelError,
    onCatalogReady,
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
