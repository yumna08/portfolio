import { z } from "zod";
import { groupSkills } from "./group-skills";

const CONTROL_OR_WHITESPACE_RE = /[\u0000-\u001f\u007f\s]/;

export function isSafeHttpUrl(value: string): boolean {
  if (!value || CONTROL_OR_WHITESPACE_RE.test(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isSafeRelativeAssetPath(value: string): boolean {
  if (!value || CONTROL_OR_WHITESPACE_RE.test(value)) return false;
  if (!value.startsWith("/") || value.startsWith("//")) return false;
  if (value.includes("\\") || value.includes("..")) return false;
  return true;
}

export const safeExternalUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(isSafeHttpUrl, { message: "URL must use http:// or https://" });

export const optionalSafeExternalUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => value === "" || isSafeHttpUrl(value), {
    message: "URL must be empty or use http:// or https://",
  });

export const safeAssetOrExternalUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => isSafeHttpUrl(value) || isSafeRelativeAssetPath(value), {
    message: "URL must use http(s):// or a safe relative /path",
  });

export const optionalSafeAssetOrExternalUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (value) => value === "" || isSafeHttpUrl(value) || isSafeRelativeAssetPath(value),
    { message: "URL must be empty, http(s)://, or a safe relative /path" },
  );

export const publishStatusSchema = z.enum(["published", "draft"]);

export const portfolioProjectSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(4000),
  tags: z.array(z.string().trim().min(1).max(60)).max(20),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{3,8}$/, {
    message: "Color must be a valid hex code",
  }),
  liveUrl: optionalSafeExternalUrlSchema,
  githubUrl: optionalSafeExternalUrlSchema,
  imageUrl: optionalSafeAssetOrExternalUrlSchema.optional(),
  category: z.string().trim().max(80).optional(),
  featured: z.boolean().optional(),
  status: publishStatusSchema.optional(),
  visible: z.boolean().optional(),
  order: z.number().int().min(0).max(1000).optional(),
});

export const portfolioExperienceSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  role: z.string().trim().min(1).max(160),
  company: z.string().trim().min(1).max(160),
  type: z.string().trim().min(1).max(80),
  period: z.string().trim().min(1).max(80),
  startDate: z.string().trim().max(40).optional(),
  endDate: z.string().trim().max(40).optional(),
  current: z.boolean().optional(),
  location: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(4000),
  responsibilities: z.array(z.string().trim().min(1).max(500)).max(20).optional(),
  status: publishStatusSchema.optional(),
  visible: z.boolean().optional(),
  order: z.number().int().min(0).max(1000).optional(),
});

export const portfolioSkillSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(80),
  category: z.string().trim().min(1).max(80),
  proficiency: z.string().trim().max(60).optional(),
  order: z.number().int().min(0).max(1000),
  visible: z.boolean(),
});

export const portfolioEducationSchema = z.object({
  id: z.string().trim().min(1).max(80),
  institution: z.string().trim().min(1).max(200),
  degree: z.string().trim().min(1).max(160),
  fieldOfStudy: z.string().trim().max(160).optional(),
  startDate: z.string().trim().max(40),
  endDate: z.string().trim().max(40),
  description: z.string().trim().max(2000).optional(),
  visible: z.boolean(),
  order: z.number().int().min(0).max(1000),
});

export const portfolioCertificationSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(180),
  issuer: z.string().trim().min(1).max(180),
  date: z.string().trim().max(60),
  description: z.string().trim().max(2000),
  url: optionalSafeExternalUrlSchema,
  imageUrl: optionalSafeAssetOrExternalUrlSchema,
  status: publishStatusSchema,
  visible: z.boolean(),
  order: z.number().int().min(0).max(1000),
});

export const portfolioAchievementSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(180),
  issuer: z.string().trim().max(180),
  date: z.string().trim().max(60),
  description: z.string().trim().max(2000),
  url: optionalSafeExternalUrlSchema,
  status: publishStatusSchema,
  visible: z.boolean(),
  order: z.number().int().min(0).max(1000),
});

export const siteSettingsSchema = z.object({
  seoTitle: z.string().trim().min(1).max(160),
  seoDescription: z.string().trim().min(1).max(400),
  ogImageUrl: safeAssetOrExternalUrlSchema,
  defaultTheme: z.enum(["ticket", "classic"]),
  showAssistant: z.boolean(),
});

