import type { Metadata } from "next";
import { Catalogo } from "./catalogo";

export const metadata: Metadata = {
  title: "Toda la ropa",
  description: "Todas las prendas, con precio por menor y por mayor.",
  alternates: { canonical: "/ropa" },
};

export default function PaginaRopa() {
  return <Catalogo categoria={null} />;
}
