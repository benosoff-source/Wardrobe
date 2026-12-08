import { addDays } from "../life/plan";

/** Reserved for a future shared tab. Stored, never shown. */
export type HoffEntry = {
  id: string;
  person: string;
  amountPence: number;
  direction: "owed-to-ben" | "ben-owes";
  date: string;
  note: string;
  settled: boolean;
};

export type MoneyOwner = "ben" | "grace" | "joint";
export type BillFrequency = "weekly" | "monthly" | "quarterly" | "annual" | "one-off";

export type Bill = {
  id: string;
  name: string;
  amountPence: number;
  frequency: BillFrequency;
  /** Anchor date, YYYY-MM-DD, Europe/London. */
  dueDate: string;
  account: string;
  owner: MoneyOwner;
  category: string;
};

export type Income = {
  id: string;
  owner: MoneyOwner;
  amountPence: number;
  /** Day of the month, 1–31. Shorter months use the last day. */
  payDay: number;
};

export type CategoryRule = {
  id: string;
  match: string;
  category: string;
};

export type AccountMap = {
  account: string;
  date: string;
  description: string;
  amount: string;
  moneyIn: string;
  moneyOut: string;
};

export type SpendTx = {
  id: string;
  account: string;
  date: string;
  description: string;
  /** Signed pence. Money out is negative. */
  amountPence: number;
  category: string;
  /** Set when this transaction's category was chosen and must not be replaced by a rule. */
  categoryLocked?: boolean;
};

/** Shared categories for bills and spending. Amazon is not one of these. */
export const CATEGORIES = [
  "Groceries",
  "Eating out",
  "Household & DIY",
  "Pets",
  "Electronics",
  "Shopping & clothing",
  "Entertainment & leisure",
  "Subscriptions",
  "Health & fitness",
  "Transport & fuel",
  "Utilities",
  "Phone & broadband",
  "Insurance",
  "Mortgage",
  "Council tax",
  "Loans & transfers",
  "Cash & other",
] as const;

/** Used only when a purchase cannot be matched to a category above. */
export const FALLBACK_CATEGORIES = ["Amazon", "Uncategorised"] as const;

export function categoryGroups(extra: string[] = []): { label: string; categories: string[] }[] {
  const known = new Set<string>([...CATEGORIES, ...FALLBACK_CATEGORIES]);
  const more = [...new Set(extra.map((item) => item.trim()).filter((item) => item && !known.has(item)))].sort((a, b) =>
    a.localeCompare(b, "en-GB"),
  );
  return [
    { label: "Category", categories: [...CATEGORIES, ...more] },
    { label: "Fallback", categories: [...FALLBACK_CATEGORIES] },
  ];
}

export type Household = {
  schema: 1;
  updatedAt: string;
  bills: Bill[];
  income: Income[];
  rules: CategoryRule[];
  maps: AccountMap[];
  transactions: SpendTx[];
  hoff: HoffEntry[];
  /** Monthly holidays and savings target, in pence. Defaults to £500. */
  savingsTargetPence: number;
};

export const DEFAULT_SAVINGS_PENCE = 50_000;

export const BUDGET_PATH = "budget/household.json";

const FREQUENCIES = new Set<BillFrequency>(["weekly", "monthly", "quarterly", "annual", "one-off"]);
const OWNERS = new Set<MoneyOwner>(["ben", "grace", "joint"]);

export function emptyHousehold(): Household {
  return {
    schema: 1,
    updatedAt: "1970-01-01T00:00:00.000Z",
    bills: [],
    income: [],
    rules: [],
    maps: [],
    transactions: [],
    hoff: [],
    savingsTargetPence: DEFAULT_SAVINGS_PENCE,
  };
}

