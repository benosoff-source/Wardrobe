import { describe, expect, it } from "vitest";
import {
  accruals,
  billPartsInMonth,
  billsInMonth,
  budgetInsight,
  applyRules,
  CATEGORIES,
  categoryFor,
  categoryGroups,
  countsAsSpend,
  effectiveCategory,
  FALLBACK_CATEGORIES,
  findMap,
  guessMap,
  DEFAULT_SAVINGS_PENCE,
  holidaySavings,
  isNonSpend,
  mergeTransactions,
  monthCategories,
  spendLines,
  leftAfterIncome,
  mapFits,
  monthlySetAside,
  nextDue,
  occurrences,
  parseCsv,
  parseHousehold,
  parseMoney,
  parseUkDate,
  partialMonths,
  payeeName,
  rowsToTransactions,
  smoothedBills,
  spendByMonth,
  upcomingBills,
  type Bill,
  type CategoryRule,
  type Household,
  type Income,
  type SpendTx,
} from "./money";

function bill(partial: Partial<Bill> & Pick<Bill, "id" | "frequency" | "dueDate" | "amountPence">): Bill {
  return {
    name: partial.id,
    account: "",
    owner: "joint",
    category: "",
    ...partial,
  };
}

const rules: CategoryRule[] = [
  { id: "groceries", match: "tesco", category: "Groceries" },
  { id: "fuel", match: "petrol", category: "Fuel" },
];

describe("accruals", () => {
  const today = "2026-12-06";

  it("sets aside a twelfth of an annual cost and a third of a quarterly one", () => {
    const annual = bill({ id: "insurance", frequency: "annual", dueDate: "2026-06-01", amountPence: 12000 });
    const quarterly = bill({ id: "service", frequency: "quarterly", dueDate: "2026-01-15", amountPence: 9000 });
    const monthly = bill({ id: "rent", frequency: "monthly", dueDate: "2026-12-01", amountPence: 100000 });
    expect(monthlySetAside(annual)).toBe(1000);
    expect(monthlySetAside(quarterly)).toBe(3000);
    expect(monthlySetAside(monthly)).toBeNull();
    expect(Math.round(1000 / 12)).toBe(monthlySetAside({ ...annual, amountPence: 1000 }));
    expect(nextDue(annual, today)).toBe("2027-06-01");
    expect(nextDue(quarterly, today)).toBe("2027-01-15");
    const rows = accruals([quarterly, annual, monthly], today);
    expect(rows.map((row) => row.bill.id)).toEqual(["service", "insurance"]);
    expect(rows[0]?.nextDate).toBe("2027-01-15");
  });

  it("keeps the Hoff list when the rest of the file is read", () => {
    const parsed = parseHousehold({
      bills: [],
      hoff: [{ id: "h1", person: "friend", amountPence: 500, direction: "ben-owes", date: "2026-01-01", note: "", settled: false }],
    });
    expect(parsed.hoff).toHaveLength(1);
    expect(parsed.hoff[0]?.person).toBe("friend");
    expect(parsed.bills).toEqual([]);
  });
});

