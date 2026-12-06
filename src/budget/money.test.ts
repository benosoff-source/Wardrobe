import { describe, expect, it } from "vitest";
import {
  accruals,
  billsInMonth,
  categoryFor,
  findMap,
  guessMap,
  leftAfterIncome,
  mapFits,
  monthlySetAside,
  nextDue,
  occurrences,
  parseCsv,
  parseHousehold,
  parseMoney,
  parseUkDate,
  rowsToTransactions,
  spendByMonth,
  upcomingBills,
  type Bill,
  type CategoryRule,
  type Income,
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
