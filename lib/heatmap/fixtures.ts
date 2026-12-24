import { FIXTURE_AS_OF } from "@/lib/heatmap/constants";
import type {
  AtsFilter,
  HeatmapParams,
  JobPostingSignal,
  WorkMode,
} from "@/lib/heatmap/types";

type SeedCompany = {
  company: string;
  industry: string;
  ats: AtsFilter;
  ghostBias: number;
  cadence: number;
};

const COMPANIES: SeedCompany[] = [
  { company: "Northline", industry: "saas", ats: "greenhouse", ghostBias: 0.18, cadence: 1.4 },
  { company: "Harborstack", industry: "saas", ats: "ashby", ghostBias: 0.22, cadence: 1.1 },
  { company: "Pinemetric", industry: "saas", ats: "lever", ghostBias: 0.41, cadence: 0.7 },
  { company: "Cobalt Pay", industry: "fintech", ats: "greenhouse", ghostBias: 0.27, cadence: 1.2 },
  { company: "Ledgerlane", industry: "fintech", ats: "workday", ghostBias: 0.55, cadence: 0.5 },
  { company: "Riverclear", industry: "fintech", ats: "ashby", ghostBias: 0.2, cadence: 1.0 },
  { company: "Alder Health", industry: "healthcare", ats: "workday", ghostBias: 0.48, cadence: 0.6 },
  { company: "Nimbus Care", industry: "healthcare", ats: "greenhouse", ghostBias: 0.31, cadence: 0.9 },
  { company: "Fieldnote Bio", industry: "healthcare", ats: "lever", ghostBias: 0.36, cadence: 0.8 },
  { company: "Volt Meadow", industry: "climate", ats: "ashby", ghostBias: 0.16, cadence: 1.3 },
  { company: "Keel Grid", industry: "climate", ats: "greenhouse", ghostBias: 0.29, cadence: 0.9 },
  { company: "Sable Current", industry: "climate", ats: "lever", ghostBias: 0.44, cadence: 0.6 },
];

const ROLE_TITLES: Record<string, string[]> = {
  "software engineer": [
    "Software Engineer",
    "Senior Software Engineer",
    "Staff Software Engineer",
  ],
  "product manager": [
    "Product Manager",
    "Senior Product Manager",
    "Group Product Manager",
  ],
  "data scientist": [
    "Data Scientist",
    "Senior Data Scientist",
    "Machine Learning Scientist",
  ],
  designer: ["Product Designer", "Senior Product Designer", "Design Lead"],
};

const WORK_MODES: WorkMode[] = ["remote", "hybrid", "onsite"];

export function loadFixturePostings(
  params: HeatmapParams,
  asOf = FIXTURE_AS_OF,
): JobPostingSignal[] {
  const asOfMs = Date.parse(asOf);
  const postings: JobPostingSignal[] = [];

  for (const company of COMPANIES) {
    const titles = titlesForRole(params.role);
    for (const [titleIndex, title] of titles.entries()) {
      for (const [modeIndex, workMode] of WORK_MODES.entries()) {
        const copies = 1 + ((hash(`${company.company}:${title}:${workMode}`) % 3) === 0 ? 1 : 0);
        for (let copy = 0; copy < copies; copy += 1) {
          const seed = hash(
            `${company.company}|${title}|${workMode}|${copy}|${titleIndex}|${modeIndex}`,
          );
          const ageDays = 2 + (seed % 62);
          const postedAt = new Date(asOfMs - ageDays * 86_400_000).toISOString();
          const salaryListed = seed % 100 > Math.round(company.ghostBias * 90);
          const salaryMin = salaryListed ? 120_000 + (seed % 40) * 1000 : undefined;
          const salaryMax = salaryListed ? (salaryMin ?? 0) + 30_000 : undefined;
          const vague = company.ghostBias > 0.4 || seed % 7 === 0;
          postings.push({
            id: `${slugify(company.company)}-${titleIndex}-${modeIndex}-${copy}`,
            company: company.company,
            title,
            roleFamily: roleFamily(title),
            industry: company.industry,
            workMode,
            ats: company.ats,
            location:
              workMode === "remote"
                ? "Remote"
                : workMode === "hybrid"
                  ? "Hybrid · New York"
                  : "Onsite · New York",
            postedAt,
            lastSeenAt: asOf,
            salaryMin,
            salaryMax,
            applyUrl: applyUrlFor(company, seed),
            sourceUrl: `https://jobs.example/${slugify(company.company)}/${slugify(title)}-${copy}`,
            description: vague
              ? `${title} at ${company.company}. Join a growing team. Always hiring for pipeline roles.`
              : `${title} at ${company.company}. Ship product with a named squad, published interview loop, and a salary band. Stack includes TypeScript and Postgres.`,
            repostCount: seed % 11 === 0 ? 3 : seed % 5 === 0 ? 1 : 0,
            applyStepsEstimate: applyStepsFor(company.ats, seed),
          });
        }
      }
    }
  }

  return filterPostings(postings, params);
}

