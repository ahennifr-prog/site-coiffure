"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { CalendarCheck, Crown, Phone, PlusSquare, Share, Wallet, X } from "lucide-react";
import { SALON } from "@/lib/config";
import type { PublicCard } from "@/lib/fidelite";
import { LogoMark } from "@/components/Logo";
import { CARD_STORAGE } from "./Inscription";
import { Stamps } from "./Stamps";

type Device = "ios" | "android" | "autre";

function detectDevice(): Device {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "autre";
}

export function CarteFidelite({
  token,
  initial,
  wallet,
  bookingUrl,
  welcome,
}: {
  token: string;
  initial: PublicCard;
  wallet: boolean;
  bookingUrl: string;
  welcome: "nouvelle" | "retrouvee" | null;
}) {
  const [card, setCard] = useState(initial);
  const [svg, setSvg] = useState("");
  const [fresh, setFresh] = useState(-1);
  const [device, setDevice] = useState<Device>("autre");
  const [standalone, setStandalone] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [notice, setNotice] = useState(welcome);
  const [announce, setAnnounce] = useState("");
  const previous = useRef(initial);

  useEffect(() => {
    setDevice(detectDevice());
    setStandalone(window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);
    try {
      localStorage.setItem(CARD_STORAGE, token);
    } catch {
      /* stockage indisponible */
    }
    if (welcome) history.replaceState(null, "", `/carte/${token}`);
    QRCode.toString(initial.code, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#0D0D0D", light: "#FFFFFF" } }).then(setSvg);
  }, [token, initial.code, welcome]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/fidelite/carte?t=${encodeURIComponent(token)}`, { cache: "no-store" });
      const data = await res.json();
      if (!data.ok) return;
      const next = data.card as PublicCard;
      const before = previous.current;
      if (next.stamps > before.stamps) {
        setFresh(next.stamps - 1);
        setAnnounce(next.rewardReady ? "Carte complète : votre récompense est prête." : `Nouveau tampon : ${next.stamps} sur ${next.stampsRequired}.`);
        navigator.vibrate?.([30, 50, 30]);
        setTimeout(() => setFresh(-1), 1500);
      } else if (next.rewardsUsed > before.rewardsUsed) {
        setAnnounce("Récompense utilisée. Votre nouvelle carte commence.");
      }
      previous.current = next;
      setCard(next);
    } catch {
      /* hors connexion : on garde l'affichage */
    }
  }, [token]);

  // Les tampons arrivent pendant que la cliente est au salon : on relit la carte régulièrement.
  useEffect(() => {
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), 8000);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [refresh]);

  const left = card.stampsRequired - card.stamps;

  return (
    <div className="relative min-h-svh overflow-clip">
      <div aria-hidden className="glow pointer-events-none absolute -top-40 -left-32 h-[440px] w-[440px] rounded-full bg-framboise/30 blur-[120px]" />
      <div aria-hidden className="glow pointer-events-none absolute top-1/2 -right-40 h-[480px] w-[480px] rounded-full bg-lilas/20 blur-[130px] [animation-delay:-2.5s]" />
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      <main className="relative mx-auto max-w-md px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-24">
        {notice ? (
          <div role="status" className="rise mb-5 flex items-start gap-3 rounded-lg bg-vert/15 p-3 text-sm font-semibold text-vert">
            <p className="flex-1">
              {notice === "nouvelle" ? `Bienvenue ${card.firstName} ! Votre carte est prête. Montrez-la en caisse à chaque visite.` : `Bon retour ${card.firstName} : voici votre carte.`}
            </p>
            <button type="button" onClick={() => setNotice(null)} aria-label="Fermer" className="-m-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
              <X aria-hidden size={16} />
            </button>
          </div>
        ) : null}

        {/* La carte */}
        <section aria-labelledby="titre-carte" className="relative overflow-hidden rounded-xl bg-[linear-gradient(145deg,#232428_0%,#17181A_45%,#0D0D0D_100%)] p-5 ring-1 ring-white/10 shadow-[0_40px_80px_-30px_rgb(226_51_107/0.55)] sm:p-6">
          <div aria-hidden className="absolute -top-24 -right-20 h-56 w-56 rounded-full bg-framboise/25 blur-3xl" />
          <div className="relative flex items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] tracking-[0.2em] text-argent uppercase">Carte fidélité</p>
              <h1 id="titre-carte" className="chrome-text mt-1 font-display text-3xl leading-tight">
                <span className="sr-only">Carte fidélité de </span>
                {card.firstName}
              </h1>
            </div>
            <LogoMark className="h-12" />
          </div>

          <div className="relative mt-6">
            <Stamps stamps={card.stamps} total={card.stampsRequired} fresh={fresh} />
          </div>

          <div className="relative mt-6 rounded-lg bg-white/5 p-4 ring-1 ring-white/10">
            {card.rewardReady ? (
              <p className="pop-in flex items-start gap-2 font-semibold text-rose">
                <Crown aria-hidden size={20} className="mt-0.5 shrink-0" />
                <span>
                  Votre récompense est prête : {card.rewardName}. Montrez cette carte en caisse.
                </span>
              </p>
            ) : (
              <p className="text-sm text-argent">
                Encore <strong className="text-blanc">{left} visite{left > 1 ? "s" : ""}</strong> avant : <strong className="text-blanc">{card.rewardName}</strong>
              </p>
            )}
            {card.rewardDetail ? <p className="mt-1 text-xs text-gris">{card.rewardDetail}</p> : null}
          </div>
        </section>

        {/* QR code à montrer en caisse */}
        <section aria-label="Code de la carte à montrer en caisse" className="mt-5 flex items-center gap-4 rounded-xl bg-blanc p-4 text-noir">
          {svg ? (
            <div className="aspect-square w-28 shrink-0 min-[360px]:w-32 [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <div className="aspect-square w-28 shrink-0 animate-pulse min-[360px]:w-32 rounded bg-argent/40" />
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold">À montrer en caisse</p>
            <p className="mt-1 text-xs text-[#55585e]">Le salon scanne ce code pour ajouter votre tampon.</p>
            <p className="tabular mt-2 font-mono text-lg font-medium tracking-wide whitespace-nowrap min-[360px]:text-xl min-[360px]:tracking-wider">{card.code}</p>
          </div>
        </section>

        {/* Garder la carte sur son téléphone */}
        {!standalone ? (
          <section className="mt-5 space-y-3">
            {wallet && device !== "ios" ? (
              <a
                href={`/api/fidelite/wallet?t=${encodeURIComponent(token)}`}
                className="flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-black px-6 text-base font-semibold text-white ring-1 ring-white/25"
              >
                <Wallet aria-hidden size={20} /> Ajouter à Google Wallet
              </a>
            ) : null}
            {device === "ios" ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowIosHelp((v) => !v)}
                  aria-expanded={showIosHelp}
                  aria-controls="aide-iphone"
                  className="flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-blanc px-6 text-base font-semibold text-noir"
                >
                  <PlusSquare aria-hidden size={20} /> Garder ma carte sur l&apos;iPhone
                </button>
                {showIosHelp ? (
                  <ol id="aide-iphone" className="rise space-y-3 rounded-xl bg-anthracite p-4 text-sm text-argent ring-1 ring-trait">
                    <li className="flex gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-framboise text-xs font-bold text-white">1</span>
                      <span>
                        Touchez le bouton Partager <Share aria-hidden size={16} className="inline align-text-bottom text-blanc" /> (en bas dans Safari, en haut à droite dans Chrome).
                      </span>
                    </li>
                    <li className="flex gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-framboise text-xs font-bold text-white">2</span>
                      <span>
                        Choisissez <strong className="text-blanc">« Sur l&apos;écran d&apos;accueil »</strong>, puis <strong className="text-blanc">Ajouter</strong>.
                      </span>
                    </li>
                    <li className="flex gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-framboise text-xs font-bold text-white">3</span>
                      <span>Votre carte ALIA s&apos;ouvre ensuite comme une application, toujours à jour.</span>
                    </li>
                  </ol>
                ) : null}
              </>
            ) : !wallet ? (
              <p className="text-center text-sm text-gris">Astuce : ajoutez cette page à vos favoris ou à l&apos;écran d&apos;accueil pour la retrouver en un geste.</p>
            ) : null}
          </section>
        ) : null}

        <section className="mt-8 grid grid-cols-2 gap-3">
          <a
            href={bookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-13 items-center justify-center gap-2 rounded-full bg-framboise px-3 font-semibold whitespace-nowrap text-white hover:bg-framboise-fonce"
          >
            <CalendarCheck aria-hidden size={18} className="hidden shrink-0 min-[360px]:block" /> Rendez-vous
          </a>
          <a href={SALON.phoneHref} className="flex min-h-13 items-center justify-center gap-2 rounded-full bg-anthracite px-3 font-semibold whitespace-nowrap ring-1 ring-trait">
            <Phone aria-hidden size={18} className="hidden shrink-0 min-[360px]:block" /> Appeler
          </a>
        </section>

        <p className="mt-8 text-center text-xs text-gris">
          {SALON.name} · {SALON.address}
          <br />
          {card.rewardsUsed > 0 ? `${card.rewardsUsed} récompense${card.rewardsUsed > 1 ? "s" : ""} déjà obtenue${card.rewardsUsed > 1 ? "s" : ""}. ` : ""}
          <Link href="/reglement#fidelite" className="underline underline-offset-4">
            Conditions et données
          </Link>
        </p>
      </main>
    </div>
  );
}
