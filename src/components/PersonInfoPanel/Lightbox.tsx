import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { fileStore } from "../../data/repository";
import type { Photo } from "../../data/types";
import { Modal } from "../Modal/Modal";

interface LightboxProps {
  photos: Photo[];
  index: number;
  onShow: (index: number) => void;
  onClose: () => void;
}

const BUTTON = "btn btn-icon absolute bg-black/60 text-white hover:!bg-black/80";

export function Lightbox({ photos, index, onShow, onClose }: LightboxProps) {
  const photo = photos[index];
  const step = (by: number) => onShow((index + by + photos.length) % photos.length);
  return (
    <Modal
      aria-label="Bild"
      onDismiss={onClose}
      className="h-dvh max-h-none w-screen max-w-none bg-[#0b100e] text-white"
    >
      <div
        className="flex h-full flex-col items-center justify-center gap-4 p-4"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") step(-1);
          if (event.key === "ArrowRight") step(1);
        }}
      >
        <img src={fileStore.srcOf(photo.url)} alt={photo.caption ?? ""} className="min-h-0 max-w-full rounded-xl object-contain" />
        {photo.caption && <p className="text-center">{photo.caption}</p>}
        <button
          type="button"
          data-autofocus
          onClick={onClose}
          aria-label="Bild schließen"
          className={`${BUTTON} top-4 right-4`}
        >
          <X size={20} aria-hidden="true" />
        </button>
        {photos.length > 1 && (
          <>
            <button type="button" onClick={() => step(-1)} aria-label="Vorheriges Bild" className={`${BUTTON} top-1/2 left-4`}>
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Nächstes Bild" className={`${BUTTON} top-1/2 right-4`}>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
