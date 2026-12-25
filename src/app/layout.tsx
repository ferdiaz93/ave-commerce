import type { Metadata } from "next";
import { Familjen_Grotesk } from "next/font/google";
import { ABIERTA_A_BUSCADORES, URL_SITIO } from "@/lib/sitio";
import "./globals.css";

const familjen = Familjen_Grotesk({ variable: "--font-familjen", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITIO),
  title: { default: "ave, ropa cómoda", template: "%s | ave" },
  description: "Ropa cómoda para salir como estás, con precios por menor y por mayor.",
  openGraph: { siteName: "ave", locale: "es_AR", type: "website" },
  robots: ABIERTA_A_BUSCADORES ? undefined : { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${familjen.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