export const portfolioSchema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().min(1).max(160),
  location: z.string().trim().min(1).max(120),
  city: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).optional(),
  tagline: z.string().trim().min(1).max(600),
  bio: z.string().trim().min(1).max(4000),
  cvUrl: safeAssetOrExternalUrlSchema,
  avatarUrl: optionalSafeAssetOrExternalUrlSchema.optional(),
  availability: z.string().trim().max(200).optional(),
  education: z.object({
    title: z.string().trim().min(1).max(160),
    school: z.string().trim().min(1).max(200),
    period: z.string().trim().min(1).max(80),
  }),
  educationItems: z.array(portfolioEducationSchema).max(20).optional(),
  approach: z.string().trim().min(1).max(300),
  links: z.object({
    github: safeExternalUrlSchema,
    linkedin: safeExternalUrlSchema,
    telegram: safeExternalUrlSchema,
    website: optionalSafeExternalUrlSchema.optional(),
    x: optionalSafeExternalUrlSchema.optional(),
  }),
  skills: z.array(z.string().trim().min(1).max(80)).max(100),
  skillItems: z.array(portfolioSkillSchema).max(120).optional(),
  projects: z.array(portfolioProjectSchema).max(50),
  experience: z.array(portfolioExperienceSchema).max(30),
  certifications: z.array(portfolioCertificationSchema).max(40).optional(),
  achievements: z.array(portfolioAchievementSchema).max(40).optional(),
  siteSettings: siteSettingsSchema.optional(),
});

export const adminActivityEntrySchema = z.object({
  id: z.string().trim().min(1).max(80),
  timestamp: z.string(),
  action: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(300),
});

export const cmsDocumentSchema = z.object({
  version: z.number().int().min(1),
  updatedAt: z.string(),
  publishedAt: z.string().nullable(),
  draft: portfolioSchema,
  published: portfolioSchema,
  activityLog: z.array(adminActivityEntrySchema).max(200),
});

export type PortfolioProject = z.infer<typeof portfolioProjectSchema>;
export type PortfolioExperience = z.infer<typeof portfolioExperienceSchema>;
export type PortfolioSkill = z.infer<typeof portfolioSkillSchema>;
export type PortfolioEducation = z.infer<typeof portfolioEducationSchema>;
export type PortfolioCertification = z.infer<typeof portfolioCertificationSchema>;
export type PortfolioAchievement = z.infer<typeof portfolioAchievementSchema>;
export type SiteSettings = z.infer<typeof siteSettingsSchema>;
export type PortfolioProfile = z.infer<typeof portfolioSchema>;
export type AdminActivityEntry = z.infer<typeof adminActivityEntrySchema>;
export type CmsDocument = z.infer<typeof cmsDocumentSchema>;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  seoTitle: "Siham Yimam | Software Developer & AI Specialist",
  seoDescription:
    "Portfolio of Siham Yimam — Software Developer & AI Specialist building web apps with React, Next.js, Node.js, and AI agents.",
  ogImageUrl: "/og-image.png",
  defaultTheme: "ticket",
  showAssistant: true,
};

function slugifyId(value: string, fallback: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || fallback;
}

function splitPeriod(period: string): { startDate: string; endDate: string; current: boolean } {
  const parts = period.split(/[–—-]/).map((part) => part.trim());
  const startDate = parts[0] || period;
  const endDate = parts[1] || "";
  const current = /present|current|now/i.test(endDate);
  return { startDate, endDate, current };
}

function deriveSkillItems(skills: string[]): PortfolioSkill[] {
  const grouped = groupSkills(skills);
  const items: PortfolioSkill[] = [];
  let order = 0;
  for (const group of grouped) {
    for (const skill of group.skills) {
      items.push({
        id: `skill-${slugifyId(skill, String(order))}-${order}`,
        name: skill,
        category: group.title,
        order,
        visible: true,
      });
      order++;
    }
  }
  return items;
}

function deriveEducationItems(
  education: PortfolioProfile["education"],
): PortfolioEducation[] {
  const { startDate, endDate } = splitPeriod(education.period);
  return [
    {
      id: "edu-primary",
      institution: education.school,
      degree: education.title,
      fieldOfStudy: "",
      startDate,
      endDate,
      description: "",
      visible: true,
      order: 0,
    },
  ];
}

const DEFAULT_VERIFIED_ACHIEVEMENTS: PortfolioAchievement[] = [
  {
    id: "astu-hackathon-2025",
    title: "1st Place Winner — ASTU Tech Innovation Hackathon",
    issuer: "Adama Science and Technology University (ASTU)",
    date: "2025",
    description:
      "Designed and built an AI-powered emergency support and automated routing platform.",
    url: "",
    status: "published",
    visible: true,
    order: 0,
  },
];

