"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { CalendarCheck, Check, ChevronRight, Copy, MapPin, Phone, ScanLine, Share, Sparkles, X } from "lucide-react";
import { SALON } from "@/lib/config";
import type { PublicCard } from "@/lib/fidelite";
import { Logo } from "@/components/Logo";
import { Meches, PaquetCadeau } from "./Decor";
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
  const [showWalletSoon, setShowWalletSoon] = useState(false);
  const [notice, setNotice] = useState(welcome);
  const [announce, setAnnounce] = useState("");
  const [copied, setCopied] = useState(false);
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

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(card.code);
      setCopied(true);
      setAnnounce("Code copié.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* copie refusée par le navigateur */
    }
  }

  const keepButton = "group flex min-h-16 w-full items-center gap-4 rounded-full bg-[linear-gradient(180deg,#ffffff,#ece4ea)] py-2.5 pr-5 pl-2.5 text-left font-semibold text-noir shadow-[0_18px_40px_-22px_rgb(242_157_189/0.8)] transition-transform active:scale-[0.98]";

  return (
    <div className="relative min-h-svh overflow-clip bg-[radial-gradient(120%_60%_at_0%_30%,rgb(214_90_140/0.22),transparent_60%),radial-gradient(90%_50%_at_100%_100%,rgb(169_139_255/0.12),transparent_60%)]">
      <Meches className="ondule pointer-events-none absolute -top-6 -right-24 w-[360px] opacity-45 sm:w-[460px]" />
      <Meches className="ondule pointer-events-none absolute -bottom-10 -left-28 w-[320px] rotate-180 opacity-30 [animation-delay:-7s]" />
      <div aria-hidden className="glow pointer-events-none absolute top-40 -left-40 h-[420px] w-[420px] rounded-full bg-framboise/25 blur-[120px]" />
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      <main className="relative mx-auto max-w-md px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-16 min-[360px]:px-5">
        {notice ? (
          <div role="status" className="rise mb-4 flex items-start gap-3 rounded-lg bg-vert/15 p-3 text-sm font-semibold text-vert backdrop-blur">
            <p className="flex-1">
              {notice === "nouvelle" ? `Bienvenue ${card.firstName} ! Votre carte est prête. Montrez-la en caisse à chaque visite.` : `Bon retour ${card.firstName} : voici votre carte.`}
            </p>
            <button type="button" onClick={() => setNotice(null)} aria-label="Fermer" className="-m-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
              <X aria-hidden size={16} />
            </button>
          </div>
        ) : null}

        <header className="rise text-center">
          <Logo size="md" className="mx-auto h-24 drop-shadow-[0_6px_24px_rgb(255_255_255/0.15)] min-[360px]:h-28" />
          <p className="mt-5 text-xs font-medium tracking-[0.42em] text-blanc uppercase min-[360px]:text-sm">Ma carte fidélité</p>
          <h1 className="chrome-text mt-2 font-display text-5xl leading-tight break-words">
            <span className="sr-only">Carte fidélité de </span>
            {card.firstName}
          </h1>
        </header>

        {/* La carte */}
        <section aria-label="Vos tampons" className="carte-premium rise mt-6 rounded-xl p-4 [animation-delay:80ms] min-[360px]:p-5">
          <div className="relative z-[2]">
            <Stamps stamps={card.stamps} total={card.stampsRequired} fresh={fresh} premium />

            <div className="mt-5 flex items-center gap-3 rounded-lg bg-[linear-gradient(120deg,rgb(255_255_255/0.06),rgb(255_255_255/0.015))] p-3 ring-1 ring-white/[0.06] min-[360px]:gap-4">
              <PaquetCadeau className={`w-14 shrink-0 min-[360px]:w-20 min-[400px]:w-24 ${card.rewardReady ? "pop-in" : "flotte"}`} />
              <span aria-hidden className="hidden h-20 w-px shrink-0 bg-gradient min-[400px]:block-to-b from-transparent via-white/25 to-transparent" />
              <div className="min-w-0">
                {card.rewardReady ? (
                  <p className="text-sm text-blanc min-[360px]:text-base">
                    <strong className="font-semibold">Votre récompense est prête !</strong>
                  </p>
                ) : (
                  <p className="text-sm text-blanc min-[360px]:text-base">
                    Encore <strong className="font-bold">{left} visite{left > 1 ? "s" : ""}</strong> avant :
                  </p>
                )}
                <p className="pastille-recompense mt-2 inline-flex max-w-full items-center gap-2 rounded-full px-3.5 py-1.5 leading-tight font-semibold text-noir min-[400px]:px-4 min-[400px]:text-lg">
                  <span className="break-words">{card.rewardName}</span>
                  <Sparkles aria-hidden size={18} className="scintille shrink-0" />
                </p>
                {card.rewardReady ? (
                  <p className="mt-2 text-sm text-argent italic">Montrez cette carte en caisse pour en profiter.</p>
                ) : card.rewardDetail ? (
                  <p className="mt-2 text-sm text-argent italic">{card.rewardDetail}</p>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        {/* QR code à montrer en caisse */}
        <section
          aria-label="Code de la carte à montrer en caisse"
          className="rise mt-5 flex items-center gap-3 rounded-xl bg-[linear-gradient(135deg,#ffffff_0%,#f6eef3_55%,#eadff0_100%)] p-3 text-noir shadow-[0_30px_60px_-35px_rgb(242_157_189/0.7)] [animation-delay:160ms] min-[360px]:gap-4 min-[360px]:p-4"
        >
          {svg ? (
            <div className="aspect-square w-24 shrink-0 rounded-md bg-white p-1 shadow-sm min-[360px]:w-32 [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <div className="aspect-square w-24 shrink-0 animate-pulse rounded-md bg-argent/40 min-[360px]:w-32" />
          )}
          <span aria-hidden className="h-24 w-px shrink-0 bg-noir/15" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[15px] leading-snug font-semibold min-[400px]:text-base">
              <ScanLine aria-hidden size={18} className="hidden shrink-0 min-[400px]:block" /> À montrer en caisse
            </p>
            <p className="mt-1 text-xs text-[#4a4c52] min-[360px]:text-sm">Le salon scanne ce code pour ajouter votre tampon.</p>
            <button
              type="button"
              onClick={copyCode}
              aria-label={`Copier le code ${card.code}`}
              className="mt-2.5 flex min-h-11 w-full items-center justify-between gap-1.5 rounded-full bg-white px-3 ring-1 ring-noir/15 min-[360px]:px-4"
            >
              <span className="tabular font-mono text-sm font-medium whitespace-nowrap min-[360px]:text-lg min-[360px]:tracking-wide">{card.code}</span>
              {copied ? <Check aria-hidden size={18} className="shrink-0 text-[#1f7a52]" /> : <Copy aria-hidden size={16} className="shrink-0" />}
            </button>
          </div>
        </section>

        {/* Garder la carte sur son téléphone */}
        {!standalone ? (
          <section className="rise mt-5 space-y-3 [animation-delay:240ms]">
            {device !== "ios" ? (
              wallet ? (
                <a href={`/api/fidelite/wallet?t=${encodeURIComponent(token)}`} className={keepButton}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/wallet/google-wallet.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 object-contain" />
                  <span className="flex-1">Ajouter ma carte en wallet</span>
                  <ChevronRight aria-hidden size={20} className="shrink-0 transition-transform group-hover:translate-x-0.5" />
                </a>
              ) : (
                <>
                  <button type="button" onClick={() => setShowWalletSoon((v) => !v)} aria-expanded={showWalletSoon} aria-controls="wallet-bientot" className={keepButton}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/wallet/google-wallet.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 object-contain" />
                    <span className="flex-1">Ajouter ma carte en wallet</span>
                    <ChevronRight aria-hidden size={20} className={`shrink-0 transition-transform ${showWalletSoon ? "rotate-90" : ""}`} />
                  </button>
                  {showWalletSoon ? (
                    <p id="wallet-bientot" className="rise rounded-xl bg-anthracite/90 p-4 text-sm text-argent ring-1 ring-trait backdrop-blur">
                      L&apos;ajout à Google Wallet arrive très bientôt. En attendant, ajoutez cette page à vos favoris ou à l&apos;écran d&apos;accueil pour retrouver votre carte en un geste.
                    </p>
                  ) : null}
                </>
              )
            ) : null}
            {device === "ios" ? (
              <>
                <button type="button" onClick={() => setShowIosHelp((v) => !v)} aria-expanded={showIosHelp} aria-controls="aide-iphone" className={keepButton}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/wallet/apple-wallet.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-[10px] object-contain" />
                  <span className="flex-1">Ajouter ma carte en wallet</span>
                  <ChevronRight aria-hidden size={20} className={`shrink-0 transition-transform ${showIosHelp ? "rotate-90" : ""}`} />
                </button>
                {showIosHelp ? (
                  <ol id="aide-iphone" aria-label="Sur iPhone, la carte s'ajoute à l'écran d'accueil" className="rise space-y-3 rounded-xl bg-anthracite/90 p-4 text-sm text-argent ring-1 ring-trait backdrop-blur">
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
                      <span>Votre carte ALIA apparaît sur l&apos;écran d&apos;accueil et s&apos;ouvre comme une application, toujours à jour.</span>
                    </li>
                  </ol>
                ) : null}
              </>
            ) : null}
          </section>
        ) : null}

        <section className="rise mt-5 grid grid-cols-2 gap-3 [animation-delay:300ms]">
          <a
            href={bookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-[linear-gradient(180deg,#DA2E65,#B81E50)] px-3 font-semibold whitespace-nowrap text-white shadow-[0_14px_30px_-14px_rgb(218_46_101/0.9),inset_0_1px_0_rgb(255_255_255/0.3)] transition-transform active:scale-[0.98] min-[360px]:text-lg"
          >
            <CalendarCheck aria-hidden size={20} className="hidden shrink-0 min-[360px]:block" /> Rendez-vous
          </a>
          <a
            href={SALON.phoneHref}
            className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-noir/70 px-3 font-semibold whitespace-nowrap ring-1 ring-white/20 backdrop-blur transition-transform active:scale-[0.98] min-[360px]:text-lg"
          >
            <Phone aria-hidden size={20} className="hidden shrink-0 min-[360px]:block" /> Appeler
          </a>
        </section>

        <footer className="mt-8 text-center text-sm text-argent">
          <p className="flex items-start justify-center gap-2">
            <MapPin aria-hidden size={18} className="mt-0.5 shrink-0" />
            <span>
              {SALON.name} · {SALON.address}
            </span>
          </p>
          <p className="mt-3 text-xs text-gris">
            {card.rewardsUsed > 0 ? `${card.rewardsUsed} récompense${card.rewardsUsed > 1 ? "s" : ""} déjà obtenue${card.rewardsUsed > 1 ? "s" : ""}. ` : ""}
            <Link href="/reglement#fidelite" className="underline underline-offset-4">
              Conditions et données
            </Link>
          </p>
        </footer>
      </main>
    </div>
  );
}
