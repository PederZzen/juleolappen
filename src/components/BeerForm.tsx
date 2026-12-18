import { useEffect, useRef, useState } from "react";
import { BeerImage, ErrorBox, Sheet } from "./ui";
import { addBeer, deleteBeer, updateBeer, uploadBeerImage, type BeerInput } from "../lib/game";
import { resizeImage } from "../lib/image";
import { BEER_STYLES, type Beer } from "../lib/types";
import { celebrate } from "../lib/fx";

export function BeerForm({
  gameId,
  playerId,
  beer,
  onClose,
}: {
  gameId: string;
  playerId: string;
  beer?: Beer;
  onClose: () => void;
}) {
  const [name, setName] = useState(beer?.name ?? "");
  const [brewery, setBrewery] = useState(beer?.brewery ?? "");
  const [style, setStyle] = useState(beer?.style ?? "");
  const [abv, setAbv] = useState(beer?.abv != null ? String(beer.abv).replace(".", ",") : "");
  const [remoteImage, setRemoteImage] = useState<string | null>(beer?.image_url ?? null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (photoUrl && URL.revokeObjectURL(photoUrl)), [photoUrl]);

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const resized = await resizeImage(file);
      setPhoto(resized);
      setPhotoUrl(URL.createObjectURL(resized));
    } catch {
      setError("Klarte ikke å lese bildet");
    }
  };

  const save = async () => {
    setError(null);
    const parsedAbv = abv.trim() ? Number(abv.replace(",", ".")) : null;
    if (!name.trim()) return setError("Ølet må ha et navn");
    if (parsedAbv != null && (Number.isNaN(parsedAbv) || parsedAbv < 0 || parsedAbv > 99)) {
      return setError("Alkoholprosenten ser rar ut");
    }
    setBusy(true);
    try {
      const image_url = photo ? await uploadBeerImage(gameId, photo) : remoteImage;
      const input: BeerInput = {
        name: name.trim(),
        brewery: brewery.trim() || null,
        style: style.trim() || null,
        abv: parsedAbv,
        image_url,
      };
      if (beer) {
        await updateBeer(beer.id, input);
      } else {
        await addBeer(gameId, playerId, input);
        celebrate(0.5);
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!beer || !confirm(`Slette «${beer.name}»?`)) return;
    setBusy(true);
    try {
      await deleteBeer(beer.id);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  const preview = photoUrl ?? remoteImage;

  return (
    <Sheet title={beer ? "Rediger øl ✏️" : "Legg til øl 🍺"} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex gap-3">
          <button className="btn btn-gold flex-1" type="button" onClick={() => fileRef.current?.click()}>
            📷 {preview ? "Ta nytt bilde" : "Ta bilde av ølet"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => onPhoto(e.target.files?.[0])}
          />
        </div>

        {preview && (
          <div className="relative">
            <BeerImage beer={{ image_url: preview, name }} className="h-56 w-full rounded-3xl" />
            <button
              type="button"
              className="absolute right-2 top-2 rounded-full bg-black/60 px-3 py-1"
              onClick={() => {
                setPhoto(null);
                setPhotoUrl(null);
                setRemoteImage(null);
              }}
            >
              ✕
            </button>
          </div>
        )}

        <label className="block">
          <span className="mb-1 block font-semibold">Navn *</span>
          <input
            className="input"
            value={name}
            maxLength={80}
            placeholder="F.eks. Nøgne Ø God Jul"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">Bryggeri</span>
          <input className="input" value={brewery} maxLength={80} onChange={(e) => setBrewery(e.target.value)} />
        </label>
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <label className="block">
            <span className="mb-1 block font-semibold">Stil</span>
            <input
              className="input"
              list="beer-styles"
              value={style}
              maxLength={60}
              onChange={(e) => setStyle(e.target.value)}
            />
            <datalist id="beer-styles">
              {BEER_STYLES.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold">Alk. %</span>
            <input
              className="input"
              inputMode="decimal"
              value={abv}
              placeholder="6,5"
              onChange={(e) => setAbv(e.target.value.replace(/[^\d.,]/g, ""))}
            />
          </label>
        </div>

        <ErrorBox message={error} />

        <button className="btn w-full text-xl" type="button" onClick={save} disabled={busy}>
          {busy ? "Lagrer… ⏳" : beer ? "Lagre endringer" : "Legg i ølkøen 🎁"}
        </button>
        {beer && !beer.tasted_at && (
          <button className="btn btn-ghost w-full" type="button" onClick={remove} disabled={busy}>
            🗑️ Slett ølet
          </button>
        )}
      </div>
    </Sheet>
  );
}
