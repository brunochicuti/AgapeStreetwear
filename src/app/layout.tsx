import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "./components/Navbar";
import { CookiePanel } from "./components/ui/cookie-banner-1";
import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";
import Hydrate from "./components/Hydrate";
import SiteFooter from "./components/SiteFooter";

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
    default: "Agape Streetwear | Moda Urbana",
    template: "%s | Agape Streetwear",
  },
  description:
    "Conheça a Agape Streetwear: roupas e acessórios de moda urbana. Confira nossa coleção e encontre seu estilo.",
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Agape Streetwear | Moda Urbana",
    description:
      "Roupas e acessórios de moda urbana. Conheça a coleção Agape Streetwear.",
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

