/**
 * Derives a function and seniority label from a raw job title.
 *
 * Job boards give us free-text titles ("Sr. Assoc, Enterprise Partnerships"),
 * which are unusable as facets. These rules turn them into two short labels so
 * roles read consistently across LinkedIn and company career pages.
 *
 * Order matters: the first matching rule wins, so put narrow patterns above
 * broad ones (a "Product Designer" is Design, not Product).
 *
 * Patterns anchor with a leading \b only. A trailing \b would break prefix
 * matches — "engineer" must still match "Engineering", "data scien" must match
 * "Data Scientist".
 */

export const FUNCTIONS = [
  "Engineering",
  "Product",
  "Design",
  "Data",
  "Sales & Marketing",
  "Operations",
  "Finance",
  "People",
  "Support",
  "Other",
] as const;

export type JobFunction = (typeof FUNCTIONS)[number];

const FUNCTION_RULES: Array<[JobFunction, RegExp]> = [
  ["Design", /\b(designer|design|ux|ui|creative|graphic|motion|illustrat)/i],
  ["Data", /\b(data scien|data analy|data engineer|analytics|machine learning|ml engineer|ai engineer|research scien|business intelligence|statistic)/i],
  ["Engineering", /\b(engineer|developer|sde|programmer|architect|devops|sre|qa\b|quality assurance|tester|testing|full[- ]?stack|backend|back[- ]end|frontend|front[- ]end|android|ios\b|mobile dev|platform|infrastructur|security|technical program)/i],
  ["Product", /\b(product manag|product owner|associate product|group product|technical product|product analy|product ops)/i],
  ["Finance", /\b(financ|accountant|accounts|audit|tax\b|treasury|controller|payroll|billing|invest(?:ment)? bank)/i],
  ["People", /\b(recruit|talent|human resource|hr\b|people ops|people partner|learning|training)/i],
  ["Support", /\b(customer support|customer success|customer service|technical support|help ?desk|client servicing|customer experience)/i],
  ["Sales & Marketing", /\b(sales|marketing|growth|business development|account manag|account executive|partnership|seo\b|content|social media|brand|public relation|category manag|demand gen|crm\b|key account)/i],
  ["Operations", /\b(operation|ops\b|supply chain|logistic|warehouse|procurement|vendor|program manag|project manag|admin|legal|complian|risk|quality|process|delivery manag|store manag|facilit)/i],
];

export function functionOf(title: string): JobFunction {
  for (const [fn, re] of FUNCTION_RULES) if (re.test(title)) return fn;
  return "Other";
}

export const SENIORITIES = ["Intern", "Junior", "Mid", "Senior", "Lead", "Exec"] as const;
export type Seniority = (typeof SENIORITIES)[number];

const SENIORITY_RULES: Array<[Seniority, RegExp]> = [
  ["Intern", /\b(intern|trainee|apprentice|campus)/i],
  ["Exec", /\b(chief|cxo|ceo\b|cto\b|cfo\b|coo\b|cmo\b|vp\b|vice president|president|founder)/i],
  ["Lead", /\b(head of|head[, -]|director|lead\b|principal|staff engineer|general manag)/i],
  ["Senior", /\b(senior|sr\.?\b|manager|specialist)/i],
  ["Junior", /\b(junior|jr\.?\b|associate|analyst|executive|entry|fresher|assistant)/i],
];

export function seniorityOf(title: string, levelHint?: string): Seniority {
  for (const [s, re] of SENIORITY_RULES) if (re.test(title)) return s;
  // Fall back to the board's own level field when the title says nothing.
  if (levelHint) {
    if (/intern/i.test(levelHint)) return "Intern";
    if (/entry|associate/i.test(levelHint)) return "Junior";
    if (/mid|senior/i.test(levelHint)) return "Senior";
    if (/director|executive/i.test(levelHint)) return "Lead";
  }
  return "Mid";
}
