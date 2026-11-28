import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `Podcast per autori indipendenti | ${SITE_NAME}` },
  description: "Ascolta i podcast di Self Publishing Italia: consigli su scrittura, pubblicazione su Amazon KDP e promozione dei libri per autori indipendenti.",
  alternates: { canonical: "/podcast" },
};

export default function Layout({ children }: { children: React.ReactNode }) { return children; }
