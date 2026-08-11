import type { Metadata } from "next";
import { JetBrains_Mono, Special_Elite } from "next/font/google";
import Providers from "@/components/Providers";
import "./globals.css";

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-ticket-mono",
  display: "swap",
});

const specialElite = Special_Elite({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-ticket-display",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.siham.dev"),
  title: "Siham Yimam | Software Developer & AI Specialist",
  description:
    "Portfolio of Siham Yimam — Software Developer & AI Specialist building web apps with React, Next.js, Node.js, and AI agents.",
  keywords: ["Siham Yimam", "Siham", "Software Engineer", "Full-Stack Developer", "AI Specialist", "Portfolio"],
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/apple-icon.png",
  },
  openGraph: {
    title: "Siham Yimam | Software Developer & AI Specialist",
    description: "Portfolio of Siham Yimam — Software Developer & AI Specialist building web apps with React, Next.js, Node.js, and AI agents.",
    url: "https://www.siham.dev",
    siteName: "Siham Yimam Portfolio",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Siham Yimam Logo",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Siham Yimam | Software Developer & AI Specialist",
    description: "Portfolio of Siham Yimam — Software Developer & AI Specialist building web apps with React, Next.js, Node.js, and AI agents.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const themeInitScript = `
(function () {
  try {
    var stored = localStorage.getItem("portfolio-theme");
    var theme = stored === "classic" || stored === "ticket" ? stored : "ticket";
    document.documentElement.setAttribute("data-theme", theme);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "ticket");
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`h-full antialiased ${jetbrainsMono.variable} ${specialElite.variable}`}
      data-theme="ticket"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
