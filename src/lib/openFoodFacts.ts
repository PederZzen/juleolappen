export interface ProductInfo {
  name: string | null;
  brewery: string | null;
  abv: number | null;
  style: string | null;
  imageUrl: string | null;
}

const STYLE_TAGS: [string, string][] = [
  ["christmas", "Juleøl"],
  ["ipa", "IPA"],
  ["pale-ale", "Pale Ale"],
  ["stout", "Stout"],
  ["porter", "Porter"],
  ["pilsner", "Pils"],
  ["pils", "Pils"],
  ["lager", "Lager"],
  ["bock", "Bokk"],
  ["wheat", "Hveteøl"],
  ["weiss", "Hveteøl"],
  ["sour", "Sour"],
  ["non-alcoholic", "Alkoholfri"],
  ["alcohol-free", "Alkoholfri"],
];

/** Slår opp strekkode i Open Food Facts (åpent, uten API-nøkkel). */
export async function lookupBarcode(barcode: string): Promise<ProductInfo | null> {
  const fields = [
    "product_name",
    "product_name_nb",
    "product_name_no",
    "product_name_en",
    "brands",
    "image_front_url",
    "image_url",
    "nutriments",
    "categories_tags",
  ].join(",");
  const res = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${fields}`,
  );
  if (!res.ok) return null;
  const json = await res.json();
  if (json.status !== 1 || !json.product) return null;
  const p = json.product;

  const name: string | null =
    p.product_name_nb || p.product_name_no || p.product_name || p.product_name_en || null;
  const brewery: string | null = p.brands ? String(p.brands).split(",")[0].trim() : null;
  const rawAbv = p.nutriments?.alcohol ?? p.nutriments?.alcohol_100g ?? p.nutriments?.alcohol_value;
  const abv = rawAbv != null && !Number.isNaN(Number(rawAbv)) ? Math.round(Number(rawAbv) * 10) / 10 : null;
  const tags: string[] = p.categories_tags ?? [];
  const style = STYLE_TAGS.find(([needle]) => tags.some((t) => t.includes(needle)))?.[1] ?? null;

  if (!name && !brewery) return null;
  return { name, brewery, abv, style, imageUrl: p.image_front_url || p.image_url || null };
}
