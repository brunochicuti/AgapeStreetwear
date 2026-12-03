import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "./components/Navbar";
import { CookiePanel } from "./components/ui/cookie-banner-1";
import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";
import Hydrate from "./components/Hydrate";
import SiteFooter from "./components/SiteFooter";
import GoogleMerchantBadge from "./components/GoogleMerchantBadge";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});


export const metadata: Metadata = {
  metadataBase: new URL("https://agapestreetwear.com.br"),

  title: {
    default: "Agape Streetwear | Loja de Roupas Streetwear",
    template: "%s | Agape Streetwear",
  },

  description:
    "Conheça a Agape Streetwear, sua loja de moda urbana. Encontre roupas streetwear, confira nossa coleção e compre online.",

  robots: {
    index: true,
    follow: true,
  },

  openGraph: {
    title: "Agape Streetwear | Loja de Roupas Streetwear",
    description:
      "Conheça nossa coleção de roupas streetwear e moda urbana. Compre online na Agape Streetwear.",
    url: "https://agapestreetwear.com.br",
    siteName: "Agape Streetwear",
    locale: "pt_BR",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider localization={ptBR}>
      <html
        lang="pt-BR"
        className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      >
        <body className={`${geistSans.variable} ${geistMono.variable} bg-background text-foreground`}>
          <Navbar />
          <GoogleMerchantBadge />
          <main className="pt-32 md:pt-0">{children}</main>
          <Hydrate>
            <SiteFooter />
            <CookiePanel />
          </Hydrate>
        </body>
      </html>
    </ClerkProvider>
  );
}


