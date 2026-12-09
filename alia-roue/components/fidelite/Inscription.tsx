"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { normalizeFrenchPhone } from "@/lib/phone";
import { Logo } from "@/components/Logo";
import { Stamps } from "./Stamps";

export const CARD_STORAGE = "alia-fidelite";
const CONSENT =
  "J'accepte qu'ALIA coiffure enregistre mon prénom et mon numéro pour tenir ma carte de fidélité. Ces données ne sont ni revendues ni utilisées pour de la publicité.";

export function Inscription({ active, stampsRequired, rewardName }: { active: boolean; stampsRequired: number; rewardName: string }) {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [tried, setTried] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  // Carte déjà créée sur ce téléphone : on l'ouvre directement.
  useEffect(() => {
    fetch("/api/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "fidelite_visite" }), keepalive: true }).catch(() => {});
    try {
      const token = localStorage.getItem(CARD_STORAGE);
      if (token) {
        router.replace(`/carte/${token}`);
        return;
      }
    } catch {
      /* stockage indisponible */
    }
    setChecking(false);
  }, [router]);

  const phoneOk = !!normalizeFrenchPhone(phone);
  const errors = tried
    ? {
        firstName: firstName.trim() ? null : "Indiquez votre prénom.",
        phone: phone.trim() ? (phoneOk ? null : "Ce numéro ne semble pas complet. Exemple : 06 12 34 56 78.") : "Indiquez votre numéro de téléphone.",
        consent: consent ? null : "Cochez la case pour créer votre carte.",
      }
    : { firstName: null, phone: null, consent: null };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    setServerError(null);
    if (!firstName.trim() || !phoneOk || !consent) {
      document.getElementById(!firstName.trim() ? "prenom" : !phoneOk ? "tel" : "accord")?.focus();
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/fidelite/inscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, phone, consent, consentText: CONSENT }),
      });
      const data = await res.json();
      if (!data.ok) {
        setServerError(
          data.error === "inactive"
            ? "La carte de fidélité est en pause pour le moment."
            : data.error === "rate"
              ? "Trop d'inscriptions depuis cette connexion. Réessayez dans un moment."
              : data.error === "autre_prenom"
                ? "Ce numéro a déjà une carte à un autre prénom. Vérifiez le prénom, ou demandez au salon."
              : "Vérifiez vos informations et réessayez.",
        );
        setLoading(false);
        return;
      }
      try {
        localStorage.setItem(CARD_STORAGE, data.token);
      } catch {
        /* stockage indisponible */
      }
      router.push(`/carte/${data.token}${data.already ? "?retrouvee=1" : "?nouvelle=1"}`);
    } catch {
      setServerError("La connexion a échoué. Vérifiez le réseau et réessayez.");
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-svh overflow-clip">
      <div aria-hidden className="glow pointer-events-none absolute -top-40 -left-32 h-[480px] w-[480px] rounded-full bg-framboise/30 blur-[120px]" />
      <div aria-hidden className="glow pointer-events-none absolute top-1/2 -right-40 h-[520px] w-[520px] rounded-full bg-lilas/25 blur-[130px] [animation-delay:-2.5s]" />
      <main className="relative mx-auto flex max-w-md flex-col items-center px-5 pt-8 pb-24">
        <Logo size="sm" />
        <p className="mt-6 font-mono text-[11px] tracking-[0.2em] text-argent uppercase">Carte fidélité</p>
        <h1 className="mt-2 text-center font-display text-4xl leading-tight sm:text-5xl">
          Vos visites <span className="font-script text-[1.15em] text-rose">récompensées</span>
        </h1>
        <p className="mt-3 text-center text-argent">
          Un tampon à chaque visite. Au bout de {stampsRequired} tampons : <strong className="text-blanc">{rewardName}</strong>.
        </p>
        <div className="mt-6 w-full rounded-xl bg-anthracite/70 p-5 ring-1 ring-trait">
          <Stamps stamps={0} total={stampsRequired} size="sm" />
        </div>

        {!active ? (
          <p className="mt-6 rounded-lg bg-alerte/10 p-4 text-center font-semibold text-alerte">La carte de fidélité est en pause pour le moment. Revenez bientôt.</p>
        ) : checking ? (
          <LoaderCircle aria-label="Chargement" className="mt-8 animate-spin text-argent" />
        ) : (
          <form noValidate onSubmit={submit} className="rise mt-6 w-full rounded-xl bg-anthracite/90 p-5 ring-1 ring-trait backdrop-blur sm:p-7">
            <h2 className="font-display text-2xl">Créer ma carte</h2>
            <p className="mt-1 text-sm text-argent">Gratuit, en 20 secondes. Déjà une carte ? Indiquez le même prénom et le même numéro pour la retrouver.</p>
            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="prenom" className="block text-sm font-semibold">
                  Prénom
                </label>
                <input
                  ref={firstFieldRef}
                  id="prenom"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  autoComplete="given-name"
                  maxLength={40}
                  aria-invalid={!!errors.firstName}
                  aria-describedby={errors.firstName ? "prenom-err" : undefined}
                  className="mt-1.5 min-h-13 w-full rounded-lg bg-noir px-4 text-lg ring-1 ring-trait outline-none focus:ring-2 focus:ring-rose aria-[invalid=true]:ring-alerte"
                />
                {errors.firstName ? <p id="prenom-err" className="mt-1 text-sm text-alerte">{errors.firstName}</p> : null}
              </div>
              <div>
                <label htmlFor="tel" className="block text-sm font-semibold">
                  Téléphone
                </label>
                <input
                  id="tel"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  placeholder="06 12 34 56 78"
                  aria-invalid={!!errors.phone}
                  aria-describedby={errors.phone ? "tel-err" : undefined}
                  className="mt-1.5 min-h-13 w-full rounded-lg bg-noir px-4 text-lg ring-1 ring-trait outline-none placeholder:text-gris/70 focus:ring-2 focus:ring-rose aria-[invalid=true]:ring-alerte"
                />
                {errors.phone ? <p id="tel-err" className="mt-1 text-sm text-alerte">{errors.phone}</p> : null}
              </div>
              <div>
                <label className="flex cursor-pointer gap-3 text-sm text-argent">
                  <input
                    id="accord"
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    aria-invalid={!!errors.consent}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-framboise"
                  />
                  <span>{CONSENT}</span>
                </label>
                {errors.consent ? <p className="mt-1 text-sm text-alerte">{errors.consent}</p> : null}
              </div>
            </div>
            {serverError ? (
              <p role="alert" className="mt-4 rounded-lg bg-alerte/10 p-3 text-sm font-semibold text-alerte">
                {serverError}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={loading}
              className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-framboise px-6 text-lg font-semibold text-white hover:bg-framboise-fonce disabled:opacity-80"
            >
              {loading ? <LoaderCircle aria-hidden size={20} className="animate-spin" /> : null}
              {loading ? "Un instant" : "Créer ma carte"}
            </button>
          </form>
        )}
        <Link href="/reglement#fidelite" className="mt-6 inline-flex min-h-11 items-center text-sm text-gris underline underline-offset-4">
          Conditions et données
        </Link>
      </main>
    </div>
  );
}
