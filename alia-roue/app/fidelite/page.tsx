import type { Metadata } from "next";
import { Inscription } from "@/components/fidelite/Inscription";
import { getLoyalty } from "@/lib/fidelite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Carte fidélité | ALIA coiffure",
  description: "La carte de fidélité d'ALIA coiffure à Champigny-sur-Marne : un tampon à chaque visite, une récompense au bout.",
};

export default async function Fidelite() {
  const c = await getLoyalty();
  return <Inscription active={c.active} stampsRequired={c.stampsRequired} rewardName={c.rewardName} />;
}
