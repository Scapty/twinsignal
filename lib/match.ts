import { distanceKm, norm } from "./cities";
import type { Signal } from "./types";

// A card says "close to <city>", so the person can live well outside it.
const MAX_KM = 250;

/**
 * Does `card` (what one person's Wrapped says about their twin) describe `person`?
 * Returns a score, or null when it clearly does not.
 */
function describes(card: Signal, person: Signal): number | null {
  if (card.twin_sign !== person.self_sign) return null;
  // Spotify's age and the age someone types can be a birthday apart.
  if (Math.abs(card.twin_age - person.self_age) > 1) return null;

  let score = 3;
  if (card.twin_lat != null && card.twin_lon != null) {
    const km = distanceKm(card.twin_lat, card.twin_lon, person.self_lat, person.self_lon);
    if (km > MAX_KM) return null;
    if (km <= 60) score += 1;
  } else if (card.twin_cc) {
    // City name not recognised (often a card in another language): fall back to the country.
    if (card.twin_cc !== person.self_city.split(", ").pop()) return null;
    score -= 1;
  } else if (norm(card.twin_city.split(",")[0]) !== norm(person.self_city.split(",")[0])) {
    return null; // nothing recognised: only an exact name match counts
  }

  // Join date is optional on the person's side: most people do not remember it.
  if (person.self_joined_year && card.twin_joined_year) {
    const same = person.self_joined_year === card.twin_joined_year &&
      (!person.self_joined_month || !card.twin_joined_month || person.self_joined_month === card.twin_joined_month);
    score += same ? 3 : -1;
  }
  return score;
}

/** Two signals match when each one's card describes the other person. */
export function scoreMatch(a: Signal, b: Signal): number | null {
  const ab = describes(a, b);
  const ba = describes(b, a);
  if (ab == null || ba == null) return null;
  const mine = new Set(a.artists.map(norm));
  const shared = b.artists.filter((x) => mine.has(norm(x))).length;
  // Both twins see the same "How you're connected" screen, as far as we know.
  const sameCount = a.shared_count != null && a.shared_count === b.shared_count ? 3 : 0;
  const sameGenre = a.genre && b.genre && norm(a.genre) === norm(b.genre) ? 2 : 0;
  return ab + ba + shared * 2 + sameCount + sameGenre;
}
