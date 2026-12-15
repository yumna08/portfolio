import type { Metadata } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import Providers from "@/components/Providers";
import { getPublishedPortfolio } from "@/lib/cms-store";
import { DEFAULT_SITE_SETTINGS } from "@/lib/portfolio-schema";
import "./globals.css";

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  weight: "100 800",
  variable: "--font-ticket-mono",
  display: "swap",
});

const specialElite = localFont({
  src: "./fonts/special-elite-latin.woff2",
  weight: "400",
  variable: "--font-ticket-display",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getPublishedPortfolio();
  const settings = profile.siteSettings ?? DEFAULT_SITE_SETTINGS;
  const title = settings.seoTitle || DEFAULT_SITE_SETTINGS.seoTitle;
  const description = settings.seoDescription || DEFAULT_SITE_SETTINGS.seoDescription;
  const ogImage = settings.ogImageUrl || DEFAULT_SITE_SETTINGS.ogImageUrl;

  return {
    metadataBase: new URL("https://www.siham.dev"),
    alternates: {
      canonical: "/",
    },
    title,
    description,
    keywords: [
      profile.name,
      "Siham",
      "Software Engineer",
      "Full-Stack Developer",
      "AI Specialist",
      "Portfolio",
    ],
    icons: {
      icon: "/icon.png",
      shortcut: "/icon.png",
      apple: "/apple-icon.png",
    },
    openGraph: {
      title,
      description,
      url: "https://www.siham.dev",
      siteName: `${profile.name} Portfolio`,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `${profile.name} Portfolio`,
        },
      ],
      locale: "en_US",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

function buildThemeInitScript(defaultTheme: "ticket" | "classic") {
  return `
(function () {
  try {
    var stored = localStorage.getItem("portfolio-theme");
    var theme = stored === "classic" || stored === "ticket" ? stored : "${defaultTheme}";
    document.documentElement.setAttribute("data-theme", theme);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "${defaultTheme}");
  }
})();
`;
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [profile, requestHeaders] = await Promise.all([
    getPublishedPortfolio(),
    headers(),
  ]);
  const defaultTheme = profile.siteSettings?.defaultTheme ?? "ticket";
  const nonce = requestHeaders.get("x-nonce") ?? undefined;

  return (
    <html
      lang="en"
      className={`h-full antialiased ${jetbrainsMono.variable} ${specialElite.variable}`}
      data-theme={defaultTheme}
      suppressHydrationWarning
    >
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: buildThemeInitScript(defaultTheme) }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