export function filterPostings(
  postings: JobPostingSignal[],
  params: HeatmapParams,
): JobPostingSignal[] {
  const roleNeedle = params.role.trim().toLowerCase();
  const industryNeedle = params.industry.trim().toLowerCase();
  const companyNeedle = params.company.trim().toLowerCase();

  return postings.filter((posting) => {
    const roleOk =
      !roleNeedle ||
      posting.title.toLowerCase().includes(roleNeedle) ||
      posting.roleFamily.includes(roleNeedle) ||
      roleFamily(params.role) === posting.roleFamily;
    const industryOk =
      !industryNeedle || posting.industry.toLowerCase() === industryNeedle;
    const modeOk =
      params.workMode === "any" || posting.workMode === params.workMode;
    const companyOk =
      !companyNeedle || posting.company.toLowerCase().includes(companyNeedle);
    const atsOk = !params.ats || posting.ats === params.ats;
    return roleOk && industryOk && modeOk && companyOk && atsOk;
  });
}

function titlesForRole(role: string): string[] {
  const key = role.trim().toLowerCase();
  if (ROLE_TITLES[key]) return ROLE_TITLES[key];
  const family = roleFamily(role);
  const matched = Object.entries(ROLE_TITLES).find(([name]) =>
    family.includes(roleFamily(name)),
  );
  return matched?.[1] ?? [`${titleCase(role) || "Open Role"}`];
}

function roleFamily(value: string): string {
  const lower = value.toLowerCase();
  if (lower.includes("product manager") || lower.includes("product management")) {
    return "product manager";
  }
  if (lower.includes("data") || lower.includes("machine learning")) {
    return "data scientist";
  }
  if (lower.includes("design")) return "designer";
  return "software engineer";
}

function applyUrlFor(company: SeedCompany, seed: number): string {
  const host =
    company.ats === "greenhouse"
      ? "boards.greenhouse.io"
      : company.ats === "lever"
        ? "jobs.lever.co"
        : company.ats === "ashby"
          ? "jobs.ashbyhq.com"
          : "company.wd1.myworkdayjobs.com";
  if (company.ghostBias > 0.45 && seed % 2 === 0) {
    return `https://${host}/${slugify(company.company)}`;
  }
  return `https://${host}/${slugify(company.company)}/jobs/${seed % 1000}`;
}

function applyStepsFor(ats: AtsFilter, seed: number): number {
  switch (ats) {
    case "ashby":
      return 2 + (seed % 2);
    case "greenhouse":
      return 3 + (seed % 2);
    case "lever":
      return 3 + (seed % 3);
    case "workday":
      return 6 + (seed % 3);
    default: {
      const exhaustive: never = ats;
      return exhaustive;
    }
  }
}

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function titleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