function savingsTargetOf(value: Record<string, unknown>): number {
  if (typeof value.savingsTargetPence !== "number" || !Number.isFinite(value.savingsTargetPence)) return DEFAULT_SAVINGS_PENCE;
  return Math.max(0, Math.round(value.savingsTargetPence));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function asBill(value: unknown): Bill | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string") return null;
  if (typeof value.amountPence !== "number" || typeof value.dueDate !== "string") return null;
  if (!FREQUENCIES.has(value.frequency as BillFrequency)) return null;
  if (!OWNERS.has(value.owner as MoneyOwner)) return null;
  return {
    id: value.id,
    name: value.name,
    amountPence: Math.round(value.amountPence),
    frequency: value.frequency as BillFrequency,
    dueDate: value.dueDate,
    account: typeof value.account === "string" ? value.account : "",
    owner: value.owner as MoneyOwner,
    category: typeof value.category === "string" ? value.category : "",
  };
}

function asIncome(value: unknown): Income | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  if (typeof value.amountPence !== "number" || typeof value.payDay !== "number") return null;
  if (!OWNERS.has(value.owner as MoneyOwner)) return null;
  return {
    id: value.id,
    owner: value.owner as MoneyOwner,
    amountPence: Math.round(value.amountPence),
    payDay: Math.min(31, Math.max(1, Math.round(value.payDay))),
  };
}

function asRule(value: unknown): CategoryRule | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  if (typeof value.match !== "string" || typeof value.category !== "string") return null;
  return { id: value.id, match: value.match, category: value.category };
}

function asMap(value: unknown): AccountMap | null {
  if (!isRecord(value) || typeof value.account !== "string") return null;
  if (typeof value.date !== "string" || typeof value.description !== "string") return null;
  return {
    account: value.account,
    date: value.date,
    description: value.description,
    amount: typeof value.amount === "string" ? value.amount : "",
    moneyIn: typeof value.moneyIn === "string" ? value.moneyIn : "",
    moneyOut: typeof value.moneyOut === "string" ? value.moneyOut : "",
  };
}

function asTx(value: unknown): SpendTx | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  if (typeof value.date !== "string" || typeof value.description !== "string") return null;
  if (typeof value.amountPence !== "number") return null;
  const tx: SpendTx = {
    id: value.id,
    account: typeof value.account === "string" ? value.account : "",
    date: value.date,
    description: value.description,
    amountPence: Math.round(value.amountPence),
    category: typeof value.category === "string" ? value.category : "",
  };
  if (value.categoryLocked === true) tx.categoryLocked = true;
  return tx;
}

function asHoff(value: unknown): HoffEntry | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  if (typeof value.amountPence !== "number" || typeof value.date !== "string") return null;
  if (value.direction !== "owed-to-ben" && value.direction !== "ben-owes") return null;
  return {
    id: value.id,
    person: typeof value.person === "string" ? value.person : "",
    amountPence: Math.round(value.amountPence),
    direction: value.direction,
    date: value.date,
    note: typeof value.note === "string" ? value.note : "",
    settled: Boolean(value.settled),
  };
}

export function parseHousehold(value: unknown): Household {
  const empty = emptyHousehold();
  if (!isRecord(value)) return empty;
  return {
    schema: 1,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : empty.updatedAt,
    bills: Array.isArray(value.bills) ? value.bills.map(asBill).filter((item): item is Bill => item != null) : [],
    income: Array.isArray(value.income) ? value.income.map(asIncome).filter((item): item is Income => item != null) : [],
    rules: Array.isArray(value.rules) ? value.rules.map(asRule).filter((item): item is CategoryRule => item != null) : [],
    maps: Array.isArray(value.maps) ? value.maps.map(asMap).filter((item): item is AccountMap => item != null) : [],
    transactions: Array.isArray(value.transactions) ? value.transactions.map(asTx).filter((item): item is SpendTx => item != null) : [],
    hoff: Array.isArray(value.hoff) ? value.hoff.map(asHoff).filter((item): item is HoffEntry => item != null) : [],
    savingsTargetPence: savingsTargetOf(value),
  };
}

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });

export function formatGbp(pence: number): string {
  return gbp.format(pence / 100);
}

export function poundsToPence(raw: string): number | null {
  const cleaned = raw.replace(/£/g, "").replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0").slice(0, 2));
}

export function penceToPounds(pence: number): string {
  return (pence / 100).toFixed(2);
}

