import { groupSkills, type SkillCategory } from "./group-skills";
import type { PortfolioProfile } from "./portfolio-schema";

export type DisplaySkillGroup = {
  id: string;
  title: string;
  skills: { name: string; proficiency?: string }[];
};

/** Groups managed CMS skillItems by category, falling back to groupSkills() for legacy arrays. */
export function getDisplaySkillGroups(profile: PortfolioProfile): DisplaySkillGroup[] {
  const items = (profile.skillItems ?? []).filter((item) => item.visible !== false);

  if (items.length > 0) {
    const byCategory = new Map<string, { name: string; proficiency?: string }[]>();
    for (const item of [...items].sort((a, b) => a.order - b.order)) {
      const list = byCategory.get(item.category) ?? [];
      list.push({ name: item.name, proficiency: item.proficiency });
      byCategory.set(item.category, list);
    }
    return Array.from(byCategory.entries()).map(([title, skills], idx) => ({
      id: String(idx + 1).padStart(2, "0"),
      title,
      skills,
    }));
  }

  const fallback: SkillCategory[] = groupSkills(profile.skills);
  return fallback.map((cat) => ({
    id: cat.id,
    title: cat.title,
    skills: cat.skills.map((name) => ({ name })),
  }));
}

const PROJECT_DESC_TRANSLATION_KEYS: Record<string, string> = {
  senaor: "projects.senaorDesc",
  bahja: "projects.bahjaDesc",
  quoteify: "projects.quoteifyDesc",
  cafe: "projects.cafeDesc",
  helpdesk: "projects.helpdeskDesc",
  ava: "projects.avaDesc",
  bms: "projects.bmsDesc",
  ecommerce: "projects.ecomDesc",
  mastewal: "projects.mastewalDesc",
  movienight: "projects.movieDesc",
  "mental-health": "projects.tsinatDesc",
  koti: "projects.kotiDesc",
};

/** Resolves localized project description for known built-in projects while keeping custom CMS text intact. */
export function getLocalizedProjectDescription(
  projectId: string,
  language: string,
  fallbackDescription: string,
  t: (path: string) => string,
): string {
  if (language === "en") return fallbackDescription;
  const key = PROJECT_DESC_TRANSLATION_KEYS[projectId];
  return key ? t(key) : fallbackDescription;
}
