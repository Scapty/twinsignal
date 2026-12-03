import Link from "next/link";

export const metadata = { title: "How it works | Spot My Twin" };

const QA: [string, string[]][] = [
  ["What is an audio twin?", [
    "In Wrapped 2026, Spotify tells you about one stranger whose listening is close to yours: the city they are near, their age, star sign, when they listen and when they joined. It gives you no name and no way to reach them.",
  ]],
  ["How does Spot My Twin find mine?", [
    "You enter what your card says about your twin, and a few of the same facts about yourself. Your twin does the same. When your card describes them and their card describes you, both of you get an email.",
    "Nothing is revealed at that point. Each of you confirms, and only then do you see each other's email address.",
  ]],
  ["Will it definitely work?", [
    "No. It only works if your twin signs up here too, which is why sharing your search card matters. It also assumes twins are mutual, meaning that if they are your twin, you are theirs. Spotify has not confirmed that.",
  ]],
  ["What happens to my screenshot?", [
    "It is read by code running in your browser. The image is never sent to us or to anyone else.",
  ]],
  ["What do you store?", [
    "The twin details you confirm, your age, star sign, the big city you picked, your join date if you gave it, your email, and your Instagram handle and note if you added them. No account, no Spotify login, no tracking, no ads.",
    "Your search, which describes your twin and not you, appears on the public wall unless you untick that box.",
    "Your email is used only to tell you about a match. Your email, Instagram and note are shown to one person only, after you both confirm. You can delete everything from your signal page at any time.",
  ]],
  ["Who can use it?", ["Adults only. Spotify gives audio twins to listeners aged 18 and over, and so do we."]],
  ["Is this made by Spotify?", ["No. Spot My Twin is a fan project. It is not affiliated with, endorsed by, or connected to Spotify."]],
];

export default function About() {
  return (
    <main className="page faq">
      <header className="bar">
        <Link href="/" className="brand">Spot My Twin</Link>
        <Link href="/" className="chip">Back</Link>
      </header>
      <h2>How it <em>works</em></h2>
      {QA.map(([q, a]) => (
        <section key={q}>
          <h3>{q}</h3>
          {a.map((p) => <p key={p}>{p}</p>)}
        </section>
      ))}
      <div className="cta"><Link className="btn" href="/">Find my audio twin</Link></div>
      <footer><span>Fan-made. Not affiliated with Spotify.</span></footer>
    </main>
  );
}