function ymd(year: number, monthIndex: number, day: number): string {
  const last = new Date(year, monthIndex + 1, 0).getDate();
  const d = Math.min(Math.max(day, 1), last);
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Bills that fall on each date from `from` through `until`, both inclusive. */
export function occurrences(bill: Bill, from: string, until: string): string[] {
  if (until < from || !/^\d{4}-\d{2}-\d{2}$/.test(bill.dueDate)) return [];
  if (bill.frequency === "one-off") return bill.dueDate >= from && bill.dueDate <= until ? [bill.dueDate] : [];
  if (bill.frequency === "weekly") {
    let cursor = bill.dueDate;
    if (cursor < from) {
      const days = Math.round((Date.parse(`${from}T00:00:00Z`) - Date.parse(`${cursor}T00:00:00Z`)) / 86400000);
      cursor = addDays(cursor, Math.floor(days / 7) * 7);
      if (cursor < from) cursor = addDays(cursor, 7);
    }
    const dates: string[] = [];
    let guard = 0;
    while (cursor <= until && guard < 80) {
      if (cursor >= from) dates.push(cursor);
      cursor = addDays(cursor, 7);
      guard += 1;
    }
    return dates;
  }
  const step = bill.frequency === "monthly" ? 1 : bill.frequency === "quarterly" ? 3 : 12;
  const [anchorYear, anchorMonth, anchorDay] = bill.dueDate.split("-").map(Number);
  let year = anchorYear;
  let month = anchorMonth - 1;
  let date = ymd(year, month, anchorDay);
  let guard = 0;
  while (date > from && guard < 480) {
    month -= step;
    while (month < 0) {
      month += 12;
      year -= 1;
    }
    date = ymd(year, month, anchorDay);
    guard += 1;
  }
  const dates: string[] = [];
  guard = 0;
  while (date <= until && guard < 480) {
    if (date >= from) dates.push(date);
    month += step;
    while (month > 11) {
      month -= 12;
      year += 1;
    }
    date = ymd(year, month, anchorDay);
    guard += 1;
  }
  return dates;
}

export type UpcomingLine = {
  billId: string;
  name: string;
  date: string;
  amountPence: number;
  runningPence: number;
  owner: MoneyOwner;
  category: string;
};

/** Due dates in the next `days` days, today included, earliest first, with a running total. */
export function upcomingBills(bills: Bill[], today: string, days = 30): UpcomingLine[] {
  const until = addDays(today, days - 1);
  const lines: Omit<UpcomingLine, "runningPence">[] = [];
  for (const bill of bills) {
    for (const date of occurrences(bill, today, until)) {
      lines.push({
        billId: bill.id,
        name: bill.name,
        date,
        amountPence: bill.amountPence,
        owner: bill.owner,
        category: bill.category,
      });
    }
  }
  lines.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, "en-GB"));
  let running = 0;
  return lines.map((line) => {
    running += line.amountPence;
    return { ...line, runningPence: running };
  });
}

export function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthEnd(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return ymd(year, monthNumber - 1, 31);
}

export function billsInMonth(bills: Bill[], month: string): number {
  const from = `${month}-01`;
  const until = monthEnd(month);
  return bills.reduce((sum, bill) => sum + occurrences(bill, from, until).length * bill.amountPence, 0);
}

export function incomeInMonth(income: Income[]): number {
  return income.reduce((sum, entry) => sum + entry.amountPence, 0);
}

export function leftAfterIncome(income: Income[], bills: Bill[], month: string): number {
  return incomeInMonth(income) - billsInMonth(bills, month);
}

/** Pence to set aside each month. Annual and quarterly only. */
export function monthlySetAside(bill: Bill): number | null {
  if (bill.frequency === "annual") return Math.round(bill.amountPence / 12);
  if (bill.frequency === "quarterly") return Math.round(bill.amountPence / 3);
  return null;
}

export function nextDue(bill: Bill, today: string): string | null {
  if (bill.frequency === "one-off") return bill.dueDate >= today ? bill.dueDate : null;
  return occurrences(bill, today, addDays(today, 366 * 4))[0] ?? null;
}