describe("upcoming bills", () => {
  const today = "2026-12-06";

  it("orders the next 30 days and keeps a running total", () => {
    const bills = [
      bill({ id: "rent", name: "Rent", frequency: "monthly", dueDate: "2026-12-20", amountPence: 100000 }),
      bill({ id: "power", name: "Electric", frequency: "monthly", dueDate: "2026-12-08", amountPence: 4000 }),
      bill({ id: "old", name: "Old", frequency: "one-off", dueDate: "2026-11-01", amountPence: 100 }),
      bill({ id: "far", name: "Far", frequency: "one-off", dueDate: "2027-02-01", amountPence: 100 }),
      bill({ id: "bin", name: "Bins", frequency: "weekly", dueDate: "2026-12-01", amountPence: 200 }),
    ];
    const upcoming = upcomingBills(bills, today);
    expect(upcoming.map((line) => `${line.date} ${line.name}`)).toEqual([
      "2026-12-08 Bins",
      "2026-12-08 Electric",
      "2026-12-15 Bins",
      "2026-12-20 Rent",
      "2026-12-22 Bins",
      "2026-12-29 Bins",
    ]);
    expect(upcoming.map((line) => line.runningPence)).toEqual([200, 4200, 4400, 104400, 104600, 104800]);
    expect(occurrences(bill({ id: "leap", frequency: "monthly", dueDate: "2026-01-31", amountPence: 1 }), "2026-02-01", "2026-03-31")).toEqual([
      "2026-02-28",
      "2026-03-31",
    ]);
  });

  it("subtracts this month's bills from this month's income", () => {
    const income: Income[] = [
      { id: "ben", owner: "ben", amountPence: 200000, payDay: 25 },
      { id: "grace", owner: "grace", amountPence: 150000, payDay: 31 },
    ];
    const bills = [
      bill({ id: "rent", frequency: "monthly", dueDate: "2026-12-20", amountPence: 100000 }),
      bill({ id: "power", frequency: "weekly", dueDate: "2026-12-01", amountPence: 1000 }),
    ];
    expect(billsInMonth(bills, "2026-12")).toBe(100000 + 5000);
    expect(leftAfterIncome(income, bills, "2026-12")).toBe(350000 - 105000);
  });
});

describe("statement CSV", () => {
  it("parses quoted columns, British dates, and either a signed amount or money in and out", () => {
    const csv = `Date,Description,Paid out,Paid in\n06/12/2026,"TESCO STORES, LONDON",42.50,\n01/12/2026,SALARY,,2500.00\n`;
    const rows = parseCsv(csv);
    expect(rows[1]?.[1]).toBe("TESCO STORES, LONDON");
    const map = { account: "Current", date: "Date", description: "Description", amount: "", moneyIn: "Paid in", moneyOut: "Paid out" };
    const txs = rowsToTransactions(rows, map, "Current", rules);
    expect(txs.map((tx) => [tx.date, tx.amountPence, tx.category])).toEqual([
      ["2026-12-06", -4250, "Groceries"],
      ["2026-12-01", 250000, "Uncategorised"],
    ]);

    const swapped = parseCsv(`Details,Value,When\n"COFFEE, HIGH ST",-3.40,15/01/2026\n`);
    const signed = { account: "Current", date: "When", description: "Details", amount: "Value", moneyIn: "", moneyOut: "" };
    expect(mapFits(signed, ["Details", "Value", "When"])).toBe(true);
    const coffee = rowsToTransactions(swapped, signed, "Current", rules);
    expect(coffee[0]?.date).toBe("2026-01-15");
    expect(coffee[0]?.amountPence).toBe(-340);
    expect(coffee[0]?.description).toBe("COFFEE, HIGH ST");

    expect(parseUkDate("6 Jan 2026")).toBe("2026-01-06");
    expect(parseMoney("(12.00)")).toBe(-1200);
    expect(parseMoney("4.50 DR")).toBe(-450);
    expect(categoryFor("Tesco Petrol", rules)).toBe("Groceries");
    expect(categoryFor("Shell petrol", rules)).toBe("Fuel");
    expect(categoryFor("AMZN Mktp UK", [])).toBe("Amazon");
    expect(categoryFor("Corner shop", [])).toBe("Uncategorised");

    const saved = findMap([signed], "current");
    expect(saved?.date).toBe("When");
    expect(guessMap("Current", ["Transaction Date", "Narrative", "Amount (GBP)"]).date).toBe("Transaction Date");
    const month = spendByMonth(
      [
        { id: "a", account: "Current", date: "2026-12-06", description: "TESCO", amountPence: -4250, category: "Groceries" },
        { id: "b", account: "Current", date: "2026-11-02", description: "TESCO", amountPence: -2000, category: "Groceries" },
      ],
      rules,
      "2026-12",
    );
    expect(month).toEqual([{ category: "Groceries", pence: 4250, previousPence: 2000 }]);
  });
});

