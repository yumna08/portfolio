export type SkillCategory = {
  id: string;
  title: string;
  skills: string[];
};

const CATEGORY_RULES: { id: string; title: string; keywords: string[] }[] = [
  {
    id: "01",
    title: "Languages",
    keywords: [
      "javascript",
      "typescript",
      "python",
      "php",
      "c++",
      "c#",
      "java",
      "go",
      "rust",
      "sql",
      "html",
      "css",
      "swift",
      "kotlin",
    ],
  },
  {
    id: "02",
    title: "Backend",
    keywords: [
      "node",
      "express",
      "django",
      "fastapi",
      "flask",
      "postgresql",
      "postgres",
      "mongodb",
      "mysql",
      "prisma",
      "redis",
      "graphql",
    ],
  },
  {
    id: "03",
    title: "Frontend",
    keywords: ["react", "next", "vue", "angular", "svelte", "tailwind", "bootstrap", "sass", "vite"],
  },
  {
    id: "04",
    title: "Tools & DevOps",
    keywords: [
      "git",
      "github",
      "gitlab",
      "docker",
      "kubernetes",
      "aws",
      "azure",
      "vscode",
      "postman",
      "notion",
      "figma",
    ],
  },
];

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9+#]/g, "");
}

function matchesCategory(skill: string, keywords: string[]): boolean {
  const normalizedSkill = normalize(skill);
  return keywords.some((keyword) => normalizedSkill.includes(normalize(keyword)));
}

/** Bucket a flat skills array into display categories for the ticket theme. */
export function groupSkills(skills: string[]): SkillCategory[] {
  const assigned = new Set<string>();
  const categories: SkillCategory[] = [];

  for (const rule of CATEGORY_RULES) {
    const matched = skills.filter((skill) => !assigned.has(skill) && matchesCategory(skill, rule.keywords));
    matched.forEach((skill) => assigned.add(skill));
    if (matched.length > 0) {
      categories.push({ id: rule.id, title: rule.title, skills: matched });
    }
  }

  const remaining = skills.filter((skill) => !assigned.has(skill));
  if (remaining.length > 0) {
    categories.push({ id: "99", title: "Other", skills: remaining });
  }

  return categories;
}
