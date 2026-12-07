export type SampleDatasetId = 'ecommerce' | 'hr' | 'saas';

export interface SampleDatasetMeta {
  id: SampleDatasetId;
  title: string;
  fileName: string;
  subtitle: string;
  accentColor: string;
  rowCount: number;
}

export const SAMPLE_DATASETS: SampleDatasetMeta[] = [
  {
    id: 'ecommerce',
    title: 'E-Commerce Orders',
    fileName: 'ecommerce_orders.csv',
    subtitle: '2,500 rows • Skewed revenue & missing prices',
    accentColor: '#38BDF8',
    rowCount: 2500,
  },
  {
    id: 'hr',
    title: 'HR Employee Attrition',
    fileName: 'hr_employee_attrition.csv',
    subtitle: '2,500 rows • Salary outliers & class imbalance',
    accentColor: '#10B981',
    rowCount: 2500,
  },
  {
    id: 'saas',
    title: 'SaaS Marketing Funnel',
    fileName: 'saas_marketing_funnel.csv',
    subtitle: '2,500 rows • Pipeline outage & duplicate IDs',
    accentColor: '#8B5CF6',
    rowCount: 2500,
  },
];

/** Deterministic Mulberry32 PRNG so sample datasets are repeatable and fast. */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(rand: () => number, items: Array<{ value: T; weight: number }>): T {
  const total = items.reduce((acc, item) => acc + item.weight, 0);
  let r = rand() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item.value;
  }
  return items[items.length - 1].value;
}

function normalRandom(rand: () => number, mean: number, stdDev: number): number {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z * stdDev;
}

