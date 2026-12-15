import type { PortfolioProfile } from "@/lib/portfolio-schema";
import AiAssistant from "@/components/AiAssistant";
import TicketNavbar from "./Navbar";
import TicketHero from "./Hero";
import TicketAbout from "./About";
import TicketSkills from "./Skills";
import TicketProjects from "./Projects";
import TicketExperience from "./Experience";
import TicketContact from "./Contact";
import TicketFooter from "./Footer";

type TicketPortfolioProps = {
  profile: PortfolioProfile;
};

export default function TicketPortfolio({ profile }: TicketPortfolioProps) {
  const showAssistant = profile.siteSettings?.showAssistant !== false;

  return (
    <main className="ticket-main">
      <TicketNavbar />
      <TicketHero profile={profile} />
      <TicketAbout profile={profile} />
      <TicketSkills profile={profile} />
      <TicketProjects profile={profile} />
      <TicketExperience profile={profile} />
      {showAssistant && <AiAssistant />}
      <TicketContact profile={profile} />
      <TicketFooter profile={profile} />
    </main>
  );
}