export type Accrual = { bill: Bill; monthlyPence: number; nextDate: string };

export function accruals(bills: Bill[], today: string): Accrual[] {
  const rows: Accrual[] = [];
  for (const bill of bills) {
    const monthlyPence = monthlySetAside(bill);
    const nextDate = nextDue(bill, today);
    if (monthlyPence == null || !nextDate) continue;
    rows.push({ bill, monthlyPence, nextDate });
  }
  rows.sort((a, b) => a.nextDate.localeCompare(b.nextDate) || a.bill.name.localeCompare(b.bill.name, "en-GB"));
  return rows;
}

export function categoryFor(description: string, rules: CategoryRule[]): string {
  const hay = description.toLowerCase();
  for (const rule of rules) {
    const needle = rule.match.trim().toLowerCase();
    if (needle && hay.includes(needle)) return rule.category;
  }
  if (hay.includes("amazon") || hay.includes("amzn")) return "Amazon";
  return "Uncategorised";
}

/** A chosen category wins. Otherwise the rules decide, with Amazon only as a fallback. */
export function effectiveCategory(tx: SpendTx, rules: CategoryRule[]): string {
  if (tx.categoryLocked) return tx.category.trim() || "Uncategorised";
  return categoryFor(tx.description, rules);
}

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const char = src[i];
    if (quoted) {
      if (char === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((line) => line.some((value) => value.trim() !== ""));
}

export function headersOf(rows: string[][]): string[] {
  return (rows[0] ?? []).map((cell) => cell.trim());
}

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

/** British dates: day first. Also ISO dates from some exports. */
export function parseUkDate(raw: string): string | null {
  const value = raw.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const slash = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(value);
  if (slash) {
    const day = Number(slash[1]);
    const month = Number(slash[2]);
    let year = Number(slash[3]);
    if (year < 100) year += 2000;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return ymd(year, month - 1, day);
  }
  const named = /^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/.exec(value);
  if (!named) return null;
  const month = MONTHS[named[2].slice(0, 3).toLowerCase()];
  const day = Number(named[1]);
  if (!month || day < 1 || day > 31) return null;
  return ymd(Number(named[3]), month - 1, day);
}

/** Pounds to signed pence. Parentheses and a trailing DR are money out. */
export function parseMoney(raw: string): number | null {
  let value = raw.trim();
  if (!value || value === "-") return null;
  let sign = 1;
  if (/^\(.*\)$/.test(value)) {
    sign = -1;
    value = value.slice(1, -1).trim();
  }
  if (/\s*dr$/i.test(value)) {
    sign = -1;
    value = value.replace(/\s*dr$/i, "");
  }
  if (value.startsWith("-")) {
    sign = -1;
    value = value.slice(1);
  } else if (value.startsWith("+")) value = value.slice(1);
  value = value.replace(/[£$\s,]/g, "");
  if (!/^\d+(\.\d+)?$/.test(value)) return null;
  return sign * Math.round(Number(value) * 100);
}

function columnIndex(headers: string[], name: string): number {
  const needle = name.trim().toLowerCase();
  if (!needle) return -1;
  return headers.findIndex((header) => header.trim().toLowerCase() === needle);
}

export function transactionId(account: string, date: string, description: string, amountPence: number): string {
  const raw = `${account.trim().toLowerCase()}|${date}|${description.trim().toLowerCase()}|${amountPence}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i += 1) hash = (Math.imul(hash, 33) + raw.charCodeAt(i)) >>> 0;
  return `tx-${hash.toString(36)}`;
}

export function rowsToTransactions(rows: string[][], map: AccountMap, account: string, rules: CategoryRule[]): SpendTx[] {
  const headers = headersOf(rows);
  const dateCol = columnIndex(headers, map.date);
  const descCol = columnIndex(headers, map.description);
  const amountCol = columnIndex(headers, map.amount);
  const inCol = columnIndex(headers, map.moneyIn);
  const outCol = columnIndex(headers, map.moneyOut);
  if (dateCol < 0 || descCol < 0) return [];
  if (amountCol < 0 && inCol < 0 && outCol < 0) return [];
  const out: SpendTx[] = [];
  for (const row of rows.slice(1)) {
    const date = parseUkDate(row[dateCol] ?? "");
    const description = (row[descCol] ?? "").trim();
    if (!date || !description) continue;
    let amount: number | null = null;
    if (amountCol >= 0 && (row[amountCol] ?? "").trim()) amount = parseMoney(row[amountCol] ?? "");
    else if (inCol >= 0 || outCol >= 0) {
      const inn = inCol >= 0 ? parseMoney(row[inCol] ?? "") ?? 0 : 0;
      const spent = outCol >= 0 ? parseMoney(row[outCol] ?? "") ?? 0 : 0;
      amount = Math.abs(inn) - Math.abs(spent);
    }
    if (amount == null || amount === 0) continue;
    out.push({
      id: transactionId(account, date, description, amount),
      account,
      date,
      description,
      amountPence: amount,
      category: categoryFor(description, rules),
    });
  }
  return out;
}

export function findMap(maps: AccountMap[], account: string): AccountMap | null {
  const needle = account.trim().toLowerCase();
  return maps.find((map) => map.account.trim().toLowerCase() === needle) ?? null;
}

export function mapFits(map: AccountMap, headers: string[]): boolean {
  const names = headers.map((header) => header.trim().toLowerCase());
  const has = (name: string) => name.trim() !== "" && names.includes(name.trim().toLowerCase());
  if (!has(map.date) || !has(map.description)) return false;
  return has(map.amount) || has(map.moneyIn) || has(map.moneyOut);
}

export function guessMap(account: string, headers: string[]): AccountMap {
  const pick = (candidates: string[]) => {
    const exact = headers.find((header) => candidates.includes(header.trim().toLowerCase()));
    if (exact) return exact;
    return (
      headers.find((header) => candidates.some((candidate) => header.trim().toLowerCase().includes(candidate))) ?? ""
    );
  };
  return {
    account,
    date: pick(["date", "transaction date", "posted date"]),
    description: pick(["description", "narrative", "details", "counter party", "name", "memo"]),
    amount: pick(["amount", "amount (gbp)", "value"]),
    moneyIn: pick(["paid in", "money in", "credit"]),
    moneyOut: pick(["paid out", "money out", "debit"]),
  };
}

export function upsertMap(maps: AccountMap[], map: AccountMap): AccountMap[] {
  const needle = map.account.trim().toLowerCase();
  const rest = maps.filter((item) => item.account.trim().toLowerCase() !== needle);
  return [...rest, map];
}

export function mergeTransactions(existing: SpendTx[], fresh: SpendTx[]): SpendTx[] {
  const byId = new Map(existing.map((tx) => [tx.id, tx]));
  for (const tx of fresh) {
    const prior = byId.get(tx.id);
    if (prior?.categoryLocked) byId.set(tx.id, { ...tx, category: prior.category, categoryLocked: true });
    else byId.set(tx.id, tx);
  }
  return [...byId.values()].sort((a, b) => b.date.localeCompare(a.date) || a.description.localeCompare(b.description, "en-GB"));
}

export type CategorySpend = { category: string; pence: number; previousPence: number };

export function spendByMonth(transactions: SpendTx[], rules: CategoryRule[], month: string): CategorySpend[] {
  const previous = shiftMonth(month, -1);
  const current = new Map<string, number>();
  const prior = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.amountPence >= 0) continue;
    const category = effectiveCategory(tx, rules);
    const bucket = tx.date.startsWith(previous) ? prior : tx.date.startsWith(month) ? current : null;
    if (!bucket) continue;
    bucket.set(category, (bucket.get(category) ?? 0) + -tx.amountPence);
  }
  const names = new Set([...current.keys(), ...prior.keys()]);
  return [...names]
    .map((category) => ({
      category,
      pence: current.get(category) ?? 0,
      previousPence: prior.get(category) ?? 0,
    }))
    .sort((a, b) => b.pence - a.pence || a.category.localeCompare(b.category, "en-GB"));
}

export function formatLondonDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1, 12)));
}

export function applyRules(transactions: SpendTx[], rules: CategoryRule[]): SpendTx[] {
  return transactions.map((tx) => (tx.categoryLocked ? tx : { ...tx, category: categoryFor(tx.description, rules) }));
}

export type MonthBillPart = { bill: Bill; times: number; amountPence: number };

/** Each bill that falls in the month, with the amount counted by `billsInMonth`. */
export function billPartsInMonth(bills: Bill[], month: string): MonthBillPart[] {
  const from = `${month}-01`;
  const until = monthEnd(month);
  const parts: MonthBillPart[] = [];
  for (const bill of bills) {
    const times = occurrences(bill, from, until).length;
    if (times === 0) continue;
    parts.push({ bill, times, amountPence: times * bill.amountPence });
  }
  parts.sort((a, b) => b.amountPence - a.amountPence || a.bill.name.localeCompare(b.bill.name, "en-GB"));
  return parts;
}

/**
 * Movements that are not household spending: transfers, credit-card repayments,
 * and bounced payments. A returned-payment fee still counts.
 */
export function isNonSpend(description: string): boolean {
  const text = description.toLowerCase();
  if (/returned payment fee|unpaid fee|bounce fee/.test(text)) return false;
  if (/\b(returned payment|payment returned|unpaid item|unpaid direct debit|unpaid dd|bounced|refer to payer)\b/.test(text)) return true;
  if (/\b(transfer|trf)\b/.test(text)) return true;
  if (/\b(amex|american express|barclaycard)\b/.test(text) && /\b(payment|direct debit|dd)\b/.test(text)) return true;
  if (/\bpayment received\b/.test(text) && /\bthank/.test(text)) return true;
  return false;
}

function isLoanOrTransfer(category: string): boolean {
  return category.trim().toLowerCase() === "loans & transfers";
}

/** Insight spending. The Spend pane still lists Loans & transfers as its own category. */
export function countsAsSpend(tx: SpendTx, rules: CategoryRule[] = []): boolean {
  if (tx.amountPence >= 0 || isNonSpend(tx.description)) return false;
  if (tx.categoryLocked) return !isLoanOrTransfer(tx.category);
  if (isLoanOrTransfer(tx.category) || isLoanOrTransfer(categoryFor(tx.description, rules))) return false;
  return true;
}

/** A month is partial when the statement does not cover it, or it is still in progress. */
export function partialMonths(transactions: SpendTx[], today: string): Set<string> {
  const partial = new Set<string>();
  const current = monthOf(today);
  if (today < monthEnd(current)) partial.add(current);
  const byAccount = new Map<string, string[]>();
  for (const tx of transactions) {
    const dates = byAccount.get(tx.account) ?? [];
    dates.push(tx.date);
    byAccount.set(tx.account, dates);
  }
  for (const dates of byAccount.values()) {
    if (dates.length < 10) continue;
    dates.sort();
    const first = dates[0];
    const last = dates[dates.length - 1];
    if (first.slice(8) > "14") partial.add(monthOf(first));
    if (last < monthEnd(monthOf(last))) partial.add(monthOf(last));
  }
  return partial;
}

/** What an annual, quarterly, monthly or weekly bill costs in a typical month. */
export function monthlyBillCost(bill: Bill): number {
  if (bill.frequency === "annual") return monthlySetAside(bill) ?? 0;
  if (bill.frequency === "quarterly") return monthlySetAside(bill) ?? 0;
  if (bill.frequency === "monthly") return bill.amountPence;
  if (bill.frequency === "weekly") return Math.round((bill.amountPence * 52) / 12);
  return 0;
}

export function smoothedBills(bills: Bill[]): number {
  return bills.reduce((sum, bill) => sum + monthlyBillCost(bill), 0);
}

export function payeeName(description: string): string {
  const cut = description.split(/\breference\b|\bref\b/i)[0] ?? description;
  const stripped = cut.replace(/^(bill payment to|direct debit to|card payment to|card purchase|payment to)\s+/i, "");
  const cleaned = stripped.replace(/[^A-Za-z&'’. -]/g, " ").replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ").filter((word) => word.length > 1).slice(0, 3);
  return words.join(" ") || description.trim();
}

export type MonthRead = {
  month: string;
  partial: boolean;
  incomePence: number;
  spendPence: number;
  leftPence: number;
};

export type CategoryChange = { category: string; fromPence: number; toPence: number; changePence: number };

export type BudgetInsight = {
  months: MonthRead[];
  accrualPence: number;
  smoothedBillsPence: number;
  leftAfterBillsPence: number;
  leftAfterSetAsidePence: number;
  fromMonth: string | null;
  toMonth: string | null;
  changes: CategoryChange[];
  payees: { name: string; pence: number }[];
  notes: string[];
};

export function monthSpendPence(transactions: SpendTx[], rules: CategoryRule[], month: string): number {
  return [...spendInMonth(transactions, rules, month).values()].reduce((sum, value) => sum + value, 0);
}

export type SavingsMonth = {
  month: string;
  targetPence: number;
  actualPence: number;
  planned: boolean;
  incomePence: number;
  billsPence: number;
  accrualPence: number;
  spendPence: number;
  leftoverPence: number;
};

/**
 * For a finished month, set aside the target if income minus bills, annual-bill
 * accruals and spending covers it. Otherwise set aside whatever was left, and
 * never less than zero. The current month stays at the target, marked planned.
 */
export function holidaySavings(household: Household, today: string): SavingsMonth[] {
  const current = monthOf(today);
  const target = household.savingsTargetPence;
  const accrual = household.bills.reduce((sum, bill) => sum + (monthlySetAside(bill) ?? 0), 0);
  const income = incomeInMonth(household.income);
  const finished = [...new Set(household.transactions.map((tx) => monthOf(tx.date)))].filter((month) => month < current).sort();
  const rowFor = (month: string, planned: boolean): SavingsMonth => {
    const billsPence = billsInMonth(household.bills, month);
    const spendPence = monthSpendPence(household.transactions, household.rules, month);
    const leftoverPence = income - billsPence - accrual - spendPence;
    return {
      month,
      targetPence: target,
      actualPence: planned ? target : Math.max(0, Math.min(target, leftoverPence)),
      planned,
      incomePence: income,
      billsPence,
      accrualPence: accrual,
      spendPence,
      leftoverPence,
    };
  };
  return [...finished.map((month) => rowFor(month, false)), rowFor(current, true)].reverse();
}

function spendInMonth(transactions: SpendTx[], rules: CategoryRule[], month: string): Map<string, number> {
  const bucket = new Map<string, number>();
  for (const tx of transactions) {
    if (!countsAsSpend(tx, rules) || !tx.date.startsWith(month)) continue;
    const category = effectiveCategory(tx, rules);
    bucket.set(category, (bucket.get(category) ?? 0) + -tx.amountPence);
  }
  return bucket;
}

export function monthCategories(transactions: SpendTx[], rules: CategoryRule[], month: string): { category: string; pence: number }[] {
  return [...spendInMonth(transactions, rules, month).entries()]
    .map(([category, pence]) => ({ category, pence }))
    .sort((a, b) => b.pence - a.pence || a.category.localeCompare(b.category, "en-GB"));
}

export function spendLines(
  transactions: SpendTx[],
  rules: CategoryRule[],
  filter: { month?: string; category?: string; payee?: string } = {},
): SpendTx[] {
  return transactions
    .filter((tx) => countsAsSpend(tx, rules))
    .filter((tx) => !filter.month || monthOf(tx.date) === filter.month)
    .filter((tx) => !filter.category || effectiveCategory(tx, rules) === filter.category)
    .filter((tx) => !filter.payee || payeeName(tx.description) === filter.payee)
    .sort((a, b) => b.date.localeCompare(a.date) || a.description.localeCompare(b.description, "en-GB"));
}

function monthsPresent(transactions: SpendTx[]): string[] {
  return [...new Set(transactions.map((tx) => monthOf(tx.date)))].sort();
}

export function budgetInsight(household: Household, today: string): BudgetInsight {
  const incomePence = incomeInMonth(household.income);
  const accrualPence = accruals(household.bills, today).reduce((sum, row) => sum + row.monthlyPence, 0);
  const smoothedBillsPence = smoothedBills(household.bills);
  const partial = partialMonths(household.transactions, today);
  const months = monthsPresent(household.transactions).map((month) => {
    const spendPence = monthSpendPence(household.transactions, household.rules, month);
    return {
      month,
      partial: partial.has(month),
      incomePence,
      spendPence,
      leftPence: incomePence - spendPence,
    };
  });
  const full = months.filter((month) => !month.partial);
  const to = full.length > 0 ? full[full.length - 1] : null;
  const from = full.length > 1 ? full[full.length - 2] : null;
  const changes: CategoryChange[] = [];
  if (from && to) {
    const earlier = spendInMonth(household.transactions, household.rules, from.month);
    const later = spendInMonth(household.transactions, household.rules, to.month);
    for (const category of new Set([...earlier.keys(), ...later.keys()])) {
      const fromPence = earlier.get(category) ?? 0;
      const toPence = later.get(category) ?? 0;
      changes.push({ category, fromPence, toPence, changePence: toPence - fromPence });
    }
    changes.sort((a, b) => Math.abs(b.changePence) - Math.abs(a.changePence) || a.category.localeCompare(b.category, "en-GB"));
  }
  const payeeTotals = new Map<string, number>();
  for (const tx of household.transactions) {
    if (!countsAsSpend(tx, household.rules)) continue;
    const name = payeeName(tx.description);
    payeeTotals.set(name, (payeeTotals.get(name) ?? 0) + -tx.amountPence);
  }
  const payees = [...payeeTotals.entries()]
    .map(([name, pence]) => ({ name, pence }))
    .sort((a, b) => b.pence - a.pence || a.name.localeCompare(b.name, "en-GB"))
    .slice(0, 6);

  const notes: string[] = [];
  if (incomePence > 0) {
    const afterSavings = incomePence - smoothedBillsPence - household.savingsTargetPence;
    notes.push(
      `Bills come to ${formatGbp(smoothedBillsPence)} a month, including ${formatGbp(accrualPence)} set aside for annual and quarterly bills, plus ${formatGbp(household.savingsTargetPence)} for holidays and savings. That is ${Math.round(((smoothedBillsPence + household.savingsTargetPence) / incomePence) * 100)}% of income, leaving ${formatGbp(afterSavings)}.`,
    );
  }
  if (from && to) {
    const rise = changes.find((change) => change.changePence > 0);
    const fall = changes.find((change) => change.changePence < 0);
    if (rise) notes.push(`${rise.category} rose by ${formatGbp(rise.changePence)} from ${monthLabel(from.month)} to ${monthLabel(to.month)}.`);
    if (fall) notes.push(`${fall.category} fell by ${formatGbp(-fall.changePence)} from ${monthLabel(from.month)} to ${monthLabel(to.month)}.`);
    if (to.leftPence < 0) notes.push(`${monthLabel(to.month)} spending was ${formatGbp(-to.leftPence)} more than income.`);
    else notes.push(`${monthLabel(to.month)} left ${formatGbp(to.leftPence)} after spending.`);
  }
  const incomplete = months.filter((month) => month.partial).map((month) => monthLabel(month.month));
  if (incomplete.length > 0) {
    const list = incomplete.length === 1 ? incomplete[0] : `${incomplete.slice(0, -1).join(", ")} and ${incomplete[incomplete.length - 1]}`;
    notes.push(`${list} ${incomplete.length === 1 ? "is" : "are"} incomplete, so ${incomplete.length === 1 ? "it is" : "they are"} left out of the comparison.`);
  }

  return {
    months: [...months].reverse(),
    accrualPence,
    smoothedBillsPence,
    leftAfterBillsPence: incomePence - smoothedBillsPence,
    leftAfterSetAsidePence: incomePence - smoothedBillsPence - household.savingsTargetPence,
    fromMonth: from?.month ?? null,
    toMonth: to?.month ?? null,
    changes: changes.slice(0, 6),
    payees,
    notes,
  };
}
