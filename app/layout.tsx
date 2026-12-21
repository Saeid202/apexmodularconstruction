import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ConditionalShell } from "@/components/layout/ConditionalShell";
import { CmsNavigation } from "@/components/layout/CmsNavigation";
import { Footer } from "@/components/layout/Footer";
import { ServiceWorkerRegistrar } from "@/components/pwa/ServiceWorkerRegistrar";
import { CartSessionSync } from "@/components/cart/CartSessionSync";
import { getSiteSettings } from "@/app/actions/cms-settings";
import { headers } from "next/headers";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  title: {
    default: "Apex Modular Construction - Prefabricated Homes & Materials Marketplace",
    template: "%s | Apex Modular Construction",
  },
  description:
    "Buy prefabricated and expandable container homes, modular houses and construction materials in Canada. CSA-aware guidance, secure CAD payment and delivery from trusted manufacturers.",
  keywords: [
    "prefabricated homes Canada",
    "expandable container house",
    "modular homes",
    "prefab ADU",
    "foldable house",
    "construction materials",
    "building supplies",
    "Apex Modular Construction",
  ],
  authors: [{ name: "Apex Modular Construction" }],
  creator: "Apex Modular Construction",
  publisher: "Apex Modular Construction",
  metadataBase: new URL("https://apexmodularconstruction.com"),
  openGraph: {
    type: "website",
    locale: "en_CA",
    siteName: "Apex Modular Construction",
    title: "Apex Modular Construction - Prefabricated Homes & Materials Marketplace",
    description:
      "Prefabricated and expandable homes plus construction materials from trusted manufacturers. Secure payment in CAD and delivery across Canada.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Apex Modular Construction - Prefabricated Homes & Materials Marketplace",
    description:
      "Prefabricated and expandable homes plus construction materials from trusted manufacturers.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/icons/icon-192.png",
  },
  manifest: "/manifest.json",
};

const siteJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://apexmodularconstruction.com/#organization",
      name: "Apex Modular Construction",
      url: "https://apexmodularconstruction.com",
      logo: "https://apexmodularconstruction.com/logo.png",
      description:
        "Canadian construction and manufacturing solutions company with an office in China. Connects building projects with China's manufacturing capabilities — project design, manufacturing coordination, building materials, quality control, and international logistics.",
      areaServed: { "@type": "Country", name: "Canada" },
      address: {
        "@type": "PostalAddress",
        streetAddress: "9131 Keele Street",
        addressLocality: "Vaughan",
        addressRegion: "ON",
        postalCode: "L4K 0G7",
        addressCountry: "CA",
      },
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "customer service",
          telephone: "+1-416-882-5015",
          email: "info@cargoplus.site",
          areaServed: "CA",
          availableLanguage: ["en"],
        },
      ],
      knowsAbout: [
        "prefabricated modular homes",
        "light steel structures",
        "expandable container houses",
        "construction materials",
        "CSA certification for prefab buildings",
        "manufacturing coordination in China",
        "international construction logistics",
      ],
    },
    {
      "@type": "WebSite",
      "@id": "https://apexmodularconstruction.com/#website",
      url: "https://apexmodularconstruction.com",
      name: "Apex Modular Construction",
      publisher: { "@id": "https://apexmodularconstruction.com/#organization" },
    },
  ],
};

export default async function RootLayout({
  children,
  projectModal,
}: Readonly<{
  children: React.ReactNode;
  projectModal: React.ReactNode;
}>) {
  const settings = await getSiteSettings();

  const headersList = await headers();
  const host = headersList.get("host") || "";
  const rawRootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
  const rootDomain = rawRootDomain.replace(/^www\./i, "");

  let isSubdomain = false;
  if (host && host !== rootDomain && host !== `www.${rootDomain}` && host !== "apex.com" && host !== "www.apex.com") {
    if (host.endsWith(`.${rootDomain}`) || host.endsWith(".apex.com")) {
      isSubdomain = true;
    }
  }

  return (
    <html lang="en" className={`${inter.variable} antialiased`} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col overflow-x-hidden" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }}
        />
        <ServiceWorkerRegistrar />
        <CartSessionSync />
        <ConditionalShell
          cmsNav={<CmsNavigation />}
          footer={<Footer socialLinks={settings.social_links} />}
          isSubdomain={isSubdomain}
        >
          <main className="flex-1">{children}</main>
          {projectModal}
        </ConditionalShell>
      </body>
    </html>
  );
}
