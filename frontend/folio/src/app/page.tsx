import { getPortfolio } from "@/lib/portfolio-store";
import ThemeShell from "@/components/ThemeShell";

export default async function Home() {
  const profile = await getPortfolio();

  return <ThemeShell profile={profile} />;
}
