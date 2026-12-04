import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Match, Signal } from "./types";
import { alertOwner } from "./email";

export type NewSignal = Omit<Signal, "id" | "token" | "created_at">;

/** What the public wall shows: the description of the twin being looked for, never the person looking. */
export type WallItem = Pick<Signal, "id" | "twin_city" | "twin_age" | "twin_sign" | "twin_listens" | "twin_joined_month" | "twin_joined_year" | "artists" | "genre">;
const WALL = "id,twin_city,twin_age,twin_sign,twin_listens,twin_joined_month,twin_joined_year,artists,genre";

export interface Store {
  listWall(city: string, limit: number): Promise<WallItem[]>;
  createSignal(s: NewSignal): Promise<Signal>;
  getSignalByToken(token: string): Promise<Signal | null>;
  getSignalByEmail(email: string): Promise<Signal | null>;
  getSignalsByIds(ids: string[]): Promise<Signal[]>;
  deleteSignal(token: string): Promise<void>;
  /** Cheap pre-filter on sign and age; the real check is scoreMatch(). */
  findCandidates(s: Signal): Promise<Signal[]>;
  createMatch(aId: string, bId: string, score: number): Promise<Match>;
  getMatchesFor(signalId: string): Promise<Match[]>;
  getMatch(id: string): Promise<Match | null>;
  confirmMatch(id: string, side: "a" | "b"): Promise<Match>;
  countSignals(): Promise<number>;
}

const newToken = () => randomBytes(24).toString("base64url");

function supabaseStore(db: SupabaseClient): Store {
  const one = async <T>(q: PromiseLike<{ data: T | null; error: { message: string } | null }>) => {
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return data;
  };
  return {
    createSignal: async (s) => {
      // If the database is behind the code (a column from a later release is missing),
      // drop that column and try again rather than refusing the signup.
      const row: Record<string, unknown> = { ...s, token: newToken() };
      for (let attempt = 0; ; attempt++) {
        const { data, error } = await db.from("signals").insert(row).select().single();
        if (!error) return data as Signal;
        const missing = error.code === "PGRST204" ? error.message.match(/'(\w+)' column/)?.[1] : undefined;
        if (!missing || !(missing in row) || attempt > 8) throw new Error(error.message);
        console.error(`signals.${missing} is missing in the database: run supabase/schema.sql`);
        await alertOwner("A database column is missing", `signals.${missing} does not exist, so it is not being saved. Run supabase/schema.sql in the Supabase SQL editor.`);
        delete row[missing];
      }
    },
    getSignalByToken: (token) => one<Signal>(db.from("signals").select().eq("token", token).maybeSingle()),
    getSignalByEmail: (email) => one<Signal>(db.from("signals").select().eq("email", email).maybeSingle()),
    getSignalsByIds: async (ids) => (ids.length ? (await one<Signal[]>(db.from("signals").select().in("id", ids))) ?? [] : []),
    deleteSignal: async (token) => void (await one(db.from("signals").delete().eq("token", token))),
    findCandidates: async (s) =>
      (await one<Signal[]>(
        db.from("signals").select()
          .eq("self_sign", s.twin_sign).gte("self_age", s.twin_age - 1).lte("self_age", s.twin_age + 1)
          .eq("twin_sign", s.self_sign).gte("twin_age", s.self_age - 1).lte("twin_age", s.self_age + 1)
          .neq("id", s.id).limit(200),
      )) ?? [],
    createMatch: async (a_id, b_id, score) => (await one<Match>(db.from("matches").insert({ a_id, b_id, score }).select().single()))!,
    getMatchesFor: async (id) => (await one<Match[]>(db.from("matches").select().or(`a_id.eq.${id},b_id.eq.${id}`).order("score", { ascending: false }))) ?? [],
    getMatch: (id) => one<Match>(db.from("matches").select().eq("id", id).maybeSingle()),
    confirmMatch: async (id, side) => (await one<Match>(db.from("matches").update({ [`${side}_confirmed`]: true }).eq("id", id).select().single()))!,
    listWall: async (city, limit) => {
      let q = db.from("signals").select(WALL).eq("listed", true);
      if (city) q = q.ilike("twin_city", `%${city.replace(/[%_\\]/g, "")}%`);
      return (await one<WallItem[]>(q.order("created_at", { ascending: false }).limit(limit))) ?? [];
    },
    countSignals: async () => {
      const { count, error } = await db.from("signals").select("id", { count: "exact", head: true });
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
  };
}

/** Local development only: a JSON file, so the site runs without a database. */
function fileStore(): Store {
  const path = ".data/db.json";
  const load = (): { signals: Signal[]; matches: Match[] } =>
    existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { signals: [], matches: [] };
  const save = (d: unknown) => (mkdirSync(".data", { recursive: true }), writeFileSync(path, JSON.stringify(d, null, 1)));
  return {
    async createSignal(s) {
      const d = load();
      const row: Signal = { ...s, id: randomUUID(), token: newToken(), created_at: new Date().toISOString() };
      d.signals.push(row);
      save(d);
      return row;
    },
    getSignalByToken: async (token) => load().signals.find((s) => s.token === token) ?? null,
    getSignalByEmail: async (email) => load().signals.find((s) => s.email === email) ?? null,
    getSignalsByIds: async (ids) => load().signals.filter((s) => ids.includes(s.id)),
    async deleteSignal(token) {
      const d = load();
      const gone = d.signals.find((s) => s.token === token);
      if (!gone) return;
      save({ signals: d.signals.filter((s) => s !== gone), matches: d.matches.filter((m) => m.a_id !== gone.id && m.b_id !== gone.id) });
    },
    findCandidates: async (s) =>
      load().signals.filter((o) =>
        o.id !== s.id && o.self_sign === s.twin_sign && Math.abs(o.self_age - s.twin_age) <= 1 &&
        o.twin_sign === s.self_sign && Math.abs(o.twin_age - s.self_age) <= 1),
    async createMatch(a_id, b_id, score) {
      const d = load();
      const row: Match = { id: randomUUID(), a_id, b_id, score, a_confirmed: false, b_confirmed: false, created_at: new Date().toISOString() };
      d.matches.push(row);
      save(d);
      return row;
    },
    getMatchesFor: async (id) => load().matches.filter((m) => m.a_id === id || m.b_id === id).sort((x, y) => y.score - x.score),
    getMatch: async (id) => load().matches.find((m) => m.id === id) ?? null,
    async confirmMatch(id, side) {
      const d = load();
      const m = d.matches.find((x) => x.id === id)!;
      m[`${side}_confirmed`] = true;
      save(d);
      return m;
    },
    listWall: async (city, limit) =>
      load().signals.filter((s) => s.listed && s.twin_city.toLowerCase().includes(city.toLowerCase())).reverse().slice(0, limit),
    countSignals: async () => load().signals.length,
  };
}

let cached: Store | undefined;
export function store(): Store {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) return (cached = supabaseStore(createClient(url, key, { auth: { persistSession: false } })));
  if (process.env.NODE_ENV === "production" && !process.env.ALLOW_FILE_STORE)
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not set");
  return (cached = fileStore());
}
