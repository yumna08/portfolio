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
  title: "Siham Yimam | Software Engineer",
  description:
    "Portfolio of Siham Yimam — Software Engineer building web apps with React, Next.js, Node.js, and AI agents.",
  keywords: ["Siham Yimam", "Siham", "Software Engineer", "Full-Stack Developer", "Portfolio"],
  openGraph: {
    title: "Siham Yimam | Software Engineer",
    description: "Portfolio of Siham Yimam — Software Engineer building web apps with React, Next.js, Node.js, and AI agents.",
    url: "https://www.siham.dev",
    siteName: "Siham Yimam Portfolio",
    locale: "en_US",
    type: "website",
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