/**
 * Ensures every optional CMS field on a PortfolioProfile is populated consistently
 * without discarding or altering existing portfolio content.
 */
export function normalizePortfolioProfile(profile: PortfolioProfile): PortfolioProfile {
  const skillItems =
    profile.skillItems && profile.skillItems.length > 0
      ? [...profile.skillItems].sort((a, b) => a.order - b.order)
      : deriveSkillItems(profile.skills);

  const syncedSkills = skillItems.filter((item) => item.visible).map((item) => item.name);

  const educationItems =
    profile.educationItems && profile.educationItems.length > 0
      ? [...profile.educationItems].sort((a, b) => a.order - b.order)
      : deriveEducationItems(profile.education);

  const primaryEdu = educationItems.find((e) => e.visible) ?? educationItems[0];
  const syncedEducation = primaryEdu
    ? {
        title: primaryEdu.degree,
        school: primaryEdu.institution,
        period: primaryEdu.endDate
          ? `${primaryEdu.startDate} – ${primaryEdu.endDate}`
          : primaryEdu.startDate,
      }
    : profile.education;

  const normalizedProjects = [...profile.projects]
    .map((project, index) => ({
      ...project,
      category: project.category || project.tags[0] || "Full-Stack",
      featured: project.featured ?? index === 0,
      status: project.status ?? ("published" as const),
      visible: project.visible ?? true,
      order: project.order ?? index,
    }))
    .sort((a, b) => a.order - b.order);

  const normalizedExperience = [...profile.experience]
    .map((exp, index) => {
      const parsedPeriod = splitPeriod(exp.period);
      return {
        ...exp,
        id: exp.id || `exp-${slugifyId(`${exp.company}-${exp.role}`, String(index))}`,
        startDate: exp.startDate ?? parsedPeriod.startDate,
        endDate: exp.endDate ?? parsedPeriod.endDate,
        current: exp.current ?? parsedPeriod.current,
        responsibilities: exp.responsibilities ?? [],
        status: exp.status ?? ("published" as const),
        visible: exp.visible ?? true,
        order: exp.order ?? index,
      };
    })
    .sort((a, b) => a.order - b.order);

  const certifications = [...(profile.certifications ?? [])].sort((a, b) => a.order - b.order);
  const achievements =
    profile.achievements !== undefined
      ? [...profile.achievements].sort((a, b) => a.order - b.order)
      : DEFAULT_VERIFIED_ACHIEVEMENTS;

  return {
    ...profile,
    avatarUrl: profile.avatarUrl || "/bestcarton.png",
    availability: profile.availability ?? "Available for projects & full-time roles",
    education: syncedEducation,
    educationItems,
    skills: syncedSkills.length > 0 ? syncedSkills : profile.skills,
    skillItems,
    projects: normalizedProjects,
    experience: normalizedExperience,
    certifications,
    achievements,
    siteSettings: {
      ...DEFAULT_SITE_SETTINGS,
      ...(profile.siteSettings ?? {}),
    },
  };
}

/**
 * Strips unpublished/draft and hidden entries before serving portfolio data
 * to public routes, metadata, or the AI assistant.
 */
export function filterPublishedPortfolio(profile: PortfolioProfile): PortfolioProfile {
  const normalized = normalizePortfolioProfile(profile);

  const visibleProjects = normalized.projects.filter(
    (project) => project.status !== "draft" && project.visible !== false,
  );
  const visibleExperience = normalized.experience.filter(
    (job) => job.status !== "draft" && job.visible !== false,
  );
  const visibleSkillItems = (normalized.skillItems ?? []).filter(
    (skill) => skill.visible !== false,
  );
  const visibleEducationItems = (normalized.educationItems ?? []).filter(
    (edu) => edu.visible !== false,
  );
  const visibleCertifications = (normalized.certifications ?? []).filter(
    (cert) => cert.status !== "draft" && cert.visible !== false,
  );
  const visibleAchievements = (normalized.achievements ?? []).filter(
    (ach) => ach.status !== "draft" && ach.visible !== false,
  );

  return {
    ...normalized,
    skills: visibleSkillItems.map((item) => item.name),
    skillItems: visibleSkillItems,
    educationItems: visibleEducationItems,
    projects: visibleProjects,
    experience: visibleExperience,
    certifications: visibleCertifications,
    achievements: visibleAchievements,
  };
}
