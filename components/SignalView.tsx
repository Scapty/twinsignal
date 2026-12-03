"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Waves from "./Waves";

export type Hit = { id: string; who: string; theirCard: string; sharedArtists: string[]; sameCount: number | null; mine: boolean; theirs: boolean; email: string | null; instagram: string | null; note: string | null };
type Looking = { city: string; age: number; sign: string; listens: string; joined: string };

/** Draws the 1080x1920 story card people post to help their twin find them. */
async function storyCard(l: Looking): Promise<Blob> {
  await document.fonts.ready;
  const c = document.createElement("canvas");
  c.width = 1080; c.height = 1920;
  const x = c.getContext("2d")!;
  x.fillStyle = "#0b0d0b"; x.fillRect(0, 0, 1080, 1920);
  const wave = (color: string, f: number, ph: number, width: number, alpha: number) => {
    x.beginPath();
    for (let px = 0; px <= 1080; px += 4) {
      const u = px / 1080;
      const y = 1250 + 190 * Math.sin(Math.PI * u) ** 1.4 * (Math.sin(u * 9 * f + ph) * 0.55 + Math.sin(u * 23 * f + ph * 1.7) * 0.27 + Math.sin(u * 47 * f) * 0.1);
      if (px) x.lineTo(px, y); else x.moveTo(px, y);
    }
    x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = width; x.stroke(); x.globalAlpha = 1;
  };
  wave("#f3f1ea", 1.3, 2.6, 4, 0.7);
  wave("#1ed760", 1, 0, 6, 1);

  const mono = (size: number) => `600 ${size}px "DM Sans", sans-serif`;
  const display = (size: number) => `900 ${size}px "Big Shoulders Display", Impact, sans-serif`;
  x.textBaseline = "top";
    x.fillStyle = "#f3f1ea"; x.font = mono(34); x.fillText("SPOT MY TWIN", 76, 152);
  x.font = display(210);
  ["LOOKING", "FOR MY"].forEach((t, i) => x.fillText(t, 76, 270 + i * 178));
  x.fillStyle = "#1ed760"; x.fillText("AUDIO TWIN", 76, 626);

  // Shrink the city until it fits the card width.
  x.fillStyle = "#f3f1ea";
  let size = 120;
  const city = l.city.toUpperCase();
  do { x.font = display(size); size -= 6; } while (x.measureText(city).width > 930 && size > 48);
  x.font = mono(34); x.fillStyle = "#8d918a"; x.fillText("LAST HEARD CLOSE TO", 76, 880);
  x.fillStyle = "#f3f1ea"; x.font = display(size + 6); x.fillText(city, 76, 930);
  x.font = display(120); x.fillText(`${l.age} · ${l.sign.toUpperCase()}`, 76, 1470);
  x.font = mono(34); x.fillStyle = "#8d918a";
  x.fillText([l.joined && `JOINED ${l.joined.toUpperCase()}`, l.listens && `LISTENS: ${l.listens.toUpperCase()}`].filter(Boolean).join("  ·  "), 76, 1620);
  x.fillStyle = "#1ed760"; x.font = mono(40);
  x.fillText(`IS THIS YOU? ${location.host.toUpperCase()}`, 76, 1760);
  return new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
}

export default function SignalView({ token, email, looking, hits }: { token: string; email: string; looking: Looking; hits: Hit[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState(false);
  const locked = hits.some((h) => h.email);

  useEffect(() => {
    try { localStorage.setItem("spotmytwin", token); } catch {}
    // While waiting, quietly check for a twin every minute.
    const id = setInterval(() => document.visibilityState === "visible" && router.refresh(), 60000);
    return () => clearInterval(id);
  }, [token, router]);

  const post = async (path: string, body: object) =>
    fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  async function confirm(id: string) {
    setBusy(id);
    await post("/api/confirm", { token, matchId: id });
    router.refresh();
    setBusy("");
  }
  async function share() {
    setBusy("share");
    const file = new File([await storyCard(looking)], "spot-my-twin.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: `Looking for my audio twin. Is this you? ${location.origin}` }).catch(() => {});
    } else {
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
      a.click();
      URL.revokeObjectURL(a.href);
    }
    setBusy("");
  }
  async function remove() {
    if (!confirmDelete()) return;
    await post("/api/delete", { token });
    try { localStorage.removeItem("spotmytwin"); } catch {}
    router.push("/");
  }
  const confirmDelete = () => window.confirm("Take your signal off air and delete everything you entered?");

  return (
    <main className="page">
      <header className="bar">
        <Link href="/" className="brand">Spot My Twin</Link>
        <span className="chip">{locked ? "Locked" : hits.length ? "Signal picked up" : "On air"}</span>
      </header>

      <h1>{locked ? <>Signal <em>locked.</em></> : hits.length ? <>We picked up <em>a signal.</em></> : <>You are <em>on air.</em></>}</h1>
      <Waves tune={locked ? 1 : hits.length ? 0.86 : 0} solo={!hits.length} />

      {hits.map((h) => (
        <section key={h.id} className={h.email ? "hit locked" : "hit"}>
          <p className="tag">{h.email ? "Your audio twin" : "Possible twin"}</p>
          <h2>{h.who}</h2>
          <p className="dim">Their card says their twin is: {h.theirCard}.{h.sharedArtists.length > 0 && ` You both named ${h.sharedArtists.join(" and ")}.`}{h.sameCount != null && ` You both have ${h.sameCount} top artists in common.`}</p>
          {h.email ? (
            <>
              {h.note && <p className="quote">“{h.note}”</p>}
              <p>You both confirmed. Say hi:<br /><a className="mail" href={`mailto:${h.email}`}>{h.email}</a>
                {h.instagram && <><br /><a className="mail" href={`https://instagram.com/${h.instagram}`} target="_blank" rel="noreferrer">@{h.instagram} on Instagram</a></>}</p>
            </>
          ) : h.mine ? (
            <p>You confirmed. Waiting for them to do the same. We will email you.</p>
          ) : (
            <div className="actions">
              <button className={h.email ? "btn light" : "btn"} disabled={busy === h.id} onClick={() => confirm(h.id)}>That is me</button>
              <span className="note" style={{ margin: 0 }}>{h.theirs ? "They already confirmed. " : ""}Your emails are swapped only when both of you confirm.</span>
            </div>
          )}
        </section>
      ))}

      {!hits.length && (
        <p className="lede">
          No twin on this frequency yet. The moment theirs shows up, we email <strong>{email}</strong>. Your twin has to find this site too, so post your card.
        </p>
      )}

      <ul className="readout">
        <li><span className="k">Looking for</span><span className="v">{looking.age} · {looking.sign}</span></li>
        <li><span className="k">Close to</span><span className="v">{looking.city}</span></li>
        {looking.joined && <li><span className="k">Joined</span><span className="v">{looking.joined}</span></li>}
      </ul>

      <div className="actions">
        <button className="btn" disabled={busy === "share"} onClick={share}>Share my search card</button>
        <button className="link" onClick={async () => { await navigator.clipboard.writeText(location.href); setCopied(true); }}>
          {copied ? "Link copied" : "Copy my private link"}
        </button>
      </div>
      <p className="note">This page is your key. Keep the link: it is the only way back to your signal from another device.</p>

      <footer>
        <span>Fan-made. Not affiliated with Spotify.</span>
        <button className="link" onClick={remove}>Take my signal off air</button>
      </footer>
    </main>
  );
}
