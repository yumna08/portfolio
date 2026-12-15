import type { PortfolioProfile } from "@/lib/portfolio-schema";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Skills from "@/components/Skills";
import Projects from "@/components/Projects";
import Experience from "@/components/Experience";
import AiAssistant from "@/components/AiAssistant";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";

type ClassicPortfolioProps = {
  profile: PortfolioProfile;
};

/** Classic theme rendered from published CMS portfolio data. */
export default function ClassicPortfolio({ profile }: ClassicPortfolioProps) {
  const showAssistant = profile.siteSettings?.showAssistant !== false;

  return (
    <main>
      <Navbar />
      <Hero profile={profile} />
      <About profile={profile} />
      <Skills profile={profile} />
      <Projects profile={profile} />
      <Experience profile={profile} />
      {showAssistant && <AiAssistant />}
      <Contact profile={profile} />
      <Footer profile={profile} />
    </main>
  );
}
