import { LISTENS, MONTHS, SIGNS } from "./types";

/**
 * Reading a Wrapped screenshot without depending on its language.
 *
 * The card has a fixed layout: an intro line, the city (one or two lines), then a
 * 2x2 grid of label over value: age and star sign, then listening time and join date.
 * We find the age (a two-digit number in the left column) and the year (a four-digit
 * number in the right column) by position, and read everything else relative to them.
 * English keyword matching remains as a fallback for anything the layout pass misses.
 */

export type OcrWord = { text: string; x: number; y: number; h: number }; // centre and height, as fractions of the image
export type OcrPage = { text: string; words: OcrWord[] };

export type ParsedCard = {
  city: string;
  age: number | null;
  sign: string;
  listens: string;
  joinedMonth: number | null;
  joinedYear: number | null;
};

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");

// Star signs as the card prints them, Aries to Pisces, in the languages we can read (Latin script).
const SIGN_WORDS: string[][] = [
  ["Aries", "Bélier", "Áries", "Carneiro", "Widder", "Ariete", "Ram", "Baran", "Koç", "Väduren", "Vædderen", "Væren", "Oinas", "Beran", "Berbec", "Kos"],
  ["Taurus", "Taureau", "Tauro", "Touro", "Stier", "Toro", "Byk", "Boğa", "Oxen", "Tyren", "Härkä", "Býk", "Taur", "Bika"],
  ["Gemini", "Gémeaux", "Géminis", "Gêmeos", "Gémeos", "Zwillinge", "Gemelli", "Tweelingen", "Bliźnięta", "İkizler", "Tvillingarna", "Tvillingerne", "Tvillingene", "Kaksoset", "Blíženci", "Gemeni", "Ikrek"],
  ["Cancer", "Cáncer", "Câncer", "Caranguejo", "Krebs", "Cancro", "Kreeft", "Rak", "Yengeç", "Kräftan", "Krebsen", "Krepsen", "Rapu", "Rac", "Rák"],
  ["Leo", "Lion", "Leão", "Löwe", "Leone", "Leeuw", "Lew", "Aslan", "Lejonet", "Løven", "Leijona", "Lev", "Leu", "Oroszlán"],
  ["Virgo", "Vierge", "Virgem", "Jungfrau", "Vergine", "Maagd", "Panna", "Başak", "Jungfrun", "Jomfruen", "Neitsyt", "Fecioară", "Szűz"],
  ["Libra", "Balance", "Balança", "Waage", "Bilancia", "Weegschaal", "Waga", "Terazi", "Vågen", "Vægten", "Vekten", "Vaaka", "Váhy", "Balanță", "Mérleg"],
  ["Scorpio", "Scorpion", "Escorpio", "Escorpião", "Skorpion", "Scorpione", "Schorpioen", "Akrep", "Skorpionen", "Skorpioni", "Štír", "Skorpió"],
  ["Sagittarius", "Sagitarius", "Sagittaire", "Sagitario", "Sagitário", "Schütze", "Sagittario", "Boogschutter", "Strzelec", "Yay", "Skytten", "Jousimies", "Střelec", "Săgetător", "Nyilas"],
  ["Capricorn", "Capricorne", "Capricornio", "Capricórnio", "Steinbock", "Capricorno", "Steenbok", "Koziorożec", "Oğlak", "Stenbocken", "Stenbukken", "Steinbukken", "Kauris", "Kozoroh", "Bak"],
  ["Aquarius", "Verseau", "Acuario", "Aquário", "Wassermann", "Acquario", "Waterman", "Wodnik", "Kova", "Vattumannen", "Vandmanden", "Vannmannen", "Vesimies", "Vodnář", "Vărsător", "Vízöntő"],
  ["Pisces", "Poissons", "Piscis", "Peixes", "Fische", "Pesci", "Vissen", "Ryby", "Balık", "Fiskarna", "Fiskene", "Kalat", "Pești", "Halak"],
];

// Month names in the same languages, from the browser's own locale data.
const LOCALES = ["en", "fr", "es", "pt", "de", "it", "nl", "pl", "tr", "sv", "da", "nb", "fi", "id", "cs", "ro", "hu"];
const MONTH_WORDS: string[][] = Array.from({ length: 12 }, (_, m) => {
  const names = new Set<string>();
  for (const locale of LOCALES)
    for (const month of ["long", "short"] as const)
      names.add(new Intl.DateTimeFormat(locale, { month, timeZone: "UTC" }).format(Date.UTC(2024, m, 15)));
  return [...names];
});

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Index of the list whose word is closest to `raw`, tolerating a few misread letters. */
function closest(raw: string, lists: string[][]): number {
  const text = fold(raw);
  if (text.length < 2) return -1;
  let best = -1, bestScore = Infinity;
  lists.forEach((words, i) => {
    for (const w of words) {
      const target = fold(w);
      const d = distance(text, target);
      const allowed = target.length <= 3 ? 0 : target.length <= 5 ? 1 : 2; // short words must match exactly
      if (d <= allowed && d < bestScore) { best = i; bestScore = d; }
    }
  });
  return best;
}