function formatDateFromDayOffset(startYear: number, dayOffset: number): string {
  const d = new Date(Date.UTC(startYear, 0, 1 + dayOffset));
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Procedurally generates 2,500 realistic rows for E-Commerce Orders:
 * - ~12% missing values in `revenue` & `discount_pct`
 * - Heavily right-skewed `revenue` (most orders ₹500–₹3,000, rare B2B orders ₹1,50,000+)
 * - 15 exact duplicate rows
 */
function generateEcommerceOrdersCsv(): string {
  const rand = createSeededRandom(202501);
  const header = 'order_id,order_date,category,revenue,discount_pct,is_returned';
  const categories = [
    { value: 'Electronics', weight: 0.28 },
    { value: 'Apparel', weight: 0.24 },
    { value: 'Home & Kitchen', weight: 0.2 },
    { value: 'Beauty & Care', weight: 0.13 },
    { value: 'Books & Stationery', weight: 0.09 },
    { value: 'Accessories', weight: 0.06 },
  ];

  const uniqueTarget = 2485;
  const rows: string[] = [];

  for (let i = 0; i < uniqueTarget; i++) {
    const orderId = `ORD-${10001 + i}`;
    const orderDate = formatDateFromDayOffset(2025, Math.floor(rand() * 365));
    const category = pickWeighted(rand, categories);

    // ~11.6% missing in revenue with realistic bursts for heatmap visibility
    const inMissingBurst = (i >= 500 && i < 570) || (i >= 1450 && i < 1525);
    const revenueMissing = inMissingBurst ? rand() < 0.72 : rand() < 0.08;

    let revenueCell = '';
    if (!revenueMissing) {
      let amount: number;
      if (rand() < 0.0065) {
        // Rare B2B bulk orders ₹1,50,000+
        amount = 150000 + Math.round(rand() * 95000);
      } else if (rand() < 0.015) {
        // Mid-high orders creating long right tail
        amount = 4200 + Math.round(rand() * 14000);
      } else {
        // Right-skewed consumer orders mostly ₹500–₹3,000
        const skew = Math.pow(rand(), 1.85);
        const decimal = rand() < 0.3 ? 0.5 : 0;
        amount = Math.round(500 + skew * 2500) + decimal;
      }
      revenueCell = `₹${amount}`;
    } else {
      const missingVariants = ['', 'N/A', 'null'];
      revenueCell = missingVariants[Math.floor(rand() * missingVariants.length)];
    }

    // ~12% missing in discount_pct with slight partial bursts
    const discountBurst = i >= 950 && i < 1030;
    const discountMissing = discountBurst ? rand() < 0.65 : rand() < 0.105;
    let discountCell = '';
    if (!discountMissing) {
      const discount = Math.round(Math.pow(rand(), 1.4) * 40 * 10) / 10;
      discountCell = discount.toFixed(1);
    } else {
      discountCell = rand() < 0.5 ? '' : 'NA';
    }

    const isReturned = rand() < 0.085 ? 'true' : 'false';
    rows.push(`${orderId},${orderDate},${category},${revenueCell},${discountCell},${isReturned}`);
  }

  // Inject 15 exact duplicate rows dispersed into the dataset (total = 2,500)
  for (let d = 0; d < 15; d++) {
    const sourceIdx = Math.floor((d * 157 + 42) % uniqueTarget);
    const insertPos = Math.min(rows.length, sourceIdx + 5 + d * 3);
    rows.splice(insertPos, 0, rows[sourceIdx]);
  }

  return `${header}\n${rows.join('\n')}`;
}

/**
 * Procedurally generates 2,500 realistic rows for HR Employee Attrition:
 * - Extreme executive salary outliers
 * - Bell-curved age distribution
 * - 84% No / 16% Yes class imbalance
 */
function generateHrAttritionCsv(): string {
  const rand = createSeededRandom(202502);
  const header = 'emp_id,department,age,monthly_salary,years_at_company,attrition';
  const departments = [
    { value: 'Engineering', weight: 0.31 },
    { value: 'Sales', weight: 0.22 },
    { value: 'Operations', weight: 0.16 },
    { value: 'Product', weight: 0.11 },
    { value: 'Marketing', weight: 0.09 },
    { value: 'Finance', weight: 0.06 },
    { value: 'HR', weight: 0.05 },
  ];

  const rows: string[] = [];
  for (let i = 0; i < 2500; i++) {
    const empId = `EMP-${10001 + i}`;
    const dept = pickWeighted(rand, departments);

    // Bell-curved age distribution centered at 34, clamped [20, 63]
    const rawAge = Math.round(normalRandom(rand, 34, 7.5));
    const age = Math.max(20, Math.min(63, rawAge));

    const yearsRaw = Math.floor(Math.pow(rand(), 1.6) * Math.max(1, age - 19));
    const yearsAtCompany = Math.min(24, yearsRaw);

    // Occasional missing values (~2% in years_at_company for realism)
    const yearsCell = rand() < 0.022 ? '' : String(yearsAtCompany);

    // Monthly salary: normal staff $3,600-$13,500, plus ~28 extreme executive outliers $34,000-$72,000
    let salary: number;
    if (rand() < 0.011) {
      salary = Math.round(34000 + rand() * 38000);
    } else {
      const base = 4200 + yearsAtCompany * 320 + (dept === 'Engineering' || dept === 'Product' ? 1400 : 0);
      salary = Math.max(3200, Math.round(normalRandom(rand, base, 1450)));
    }

    // Exact 84% No / 16% Yes class imbalance
    const attrition = i % 25 < 4 ? 'Yes' : 'No';
    rows.push(`${empId},${dept},${age},$${salary},${yearsCell},${attrition}`);
  }

  return `${header}\n${rows.join('\n')}`;
}

/**
 * Procedurally generates 2,500 realistic rows for SaaS Marketing Funnel:
 * - Contiguous block of missing `utm_source` values (rows 800–1,150) for heatmap outage
 * - Duplicate lead rows (~12 exact duplicates)
 */
function generateSaasFunnelCsv(): string {
  const rand = createSeededRandom(202503);
  const header = 'lead_id,signup_date,utm_source,pages_visited,plan_tier,converted';
  const sources = [
    { value: 'organic_search', weight: 0.34 },
    { value: 'paid_search', weight: 0.24 },
    { value: 'linkedin', weight: 0.17 },
    { value: 'referral', weight: 0.11 },
    { value: 'direct', weight: 0.09 },
    { value: 'product_hunt', weight: 0.05 },
  ];
  const plans = [
    { value: 'Free', weight: 0.56 },
    { value: 'Starter', weight: 0.24 },
    { value: 'Pro', weight: 0.15 },
    { value: 'Enterprise', weight: 0.05 },
  ];

  const uniqueTarget = 2488;
  const rows: string[] = [];

  for (let i = 0; i < uniqueTarget; i++) {
    const leadId = `LEAD-${20001 + i}`;
    const signupDate = formatDateFromDayOffset(2025, Math.floor((i / uniqueTarget) * 180));

    // Tracking pipeline outage: rows 800..1150 (0-based 799..1149) missing utm_source
    let utmSource: string;
    if (i >= 799 && i <= 1149) {
      utmSource = '';
    } else if (rand() < 0.018) {
      utmSource = 'null';
    } else {
      utmSource = pickWeighted(rand, sources);
    }

    const pagesVisited =
      rand() < 0.012
        ? Math.round(45 + rand() * 90)
        : Math.max(1, Math.round(1 + Math.pow(rand(), 1.9) * 18));

    const planTier = pickWeighted(rand, plans);
    const convertProb = planTier === 'Enterprise' ? 0.36 : planTier === 'Pro' ? 0.25 : planTier === 'Starter' ? 0.14 : 0.05;
    const converted = rand() < convertProb ? 'true' : 'false';

    rows.push(`${leadId},${signupDate},${utmSource},${pagesVisited},${planTier},${converted}`);
  }

  // Inject 12 duplicate IDs/rows (total = 2,500)
  for (let d = 0; d < 12; d++) {
    const sourceIdx = (d * 173 + 25) % 750;
    const insertPos = Math.min(rows.length, sourceIdx + 2 + d);
    rows.splice(insertPos, 0, rows[sourceIdx]);
  }

  return `${header}\n${rows.join('\n')}`;
}

export function generateSampleDataset(id: SampleDatasetId): {
  fileName: string;
  csvText: string;
} {
  switch (id) {
    case 'ecommerce':
      return {
        fileName: 'ecommerce_orders.csv',
        csvText: generateEcommerceOrdersCsv(),
      };
    case 'hr':
      return {
        fileName: 'hr_employee_attrition.csv',
        csvText: generateHrAttritionCsv(),
      };
    case 'saas':
      return {
        fileName: 'saas_marketing_funnel.csv',
        csvText: generateSaasFunnelCsv(),
      };
  }
}
