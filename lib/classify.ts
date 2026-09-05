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
  "Content",
  "Strategy",
  "Sales & Marketing",
  "Operations",
  "Finance",
  "People",
  "Support",
  "Education",
  "Healthcare",
  "Other",
] as const;

export type JobFunction = (typeof FUNCTIONS)[number];

const FUNCTION_RULES: Array<[JobFunction, RegExp]> = [
  ["Design", /\b(designer|design|ux|ui|creative|graphic|motion|illustrat)/i],
  ["Data", /\b(data scien|data analy|data engineer|analytics|machine learning|ml engineer|ai engineer|research scien|business intelligence|statistic|business analyst|systems analyst|decision intelligence|master data|data extraction|data steward|data quality)/i],
  // A few tokens here carry a trailing \b against this file's usual rule,
  // because without one they swallow real words: react/reaction, sap/sapient,
  // java/javascript-adjacent noise, cto/october.
  ["Engineering", /\b(engineer|developer|sde|programmer|architect|devops|sre|qa\b|quality assurance|tester|testing|test analyst|full[- ]?stack|backend|back[- ]end|frontend|front[- ]end|android|ios\b|mobile dev|platform|infrastructur|security|technical program|tech(nical)? lead|react\b|node\.?js|java\b|python|\.net\b|sap\b|oracle|app(lication)?s? development|itsm|solution implementation|technician|draughtsman|drafting|chief technology|cto\b|network (routing|engineer|admin)|workday|intune|sharepoint|windows \d|linux|netapp|storage\b|waf\b|vmware|citrix|middleware|mainframe|firewall|active directory|kofax)/i],
  ["Product", /\b(product manag|product owner|associate product|group product|technical product|product analy|product ops)/i],
  ["Finance", /\b(financ|accountant|accounts|audit|tax\b|treasury|controller|payroll|billing|invest(?:ment)? bank)/i],
  // Ahead of People, which owns "learning" and "training". NCR is thick with
  // colleges and edtech, and 67 of the unclassified roles were teaching jobs.
  ["Education", /\b(professor|faculty|lecturer|teacher|tutor|principal|librarian|prt\b|tgt\b|pgt\b|academic (coordinator|counsel)|curriculum|(french|spanish|german|english|hindi|language|maths?|science) (trainer|teacher|tutor))/i],
  ["Healthcare", /\b(doctor|physician|dermatolog|dentist|nurse|therapist|physio|clinical|pharmac|radiolog|patholog|medical officer|surgeon|nutritionist|dietician)/i],
  ["People", /\b(recruit|talent|human resource|hr\b|people ops|people partner|learning|training)/i],
  ["Support", /\b(customer support|customer success|customer service|technical support|help ?desk|service desk|client servicing|customer experience|client success|creator success|client service|retention|renewals|relationship manag)/i],
  // Ahead of Sales & Marketing, which used to own the word "content". A
  // copywriter is not a marketer, and lumping them together made the biggest
  // bucket on the board bigger still.
  ["Content", /\b(copy ?writer|copy ?writing|content\b|video edit|video making|videograph|youtube|podcast|journalist|editor\b|writer\b)/i],
  // Counselling and admissions sit here on purpose: at an edtech, an
  // "Admissions Counselor" is an inside sales job, and there are enough of
  // them on this board to matter.
  ["Sales & Marketing", /\b(sales|marketing|market(er|ers)\b|growth|business development|account manag|account executive|account development|account direct|partnership|seo\b|search engine optimi|paid media|social media|brand|public relation|category manag|demand gen|crm\b|key account|orm\b|bdr\b|e-?commerce|outreach|counsel(or|lor|ling)|admission|inside sales|telecall|pre-?sales|leasing|portfolio manag|relationship officer|field officer)/i],
  // After Sales & Marketing so a "growth strategist" stays with growth. What
  // is left is the founder's-office cluster, which is its own career in Indian
  // startups and worth being able to filter for.
  ["Strategy", /\b(founder.?s office|entrepreneur in residence|chief of staff|strateg(y|ist|ic)|corporate development)/i],
  ["Operations", /\b(operation|ops\b|supply chain|logistic|warehouse|procurement|purchasing|sourcing|inventory|vendor|program manag|project (manag|lead|direct)|executive assistant|virtual assistant|personal assistant|coordinator|dispatch|fleet|guest service|admin|legal|complian|risk|quality|process|delivery manag|store manag|facilit)/i],
];