describe("budget insight", () => {
  const today = "2026-12-08";
  const income: Income[] = [
    { id: "alex", owner: "ben", amountPence: 200000, payDay: 1 },
    { id: "sam", owner: "grace", amountPence: 300000, payDay: 15 },
  ];
  const bills = [
    bill({ id: "rent", name: "Rent", frequency: "monthly", dueDate: "2026-12-01", amountPence: 100000, category: "Home" }),
    bill({ id: "bins", name: "Bins", frequency: "weekly", dueDate: "2026-12-01", amountPence: 1000, category: "Home" }),
    bill({ id: "cover", name: "Cover", frequency: "annual", dueDate: "2026-06-01", amountPence: 120000, category: "Insurance" }),
    bill({ id: "tv", name: "Television", frequency: "quarterly", dueDate: "2026-12-20", amountPence: 9000, category: "Subscriptions" }),
  ];

  function tx(partial: Partial<SpendTx> & Pick<SpendTx, "id" | "date" | "description" | "amountPence">): SpendTx {
    return { account: "Current", category: "", ...partial };
  }

  const transactions: SpendTx[] = [
    tx({ id: "s1", date: "2026-09-02", description: "Market greengrocer", amountPence: -4000 }),
    tx({ id: "s2", date: "2026-10-03", description: "Market greengrocer", amountPence: -9000 }),
    tx({ id: "s3", date: "2026-10-04", description: "Cafe north", amountPence: -2000 }),
    tx({ id: "s4", date: "2026-11-05", description: "Market greengrocer", amountPence: -1000 }),
    tx({ id: "move", date: "2026-10-06", description: "Transfer to Holiday pot", amountPence: -50000 }),
    tx({ id: "card", date: "2026-10-07", description: "Payment to American Express", amountPence: -80000 }),
    tx({ id: "bounce", date: "2026-10-08", description: "Returned payment Market", amountPence: -1500 }),
    tx({ id: "fee", date: "2026-10-08", description: "Returned payment fee", amountPence: -400 }),
    tx({ id: "shop", date: "2026-10-09", description: "Card Payment to Corner Shop", amountPence: -700 }),
    tx({ id: "loan", date: "2026-10-02", description: "Bill Payment to Harbour Ltd", amountPence: -100000, category: "Loans & transfers" }),
    tx({ id: "late", date: "2026-08-23", description: "Market greengrocer", amountPence: -500 }),
    tx({ id: "cut", date: "2026-11-24", description: "Cafe north", amountPence: -300, account: "Card" }),
    tx({ id: "now", date: "2026-12-02", description: "Cafe north", amountPence: -600 }),
  ];
  for (let day = 1; day <= 20; day += 1) {
    transactions.push(tx({ id: `fill-${day}`, date: `2026-09-${String(day).padStart(2, "0")}`, description: "Cafe north", amountPence: -10, account: "Card" }));
    transactions.push(tx({ id: `fill-b-${day}`, date: `2026-10-${String(day).padStart(2, "0")}`, description: "Cafe north", amountPence: -10, account: "Current" }));
  }

  const rules: CategoryRule[] = [
    { id: "groc", match: "greengrocer", category: "Groceries" },
    { id: "eat", match: "cafe", category: "Eating out" },
    { id: "fee", match: "fee", category: "Bank fees" },
    { id: "loan", match: "harbour", category: "Loans & transfers" },
  ];

  it("keeps transfers, card repayments and bounced payments out of spending", () => {
    expect(isNonSpend("Transfer to Holiday pot")).toBe(true);
    expect(isNonSpend("Payment to American Express")).toBe(true);
    expect(isNonSpend("Returned payment Market")).toBe(true);
    expect(isNonSpend("Returned payment fee")).toBe(false);
    expect(isNonSpend("Card Payment to Corner Shop")).toBe(false);
    expect(payeeName("Bill Payment to Halifax Bank Ref: 1234")).toBe("Halifax Bank");
  });

  it("spreads annual and quarterly bills into a monthly cost and leaves Left unchanged", () => {
    expect(smoothedBills(bills)).toBe(100000 + Math.round((1000 * 52) / 12) + 10000 + 3000);
    expect(leftAfterIncome(income, bills, "2026-12")).toBe(500000 - billsInMonth(bills, "2026-12"));
    const parts = billPartsInMonth(bills, "2026-12");
    expect(parts.reduce((sum, part) => sum + part.amountPence, 0)).toBe(billsInMonth(bills, "2026-12"));
    expect(parts.find((part) => part.bill.id === "tv")?.times).toBe(1);
    expect(parts.find((part) => part.bill.id === "cover")).toBeUndefined();
    expect(accruals(bills, today).reduce((sum, row) => sum + row.monthlyPence, 0)).toBe(13000);
  });

  it("marks an unfinished month and a short statement as partial, and compares only full months", () => {
    const household: Household = {
      schema: 1,
      updatedAt: "2026-12-08T00:00:00.000Z",
      bills,
      income,
      rules,
      maps: [],
      transactions,
      hoff: [],
      savingsTargetPence: 50_000,
    };
    expect(partialMonths(transactions, today).has("2026-12")).toBe(true);
    expect(partialMonths(transactions, today).has("2026-08")).toBe(true);
    expect(partialMonths(transactions, today).has("2026-11")).toBe(true);
    expect(partialMonths(transactions, today).has("2026-10")).toBe(false);
    const insight = budgetInsight(household, today);
    expect(insight.fromMonth).toBe("2026-09");
    expect(insight.toMonth).toBe("2026-10");
    expect(insight.changes[0]?.category).toBe("Groceries");
    expect(insight.changes[0]?.changePence).toBe(5000);
    expect(insight.payees.some((payee) => payee.name.toLowerCase().includes("transfer"))).toBe(false);
    expect(insight.payees.some((payee) => payee.name.toLowerCase().includes("american express"))).toBe(false);
    expect(insight.payees.some((payee) => payee.name.toLowerCase().includes("harbour"))).toBe(false);
    expect(insight.changes.some((change) => change.category === "Loans & transfers")).toBe(false);
    expect(spendByMonth(transactions, rules, "2026-10").find((row) => row.category === "Loans & transfers")?.pence).toBe(100000);
    expect(insight.notes.some((note) => note.includes("incomplete"))).toBe(true);
    expect(insight.notes.some((note) => note.includes("Groceries"))).toBe(true);
    expect(insight.leftAfterBillsPence).toBe(500000 - smoothedBills(bills));
    expect(insight.leftAfterSetAsidePence).toBe(500000 - smoothedBills(bills) - 50_000);
    const october = insight.months.find((row) => row.month === "2026-10");
    expect(october?.partial).toBe(false);
    expect(october?.spendPence).toBe(9000 + 2000 + 400 + 700 + 20 * 10);
  });

  it("defaults a missing savings target to £500 and keeps an explicit zero", () => {
    expect(parseHousehold({ bills: [] }).savingsTargetPence).toBe(DEFAULT_SAVINGS_PENCE);
    expect(parseHousehold({ savingsTargetPence: 0 }).savingsTargetPence).toBe(0);
    expect(parseHousehold({ savingsTargetPence: 12500 }).savingsTargetPence).toBe(12500);
  });

  it("sets aside the target when the month can cover it, otherwise what was left, and never less than zero", () => {
    const base: Household = {
      schema: 1,
      updatedAt: "2026-12-08T00:00:00.000Z",
      bills: [bill({ id: "rent", name: "Rent", frequency: "monthly", dueDate: "2026-09-01", amountPence: 20000 })],
      income: [{ id: "pay", owner: "ben", amountPence: 100000, payDay: 1 }],
      rules: [{ id: "loan", match: "harbour", category: "Loans & transfers" }],
      maps: [],
      transactions: [
        { id: "food", account: "Current", date: "2026-09-04", description: "Grocer", amountPence: -30000, category: "" },
        { id: "loan", account: "Current", date: "2026-09-05", description: "Bill Payment to Harbour Ltd", amountPence: -80000, category: "Loans & transfers" },
        { id: "tight", account: "Current", date: "2026-10-04", description: "Grocer", amountPence: -70000, category: "" },
      ],
      hoff: [],
      savingsTargetPence: 40_000,
    };
    const rows = holidaySavings(base, "2026-12-08");
    expect(rows.find((row) => row.month === "2026-09")).toMatchObject({
      month: "2026-09",
      targetPence: 40_000,
      actualPence: 40_000,
      planned: false,
      incomePence: 100_000,
      billsPence: 20_000,
      spendPence: 30_000,
      leftoverPence: 50_000,
    });
    expect(rows.find((row) => row.month === "2026-10")?.actualPence).toBe(10_000);
    expect(rows.find((row) => row.month === "2026-12")).toMatchObject({ month: "2026-12", targetPence: 40_000, actualPence: 40_000, planned: true });
    const short = holidaySavings(
      {
        ...base,
        transactions: [{ id: "over", account: "Current", date: "2026-09-04", description: "Grocer", amountPence: -120000, category: "" }],
      },
      "2026-12-08",
    );
    expect(short.find((row) => row.month === "2026-09")?.actualPence).toBe(0);
  });
});

