import Link from "next/link";
import SignalView, { type Hit } from "@/components/SignalView";
import { store } from "@/lib/store";
import { MONTHS } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your signal | Spot My Twin", robots: { index: false } };

const joined = (m: number | null, y: number | null) => (y ? `${m ? MONTHS[m - 1] + " " : ""}${y}` : "");

export default async function SignalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = store();
  const me = await db.getSignalByToken(token);
  if (!me) {
    return (
      <main className="page">
        <header className="bar"><Link href="/" className="brand">Spot My Twin</Link></header>
        <h2>Nothing on this <em>frequency</em></h2>
        <p className="lede">This signal does not exist or was taken off air.</p>
        <div className="cta"><Link className="btn" href="/">Start a new signal</Link></div>
      </main>
    );
  }

  const matches = await db.getMatchesFor(me.id);
  const others = await db.getSignalsByIds(matches.map((m) => (m.a_id === me.id ? m.b_id : m.a_id)));
  const hits: Hit[] = matches.flatMap((m) => {
    const iAmA = m.a_id === me.id;
    const other = others.find((o) => o.id === (iAmA ? m.b_id : m.a_id));
    if (!other) return [];
    const mine = iAmA ? m.a_confirmed : m.b_confirmed;
    const theirs = iAmA ? m.b_confirmed : m.a_confirmed;
    return [{
      id: m.id,
      who: `${other.self_age}, ${other.self_sign}, near ${other.self_city}`,
      theirCard: [`${other.twin_age}`, other.twin_sign, `close to ${other.twin_city}`, joined(other.twin_joined_month, other.twin_joined_year) && `joined ${joined(other.twin_joined_month, other.twin_joined_year)}`].filter(Boolean).join(", "),
      sharedArtists: other.artists.filter((a) => me.artists.some((b) => b.toLowerCase() === a.toLowerCase())),
      sameCount: me.shared_count != null && me.shared_count === other.shared_count ? me.shared_count : null,
      mine, theirs,
      email: mine && theirs ? other.email : null, // only revealed once both have confirmed
      instagram: mine && theirs ? other.instagram : null,
      note: mine && theirs ? other.note : null,
    }];
  });

  return (
    <SignalView
      token={token}
      email={me.email}
      looking={{
        city: me.twin_city, age: me.twin_age, sign: me.twin_sign,
        listens: me.twin_listens ?? "", joined: joined(me.twin_joined_month, me.twin_joined_year),
      }}
      hits={hits}
    />
  );
}
