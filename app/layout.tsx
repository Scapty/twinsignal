import type { Metadata, Viewport } from "next";
import "@fontsource/big-shoulders-display/latin-800";
import "@fontsource/big-shoulders-display/latin-900";
import "@fontsource/dm-sans/latin-400";
import "@fontsource/dm-sans/latin-500";
import "@fontsource/dm-sans/latin-700";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Spot My Twin: find your Wrapped audio twin",
  description:
    "Wrapped told you your audio twin exists. It did not tell you who. Put your signal on air and get an email the moment your twin shows up.",
  twitter: { card: "summary_large_image" },
  openGraph: { title: "Spot My Twin", description: "Find your Wrapped audio twin. We email you when they show up." },
};
export const viewport: Viewport = { themeColor: "#0b0d0b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
