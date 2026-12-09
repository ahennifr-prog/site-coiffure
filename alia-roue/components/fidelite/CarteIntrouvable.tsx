"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Logo } from "@/components/Logo";
import { CARD_STORAGE } from "./Inscription";

/** Carte supprimée (2 ans sans visite, ou à la demande) : on oublie l'adresse gardée sur le téléphone. */
export function CarteIntrouvable({ token }: { token: string }) {
  useEffect(() => {
    try {
      if (localStorage.getItem(CARD_STORAGE) === token) localStorage.removeItem(CARD_STORAGE);
    } catch {
      /* stockage indisponible */
    }
  }, [token]);
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center px-5 pt-12 pb-24 text-center">
      <Logo size="sm" />
      <h1 className="mt-8 font-display text-3xl">Cette carte n&apos;existe plus</h1>
      <p className="mt-3 text-argent">Elle a peut-être été supprimée après une longue période sans visite. Vous pouvez en créer une nouvelle en 20 secondes.</p>
      <Link href="/fidelite" className="mt-6 flex min-h-13 w-full items-center justify-center rounded-full bg-framboise px-6 font-semibold text-white hover:bg-framboise-fonce">
        Créer ma carte
      </Link>
    </main>
  );
}
