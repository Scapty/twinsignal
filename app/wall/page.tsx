import Link from "next/link";
import { store } from "@/lib/store";
import { MONTHS } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "The wall | Spot My Twin", description: "Everyone looking for their audio twin. Is one of them looking for you?" };

export default async function Wall({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const city = ((await searchParams).city ?? "").trim().slice(0, 60);
  const db = store();
  const [items, count] = await Promise.all([db.listWall(city, 60).catch(() => []), db.countSignals().catch(() => 0)]);

  return (
    <main className="page">
      <header className="bar">
        <Link href="/" className="brand">Spot My Twin</Link>
        <Link href="/" className="chip">Add my search</Link>
      </header>
      <h2>Is someone looking <em>for you?</em></h2>
      <p className="lede">
        {count > 0 ? `${count.toLocaleString("en")} ${count === 1 ? "person is" : "people are"} looking for their audio twin. ` : ""}
        Each card describes the twin somebody is trying to find. Search the big city nearest to you.
      </p>
      <form className="search" action="/wall">
        <input name="city" defaultValue={city} placeholder="City or country" aria-label="City or country" autoComplete="off" />
        <button className="btn">Search</button>
      </form>

      {items.length === 0 && (
        <p className="note">{city ? `Nobody is looking near “${city}” yet. ` : "The wall is empty for now. "}Put your own search up and we email you when your twin arrives.</p>
      )}
      <ul className="wall">
        {items.map((s) => (
          <li key={s.id}>
            <span className="tag dim">Close to {s.twin_city}</span>
            <strong>{s.twin_age} · {s.twin_sign}</strong>
            <span className="dim">
              {[s.twin_listens && `${s.twin_listens} listener`, s.twin_joined_year && `on Spotify since ${s.twin_joined_month ? MONTHS[s.twin_joined_month - 1] + " " : ""}${s.twin_joined_year}`].filter(Boolean).join(", ")}
            </span>
            {(s.artists.length > 0 || s.genre) && (
              <span className="dim">{[s.artists.join(" → "), s.genre].filter(Boolean).join(" · ")}</span>
            )}
            <Link className="btn small" href="/">That’s me</Link>
          </li>
        ))}
      </ul>
      <p className="note">“That’s me” takes you to add your own screenshots. If your card describes them too, you are both emailed.</p>
      <footer><span>Fan-made. Not affiliated with Spotify.</span><Link href="/about">Privacy and how it works</Link></footer>
    </main>
  );
}
