import type { StorageDiagnostics } from "@/lib/cms-store";
import type { CmsDocument, PortfolioProfile } from "@/lib/portfolio-schema";

export type AdminTab =
  | "overview"
  | "profile"
  | "projects"
  | "experience"
  | "skills"
  | "credentials"
  | "messages"
  | "knowledge"
  | "settings";

export type MessageStats = {
  total: number;
  unreadCount: number;
};

export type AdminBootstrapData = {
  cms: CmsDocument;
  storage: StorageDiagnostics;
  messageStats: MessageStats;
};

export type DraftUpdater = (updater: (prev: PortfolioProfile) => PortfolioProfile) => void;
