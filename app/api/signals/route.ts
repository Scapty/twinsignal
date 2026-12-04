import { findCity, resolveCardCity } from "@/lib/cities";
import { alertOwner, emailSignalPickedUp, emailYourLink } from "@/lib/email";
import { scoreMatch } from "@/lib/match";
import { store, type NewSignal } from "@/lib/store";
import { LISTENS, SIGNS } from "@/lib/types";

const bad = (error: string, status = 400) => Response.json({ error }, { status });
const int = (v: unknown, min: number, max: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};
const isSign = (v: unknown): v is string => (SIGNS as readonly string[]).includes(v as string);

export async function POST(req: Request) {
  try {
    return await handle(req);
  } catch (err) {
    // Always answer in JSON, so the form can show a message instead of a parsing error.
    console.error("signup failed:", err);
    await alertOwner("Signups are failing", err);
    return bad("Something went wrong on our side. Please try again in a minute.", 500);
  }
}

async function handle(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body?.twin || !body?.self) return bad("Bad request");
  if (body.website) return Response.json({ token: "ok" }); // honeypot field, only bots fill it

  const email = String(body.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) return bad("That email does not look right.");

  if (body.instagram && !/^@?[A-Za-z0-9._]{1,30}$/.test(String(body.instagram).trim())) return bad("That Instagram handle does not look right.");
  const { twin, self } = body;
  const twinAge = int(twin.age, 18, 99);
  const selfAge = int(self.age, 18, 99);
  if (selfAge == null) return bad("Audio twins are 18+ only, so enter your age (18 or over).");
  if (twinAge == null) return bad("Check your twin's age.");
  if (!isSign(twin.sign) || !isSign(self.sign)) return bad("Pick both star signs.");
  const twinCity = String(twin.city ?? "").trim().slice(0, 80);
  if (twinCity.length < 2) return bad("Enter the city on your twin's card.");
  const selfCity = findCity(String(self.cityName ?? ""), String(self.cityCc ?? ""));
  if (!selfCity) return bad("Pick your nearest big city from the list.");

  const db = store();
  const existing = await db.getSignalByEmail(email);
  if (existing) {
    await emailYourLink(email, existing.token);
    return bad("This email already has a signal on air. We just sent you the link to it.", 409);
  }

  const card = resolveCardCity(twinCity);
  const row: NewSignal = {
    email,
    twin_city: twinCity,
    twin_lat: card.city?.lat ?? null,
    twin_lon: card.city?.lon ?? null,
    twin_cc: card.cc,
    twin_age: twinAge,
    twin_sign: twin.sign,
    twin_listens: (LISTENS as readonly string[]).includes(twin.listens) ? twin.listens : null,
    twin_joined_month: int(twin.joinedMonth, 1, 12),
    twin_joined_year: int(twin.joinedYear, 2006, 2026),
    artists: (Array.isArray(twin.artists) ? twin.artists : [])
      .map((a: unknown) => String(a).trim().slice(0, 60)).filter(Boolean).slice(0, 4),
    shared_count: int(twin.sharedCount, 1, 500),
    genre: String(twin.genre ?? "").trim().slice(0, 60) || null,
    instagram: String(body.instagram ?? "").trim().replace(/^@/, "").toLowerCase().match(/^[a-z0-9._]{1,30}$/)?.[0] ?? null,
    note: String(body.note ?? "").trim().slice(0, 140) || null,
    listed: body.listed !== false,
    self_city: `${selfCity.name}, ${selfCity.cc}`,
    self_lat: selfCity.lat,
    self_lon: selfCity.lon,
    self_age: selfAge,
    self_sign: self.sign,
    self_joined_month: int(self.joinedMonth, 1, 12),
    self_joined_year: int(self.joinedYear, 2006, 2026),
  };
  const signal = await db.createSignal(row);

  // Anyone already on air whose card describes this person, and vice versa.
  let matches = 0;
  for (const other of await db.findCandidates(signal)) {
    const score = scoreMatch(signal, other);
    if (score == null) continue;
    await db.createMatch(other.id, signal.id, score);
    await emailSignalPickedUp(other.email, other.token, `${signal.self_age}, ${signal.self_sign}, near ${signal.self_city}`);
    if (++matches >= 5) break;
  }
  return Response.json({ token: signal.token, matches });
}