describe("categories", () => {
  it("shares one list, adds Electronics, and keeps Amazon as a fallback", () => {
    expect(CATEGORIES).toContain("Electronics");
    expect(CATEGORIES).not.toContain("Amazon");
    expect(FALLBACK_CATEGORIES).toContain("Amazon");
    const groups = categoryGroups(["Bank fees"]);
    expect(groups[0]?.categories.slice(0, 5)).toEqual(["Groceries", "Eating out", "Household & DIY", "Pets", "Electronics"]);
    expect(groups[0]?.categories).toContain("Bank fees");
    expect(groups[1]?.categories).toEqual(["Amazon", "Uncategorised"]);
  });

  it("keeps a chosen transaction category when rules would say Amazon", () => {
    const rules = [{ id: "amazon", match: "amazon", category: "Amazon" }];
    const chosen: SpendTx = {
      id: "order",
      account: "Current",
      date: "2026-11-02",
      description: "Amazon order 123",
      amountPence: -4999,
      category: "Electronics",
      categoryLocked: true,
    };
    expect(applyRules([chosen], rules)[0]).toMatchObject({ category: "Electronics", categoryLocked: true });
    expect(effectiveCategory(chosen, rules)).toBe("Electronics");
    expect(countsAsSpend(chosen, rules)).toBe(true);
    const imported = { ...chosen, category: "Amazon", categoryLocked: undefined };
    expect(mergeTransactions([chosen], [imported])[0]).toMatchObject({ category: "Electronics", categoryLocked: true });
    const file = parseHousehold({ transactions: [chosen] });
    expect(file.transactions[0]?.categoryLocked).toBe(true);
    expect(file.transactions[0]?.category).toBe("Electronics");
    expect(parseHousehold({ transactions: [{ ...chosen, categoryLocked: false }] }).transactions[0]?.categoryLocked).toBeUndefined();
  });

  it("lists the payments behind a category, a month, and a payee, and leaves loans out", () => {
    const rules = [
      { id: "shop", match: "market", category: "Groceries" },
      { id: "cafe", match: "cafe", category: "Eating out" },
      { id: "loan", match: "harbour", category: "Loans & transfers" },
    ];
    const transactions: SpendTx[] = [
      { id: "a", account: "Current", date: "2026-10-02", description: "Market", amountPence: -2500, category: "Groceries" },
      { id: "b", account: "Savings", date: "2026-09-11", description: "Market", amountPence: -1000, category: "Groceries" },
      { id: "c", account: "Current", date: "2026-10-03", description: "Bill Payment to Harbour Ltd", amountPence: -9000, category: "Loans & transfers" },
      { id: "d", account: "Current", date: "2026-10-04", description: "Cafe", amountPence: -700, category: "Eating out" },
    ];
    expect(spendLines(transactions, rules, { category: "Groceries" }).map((tx) => tx.id)).toEqual(["a", "b"]);
    expect(spendLines(transactions, rules, { month: "2026-10", payee: "Market" }).map((tx) => tx.id)).toEqual(["a"]);
    expect(monthCategories(transactions, rules, "2026-10").map((row) => row.category)).toEqual(["Groceries", "Eating out"]);
  });
});
