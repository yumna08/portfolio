import { z } from "zod";

export const portfolioProjectSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
  color: z.string(),
  liveUrl: z.string(),
  githubUrl: z.string(),
  imageUrl: z.string().optional(),
});

export const portfolioExperienceSchema = z.object({
  role: z.string(),
  company: z.string(),
  type: z.string(),
  period: z.string(),
  location: z.string(),
  description: z.string(),
});

export const portfolioSchema = z.object({
  name: z.string(),
  role: z.string(),
  location: z.string(),
  city: z.string(),
  email: z.string(),
  phone: z.string().optional(),
  tagline: z.string(),
  bio: z.string(),
  cvUrl: z.string(),
  education: z.object({
    title: z.string(),
    school: z.string(),
    period: z.string(),
  }),
  approach: z.string(),
  links: z.object({
    github: z.string(),
    linkedin: z.string(),
    telegram: z.string(),
  }),
  skills: z.array(z.string()),
  projects: z.array(portfolioProjectSchema),
  experience: z.array(portfolioExperienceSchema),
});

export type PortfolioProfile = z.infer<typeof portfolioSchema>;