import type { Metadata, Viewport } from "next";
import { CarteFidelite } from "@/components/fidelite/CarteFidelite";
import { CarteIntrouvable } from "@/components/fidelite/CarteIntrouvable";
import { findCardByToken, getLoyalty, publicCard } from "@/lib/fidelite";
import { getConfig } from "@/lib/game";
import { walletConfigured } from "@/lib/wallet";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  return {
    title: "Ma carte fidélité | ALIA coiffure",
    robots: { index: false, follow: false },
    // Ajoutée à l'écran d'accueil, la carte s'ouvre comme une application, directement sur cette carte.
    manifest: `/carte/${token}/manifest`,
    appleWebApp: { capable: true, title: "ALIA fidélité", statusBarStyle: "black-translucent" },
    referrer: "no-referrer",
  };
}

export const viewport: Viewport = { themeColor: "#0D0D0D", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function Carte({ params, searchParams }: Props) {
  const { token } = await params;
  const sp = await searchParams;
  const card = await findCardByToken(token);
  if (!card) return <CarteIntrouvable token={token} />;
  const [loyalty, game] = await Promise.all([getLoyalty(), getConfig()]);
  return (
    <CarteFidelite
      token={token}
      initial={publicCard(card, loyalty)}
      wallet={walletConfigured()}
      bookingUrl={game.bookingUrl}
      welcome={sp.nouvelle ? "nouvelle" : sp.retrouvee ? "retrouvee" : null}
    />
  );
}