/**
 * A second level under a few functions.
 *
 * "Engineering, 1,133 roles" is a category you cannot shop in. The macro
 * function answers "is this my field"; the specialty answers "is this my job",
 * and for engineering the gap between those two questions is most of the
 * board's largest bucket.
 *
 * Only functions with real internal variety get one. Adding specialties to
 * Finance or People would be inventing distinctions the titles do not make.
 * Roughly half of engineering titles stay unclassified — "Software Engineer"
 * genuinely does not say more than that, and guessing would be worse than
 * leaving it blank.
 */
export const SPECIALTIES: Partial<Record<JobFunction, readonly string[]>> = {
  Engineering: [
    "Frontend",
    "Backend",
    "Full-stack",
    "Mobile",
    "QA & Testing",
    "DevOps & Cloud",
    "Security",
    "Enterprise & ERP",
    "IT support & infra",
    "Embedded & hardware",
  ],
  "Sales & Marketing": ["Sales", "Marketing", "Growth", "Partnerships"],
};

const SPECIALTY_RULES: Partial<Record<JobFunction, Array<[string, RegExp]>>> = {
  Engineering: [
    // Full-stack first: a "full stack react developer" is not a frontend role.
    ["Full-stack", /\bfull[- ]?stack/i],
    ["Mobile", /\b(android|ios\b|flutter|react native|mobile (app|develop)|kotlin|swift\b)/i],
    ["QA & Testing", /\b(qa\b|quality assurance|tester|testing|test (engineer|analyst|automation)|sdet)/i],
    ["Security", /\b(security|cyber|soc\b|penetration|vapt|waf\b|firewall|iam\b)/i],
    ["Enterprise & ERP", /\b(sap\b|oracle|salesforce|workday|servicenow|dynamics|peoplesoft|erp\b|netsuite)/i],
    ["DevOps & Cloud", /\b(devops|sre\b|site reliability|cloud|aws\b|azure|gcp\b|kubernetes|docker|infrastructur|platform engineer)/i],
    ["IT support & infra", /\b(it support|help ?desk|service desk|network|system admin|storage|netapp|vmware|citrix|desktop support|technician)/i],
    ["Embedded & hardware", /\b(embedded|firmware|vlsi|pcb\b|hardware|iot\b|electronics|mechanical|electrical)/i],
    ["Frontend", /\b(frontend|front[- ]end|react|angular|vue|ui develop|javascript|typescript|web develop)/i],
    ["Backend", /\b(backend|back[- ]end|api develop|node\.?js|django|spring|micro ?services|golang)/i],
  ],
  "Sales & Marketing": [
    ["Partnerships", /\b(partnership|alliance|channel|business development|bd\b|bdr\b)/i],
    ["Growth", /\b(growth|performance market|paid media|seo\b|search engine optimi|demand gen|crm\b)/i],
    ["Marketing", /\b(marketing|market(er|ers)\b|brand|social media|public relation|communications)/i],
    ["Sales", /\b(sales|account (manag|executive|direct)|key account|inside sales|telecall|counsel(or|lor|ling)|admission|revenue)/i],
  ],
};

/** The narrower label under `fn`, or undefined when the title does not say. */
export function specialtyOf(title: string, fn: JobFunction): string | undefined {
  for (const [name, re] of SPECIALTY_RULES[fn] ?? []) if (re.test(title)) return name;
  return undefined;
}

export function functionOf(title: string): JobFunction {
  for (const [fn, re] of FUNCTION_RULES) if (re.test(title)) return fn;
  return "Other";
}

/**
 * Whether the listing says it is remote.
 *
 * "Says" is doing real work in that sentence. None of the four sources carries
 * a workplace-type field — LinkedIn's `workType` is the job function, not the
 * arrangement — so the only evidence is the words in the title, and 22 of 5,228
 * listings volunteer them. A false here means "not stated", never "on-site",
 * which is why the filter shows its count: 22 is the honest size of what we
 * know, not a claim about the rest of the board.
 */
export function isRemote(title = "", location = ""): boolean {
  return /\b(remote|work from home|wfh)\b/i.test(`${title} ${location}`);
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
