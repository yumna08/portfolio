import { getPublishedPortfolio } from "@/lib/cms-store";
import ThemeShell from "@/components/ThemeShell";

export const dynamic = "force-dynamic";

export default async function Home() {
  const profile = await getPublishedPortfolio();

  return <ThemeShell profile={profile} />;
}
