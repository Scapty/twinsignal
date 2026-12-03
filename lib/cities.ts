import raw from "@/data/cities.json";

export type City = { name: string; cc: string; lat: number; lon: number; pop: number };

const CITIES: City[] = (raw as unknown as [string, string, number, number, number, string][]).map(
  ([name, cc, lat, lon, pop]) => ({ name, cc, lat, lon, pop }),
);

export const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const byName = new Map<string, City[]>();
for (const c of CITIES) {
  const k = norm(c.name);
  const list = byName.get(k);
  if (list) list.push(c);
  else byName.set(k, [c]);
}

// Country names as a Wrapped card may print them -> ISO code.
const LOCALES = ["en", "fr", "es", "pt", "de", "it", "nl", "pl", "tr", "sv", "da", "nb", "fi", "id", "cs", "ro", "hu"];
const countryToCode = new Map<string, string>();
for (const locale of LOCALES) {
  const regionNames = new Intl.DisplayNames([locale], { type: "region" });
  for (const cc of new Set(CITIES.map((c) => c.cc))) {
    const n = regionNames.of(cc);
    if (n && !countryToCode.has(norm(n))) countryToCode.set(norm(n), cc);
  }
}
for (const [alias, cc] of Object.entries({
  england: "GB", scotland: "GB", wales: "GB", "northern ireland": "GB", uk: "GB", "great britain": "GB",
  usa: "US", "united states of america": "US", us: "US", turkey: "TR", "czech republic": "CZ",
  "south korea": "KR", russia: "RU", "the netherlands": "NL", holland: "NL", uae: "AE",
})) countryToCode.set(alias, cc);

/** Autocomplete for the "where are you" field. Biggest cities first. */
export function searchCities(q: string, limit = 7): City[] {
  const n = norm(q);
  if (n.length < 2) return [];
  const out: City[] = [];
  for (const c of CITIES) {
    if (norm(c.name).startsWith(n)) {
      out.push(c);
      if (out.length >= limit) break;
    }
  }
  return out;
}

/** Exact lookup used to validate what the client sends back. */
export function findCity(name: string, cc: string): City | null {
  return byName.get(norm(name))?.find((c) => c.cc === cc) ?? null;
}

/**
 * Resolve a card's "City, Country" line. A card in another language may spell the city
 * its own way ("Londres"), so the country is resolved separately and kept as a fallback.
 */
export function resolveCardCity(text: string): { city: City | null; cc: string | null } {
  const parts = text.split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return { city: null, cc: null };
  const cc = (parts.length > 1 && countryToCode.get(norm(parts[parts.length - 1]))) || null;
  const candidates = byName.get(norm(parts[0])) ?? [];
  const city = (cc ? candidates.find((c) => c.cc === cc) : candidates[0]) ?? null; // sorted by population
  return { city, cc: city?.cc ?? cc };
}

export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = Math.PI / 180;
  const h =
    Math.sin(((bLat - aLat) * r) / 2) ** 2 +
    Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLon - aLon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
