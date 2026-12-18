import { useEffect, useRef, useState } from "react";

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];

async function createDetector(): Promise<Detector> {
  const Native = (window as unknown as { BarcodeDetector?: new (o: unknown) => Detector }).BarcodeDetector;
  if (Native) {
    try {
      return new Native({ formats: FORMATS });
    } catch {
      /* faller tilbake til polyfill */
    }
  }
  const { BarcodeDetector } = await import("barcode-detector/ponyfill");
  return new BarcodeDetector({ formats: FORMATS as never }) as unknown as Detector;
}

export function BarcodeScanner({ onDetected, onClose }: { onDetected: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Kameraet er ikke tilgjengelig her (krever https).");
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
          audio: false,
        });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        const detector = await createDetector();

        const scan = async () => {
          if (stopped) return;
          try {
            if (video.readyState >= 2) {
              const found = await detector.detect(video);
              const code = found.find((b) => /^\d{8,14}$/.test(b.rawValue))?.rawValue;
              if (code && !stopped) {
                stopped = true;
                navigator.vibrate?.(60);
                onDetected(code);
                return;
              }
            }
          } catch {
            /* prøv igjen */
          }
          timer = setTimeout(scan, 250);
        };
        scan();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        setError(
          /denied|NotAllowed/i.test(msg)
            ? "Du må gi appen lov til å bruke kameraet."
            : `Fikk ikke startet kameraet. ${msg}`,
        );
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onDetected]);

  return (
    <div className="space-y-4">
      {error ? (
        <div className="rounded-2xl bg-berry/80 p-4">⚠️ {error}</div>
      ) : (
        <div className="relative overflow-hidden rounded-3xl bg-black">
          <video ref={videoRef} className="aspect-[4/3] w-full object-cover" playsInline muted />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-2xl border-4 border-gold/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          <div className="absolute inset-x-0 bottom-3 text-center text-sm font-semibold">
            Hold strekkoden inni rammen 📦
          </div>
        </div>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (manual.trim()) onDetected(manual.trim());
        }}
      >
        <input
          className="input"
          inputMode="numeric"
          placeholder="…eller skriv inn strekkoden"
          value={manual}
          onChange={(e) => setManual(e.target.value.replace(/\D/g, ""))}
        />
        <button className="btn btn-gold" type="submit" disabled={!manual}>
          OK
        </button>
      </form>
      <button className="btn btn-ghost w-full" type="button" onClick={onClose}>
        Avbryt
      </button>
    </div>
  );
}
