import type { Metadata, Viewport } from "next";
import { Figtree, Syne } from "next/font/google";
import "./globals.css";

const display = Syne({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const body = Figtree({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const miniAppEmbed = {
  version: "1",
  imageUrl: "https://farcaster-six.vercel.app/embed.png",
  button: {
    title: "Play Pulse",
    action: {
      type: "launch_miniapp",
      url: "https://farcaster-six.vercel.app",
      name: "Pulse",
      splashImageUrl: "https://farcaster-six.vercel.app/splash.png",
      splashBackgroundColor: "#0c1210",
    },
  },
};

export const metadata: Metadata = {
  title: "Pulse",
  description: "Tap the sweet spot. A simple reaction game for Farcaster.",
  openGraph: {
    title: "Pulse",
    description: "Tap the sweet spot. How long can you last?",
    images: ["https://farcaster-six.vercel.app/og.png"],
  },
  other: {
    "fc:miniapp": JSON.stringify(miniAppEmbed),
    "fc:frame": JSON.stringify(miniAppEmbed),
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0c1210",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full`}>
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
