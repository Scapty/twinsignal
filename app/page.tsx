import Flow from "@/components/Flow";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const db = store();
  const [count, wall] = await Promise.all([db.countSignals().catch(() => 0), db.listWall("", 8).catch(() => [])]);
  // Real searches only: the ticker falls back to slogans when the wall is empty.
  const wanted = wall.map((s) => `Wanted: ${s.twin_age} · ${s.twin_sign} · close to ${s.twin_city}`);
  return <Flow count={count} wanted={wanted} />;
}
