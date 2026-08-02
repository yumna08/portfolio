import type { PortfolioProfile } from "@/lib/portfolio-schema";
import Navbar from "./Navbar";
import Hero from "./Hero";
import About from "./About";
import Skills from "./Skills";
import Projects from "./Projects";
import Experience from "./Experience";
import AiAssistant from "./AiAssistant";
import Contact from "./Contact";
import Footer from "./Footer";

type ClassicPortfolioProps = {
  profile: PortfolioProfile;
};

/** Classic theme: existing portfolio components, unchanged. */
export default function ClassicPortfolio({ profile }: ClassicPortfolioProps) {
  return (
    <main>
      <Navbar />
      <Hero profile={profile} />
      <About profile={profile} />
      <Skills />
      <Projects profile={profile} />
      <Experience profile={profile} />
      <AiAssistant />
      <Contact profile={profile} />
      <Footer profile={profile} />
    </main>
  );
}