const sameRow = (a: OcrWord, b: OcrWord) => Math.abs(a.y - b.y) < Math.max(a.h, b.h) * 0.6;
const join = (words: OcrWord[]) => [...words].sort((a, b) => a.x - b.x).map((w) => w.text).join(" ").trim();
const isAge = (w: OcrWord) => /^(1[89]|[2-9]\d)$/.test(w.text) && w.x < 0.5 && w.y > 0.2;
const cleanCity = (s: string) => s.replace(/\s+,/g, ",").replace(/[^\p{L}\p{M},.' -]/gu, "").replace(/\s+/g, " ").trim();

/** Is this the twin card (as opposed to "How you're connected")? Decided by layout, not words. */
export const isCardScreen = (page: OcrPage) => page.words.some(isAge) || /close\s*to/i.test(page.text);

export function parseCard(page: OcrPage): ParsedCard {
  const fallback = parseCardText(page.text);
  const age = page.words.find(isAge);
  if (!age) return fallback;

  // Star sign: the right-hand half of the age's row.
  const signRaw = join(page.words.filter((w) => w !== age && sameRow(w, age) && w.x >= 0.5));
  const signIndex = closest(signRaw, SIGN_WORDS);

  // Join date: the year sits in the right column of a later row; listening time is that row's left half.
  const year = page.words.find((w) => /^(19|20)\d\d$/.test(w.text) && w.y > age.y && w.x >= 0.45);
  const dateRow = year ? page.words.filter((w) => w !== year && sameRow(w, year)) : [];
  const monthRaw = dateRow.filter((w) => w.x >= 0.5).map((w) => w.text);
  const monthIndex = monthRaw.map((t) => (/^\d{1,2}$/.test(t) && +t >= 1 && +t <= 12 ? +t - 1 : closest(t, MONTH_WORDS))).find((i) => i >= 0) ?? -1;
  const listensRaw = join(dateRow.filter((w) => w.x < 0.5));

  // City: group everything above the age into rows. The row just above is the labels;
  // the one or two rows above that are the city ("Auckland," / "New Zealand").
  const rows: OcrWord[][] = [];
  for (const w of page.words.filter((w) => w.y < age.y && w.y > 0.12 && !sameRow(w, age)).sort((a, b) => a.y - b.y)) {
    const last = rows[rows.length - 1];
    if (last && sameRow(last[0], w)) last.push(w);
    else rows.push([w]);
  }
  const texts = rows.map(join);
  const n = texts.length - 1; // index of the label row
  let city = "";
  if (n >= 1) {
    const one = texts[n - 1], two = n >= 2 ? texts[n - 2] : "";
    city = !one.includes(",") && /,\s*$/.test(two) ? `${two} ${one}` : one;
  }

  return {
    city: cleanCity(city) || fallback.city,
    age: Number(age.text),
    sign: signIndex >= 0 ? SIGNS[signIndex] : fallback.sign,
    listens: LISTENS.find((l) => fold(l) === fold(listensRaw)) ?? fallback.listens,
    joinedMonth: monthIndex >= 0 ? monthIndex + 1 : fallback.joinedMonth,
    joinedYear: year ? Number(year.text) : fallback.joinedYear,
  };
}

const find = (text: string, words: readonly string[]) => words.find((w) => new RegExp(`\\b${w}\\b`, "i").test(text)) ?? "";

/** English keyword parsing, used when the layout pass cannot find its anchors. */
function parseCardText(text: string): ParsedCard {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const sign = find(text, SIGNS);
  let city = "";
  const start = lines.findIndex((l) => /close\s*to/i.test(l));
  if (start >= 0) {
    const parts: string[] = [lines[start].replace(/.*close\s*to/i, "").trim()];
    for (const l of lines.slice(start + 1, start + 4)) {
      if (/\b(age|star|sign)\b/i.test(l)) break;
      parts.push(l);
    }
    city = cleanCity(parts.filter(Boolean).join(" "));
  }
  const signLine = sign ? lines.find((l) => l.toLowerCase().includes(sign.toLowerCase())) : undefined;
  const ageMatch = signLine?.match(/\b(1[89]|[2-9]\d)\b/) ?? text.replace(/20\d\d/g, "").match(/^\s*(1[89]|[2-9]\d)\b/m);
  const joined = text.match(new RegExp(`(${MONTHS.join("|")})\\s+(20[0-2]\\d)`, "i"));
  return {
    city,
    age: ageMatch ? Number(ageMatch[1]) : null,
    sign,
    listens: find(text, LISTENS),
    joinedMonth: joined ? MONTHS.findIndex((m) => m.toLowerCase() === joined[1].toLowerCase()) + 1 : null,
    joinedYear: joined ? Number(joined[2]) : null,
  };
}

export type ParsedLink = { artist1: string; artist2: string; sharedCount: number | null; genre: string };

/**
 * The "How you're connected" screen is one sentence, so only its number can be read in any
 * language: "N of your top artists are the same". Artists and genre are read from English only.
 */
export function parseLink(page: OcrPage): ParsedLink {
  const flat = page.text.replace(/\s+/g, " ");
  const hop = flat.match(/hop from (.+?) to (.+?) without/i);
  const genre = flat.match(/share (.+?) as a ?top genre/i);
  const english = flat.match(/(\d+) of your top artists/i);
  const anyNumber = page.words.find((w) => w.y > 0.35 && /^\d{1,3}$/.test(w.text));
  const count = english ? Number(english[1]) : anyNumber ? Number(anyNumber.text) : null;
  return { artist1: hop?.[1].trim() ?? "", artist2: hop?.[2].trim() ?? "", sharedCount: count, genre: genre?.[1].trim() ?? "" };
}
