import { LISTENS, MONTHS, SIGNS } from "./types";

export type ParsedCard = {
  city: string;
  age: number | null;
  sign: string;
  listens: string;
  joinedMonth: number | null;
  joinedYear: number | null;
};

const find = (text: string, words: readonly string[]) =>
  words.find((w) => new RegExp(`\\b${w}\\b`, "i").test(text)) ?? "";

/** Pulls the twin details out of the OCR text of a Wrapped "audio twin" card. */
export function parseCard(text: string): ParsedCard {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const sign = find(text, SIGNS);

  // City: everything between "...close to" and the "Age / Star sign" row.
  let city = "";
  const start = lines.findIndex((l) => /close\s*to/i.test(l));
  if (start >= 0) {
    const parts: string[] = [lines[start].replace(/.*close\s*to/i, "").trim()];
    for (const l of lines.slice(start + 1, start + 4)) {
      if (/\b(age|star|sign)\b/i.test(l)) break;
      parts.push(l);
    }
    city = parts.filter(Boolean).join(" ").replace(/\s+,/g, ",").replace(/[^\p{L}\p{M},.' -]/gu, "").trim();
  }

  // Age: the number on the same line as the star sign, else the first plausible one.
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

/** Pulls the details out of the "How you're connected" screen. */
export function parseLink(text: string): ParsedLink {
  const flat = text.replace(/\s+/g, " ");
  const hop = flat.match(/hop from (.+?) to (.+?) without/i);
  const count = flat.match(/(\d+) of your top artists/i);
  const genre = flat.match(/share (.+?) as a ?top genre/i);
  return {
    artist1: hop?.[1].trim() ?? "",
    artist2: hop?.[2].trim() ?? "",
    sharedCount: count ? Number(count[1]) : null,
    genre: genre?.[1].trim() ?? "",
  };
}

export const isLinkScreen = (text: string) => /hop from|how you.?re connected|top artists are the same/i.test(text);
