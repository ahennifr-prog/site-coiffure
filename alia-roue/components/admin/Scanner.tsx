"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { X } from "lucide-react";

/** Lecture d'un QR code par la caméra arrière du téléphone ou de la tablette du salon. */
export function Scanner({ onResult, onClose }: { onResult: (text: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      back?.focus();
    };
  }, [onClose]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    function tick() {
      const v = video.current;
      if (v && ctx && v.readyState === v.HAVE_ENOUGH_DATA && !done.current) {
        const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
        canvas.width = Math.round(v.videoWidth * scale);
        canvas.height = Math.round(v.videoHeight * scale);
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        if (code?.data) {
          done.current = true;
          navigator.vibrate?.(40);
          onResult(code.data);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    }

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Cet appareil ne permet pas d'utiliser la caméra ici. Tapez le code de la carte.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        raf = requestAnimationFrame(tick);
      } catch {
        setError("Accès à la caméra refusé. Autorisez la caméra dans les réglages du navigateur, ou tapez le code de la carte.");
      }
    })();

    return () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onResult]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Scanner une carte fidélité" className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <p className="font-semibold">Scannez le QR code de la carte</p>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Fermer la caméra" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10">
          <X aria-hidden size={20} />
        </button>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted aria-label="Image de la caméra" className="h-full w-full object-cover" />
        <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="aspect-square w-[min(70vw,320px)] rounded-2xl ring-4 ring-framboise shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]" />
        </div>
        {error ? <p role="alert" className="absolute inset-x-5 bottom-8 rounded-lg bg-alerte/90 p-3 text-sm font-semibold text-noir">{error}</p> : null}
      </div>
    </div>
  );
}
