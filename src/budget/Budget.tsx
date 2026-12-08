import { useEffect, useState } from "react";
import { useLife } from "../life/Life";
import { londonToday } from "../life/london";
import { newId } from "../life/types";
import {
  accruals,
  applyRules,
  billPartsInMonth,
  billsInMonth,
  budgetInsight,
  categoryGroups,
  countsAsSpend,
  effectiveCategory,
  findMap,
  formatGbp,
  formatLondonDate,
  guessMap,
  headersOf,
  holidaySavings,
  incomeInMonth,
  leftAfterIncome,
  mapFits,
  mergeTransactions,
  monthCategories,
  monthLabel,
  monthOf,
  parseCsv,
  payeeName,
  penceToPounds,
  poundsToPence,
  rowsToTransactions,
  shiftMonth,
  spendByMonth,
  spendLines,
  upcomingBills,
  upsertMap,
  type AccountMap,
  type Bill,
  type BillFrequency,
  type CategoryRule,
  type Household,
  type Income,
  type MoneyOwner,
  type SpendTx,
} from "./money";

const OWNERS: Array<[MoneyOwner, string]> = [
  ["ben", "Ben"],
  ["grace", "Grace"],
  ["joint", "Joint"],
];

const FREQUENCIES: Array<[BillFrequency, string]> = [
  ["weekly", "Weekly"],
  ["monthly", "Monthly"],
  ["quarterly", "Quarterly"],
  ["annual", "Annual"],
  ["one-off", "One-off"],
];

type Pane = "upcoming" | "insight" | "bills" | "income" | "aside" | "spend";
type InsightDrill =
  | null
  | { kind: "month"; month: string }
  | { kind: "category"; category: string }
  | { kind: "payee"; name: string }
  | { kind: "monthCategory"; month: string; category: string }
  | { kind: "savings"; month: string };
type TotalFocus = "income" | "bills" | "aside";

const PANES: Array<[Pane, string]> = [
  ["upcoming", "Upcoming"],
  ["insight", "Insight"],
  ["bills", "Bills"],
  ["income", "Income"],
  ["aside", "Set aside"],
  ["spend", "Spend"],
];

function ownerLabel(owner: MoneyOwner): string {
  return OWNERS.find(([id]) => id === owner)?.[1] ?? owner;
}

function frequencyLabel(frequency: BillFrequency): string {
  return FREQUENCIES.find(([id]) => id === frequency)?.[1] ?? frequency;
}

function categoryName(category: string): string {
  return category.trim() || "Uncategorised";
}

function CategoryOptions({ extras }: { extras: string[] }) {
  return (
    <>
      {categoryGroups(extras).map((group) => (
        <optgroup key={group.label} label={group.label}>
          {group.categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}

function TapRow({
  title,
  meta,
  amount,
  amountMeta,
  onClick,
}: {
  title: string;
  meta?: string;
  amount: string;
  amountMeta?: string;
  onClick: () => void;
}) {
  return (
    <li>
      <button type="button" className="budget-row" onClick={onClick}>
        <span>
          <p>{title}</p>
          {meta ? <p className="budget-meta">{meta}</p> : null}
        </span>
        <span className="budget-amount">
          <p>{amount}</p>
          {amountMeta ? <p className="budget-meta">{amountMeta}</p> : null}
        </span>
        <span className="budget-chevron" aria-hidden="true">
          ›
        </span>
      </button>
    </li>
  );
}

function PaymentMonths({
  transactions,
  rules,
  months,
  category,
  payee,
}: {
  transactions: SpendTx[];
  rules: CategoryRule[];
  months: string[];
  category?: string;
  payee?: string;
}) {
  return (
    <>
      {months.map((month) => {
        const lines = spendLines(transactions, rules, { month, category, payee });
        const total = lines.reduce((sum, tx) => sum + -tx.amountPence, 0);
        return (
          <div key={month}>
            <h3 className="subhead">
              {monthLabel(month)} · {formatGbp(total)}
            </h3>
            <ul className="budget-list">
              {lines.map((tx) => (
                <li key={tx.id}>
                  <div>
                    <p>{tx.description}</p>
                    <p className="budget-meta">
                      {formatLondonDate(tx.date)}
                      {tx.account ? ` · ${tx.account}` : ""} · {effectiveCategory(tx, rules)}
                    </p>
                  </div>
                  <div className="budget-amount">
                    <p>{formatGbp(-tx.amountPence)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}

function CategoryFilter({ value, extras, onChange }: { value: string; extras: string[]; onChange: (next: string) => void }) {
  return (
    <label className="field budget-filter">
      <span>Category</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">All</option>
        <CategoryOptions extras={extras} />
      </select>
    </label>
  );
}

type BillDraft = {
  id: string | null;
  name: string;
  amount: string;
  frequency: BillFrequency;
  dueDate: string;
  account: string;
  owner: MoneyOwner;
  category: string;
};

type IncomeDraft = { id: string | null; owner: MoneyOwner; amount: string; payDay: string };

function blankBill(today: string): BillDraft {
  return { id: null, name: "", amount: "", frequency: "monthly", dueDate: today, account: "", owner: "joint", category: "" };
}

export function Budget() {
  const life = useLife();
  const today = londonToday();
  const household = life.household;
  const [pane, setPane] = useState<Pane>("upcoming");
  const [billDraft, setBillDraft] = useState<BillDraft | null>(null);
  const [incomeDraft, setIncomeDraft] = useState<IncomeDraft | null>(null);
  const [account, setAccount] = useState("");
  const [monthView, setMonthView] = useState(monthOf(today));
  const [pending, setPending] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [mapDraft, setMapDraft] = useState<AccountMap | null>(null);
  const [ruleMatch, setRuleMatch] = useState("");
  const [ruleCategory, setRuleCategory] = useState("");
  const [totalFocus, setTotalFocus] = useState<TotalFocus | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [insightDrill, setInsightDrill] = useState<InsightDrill>(null);
  const [savingsDraft, setSavingsDraft] = useState("");

  useEffect(() => {
    setSavingsDraft(penceToPounds(household.savingsTargetPence));
  }, [household.savingsTargetPence]);

  function toggleTotal(next: TotalFocus) {
    setTotalFocus((current) => (current === next ? null : next));
  }

  const categoryExtras = [
    ...household.bills.map((bill) => bill.category),
    ...household.rules.map((rule) => rule.category),
    ...household.transactions.map((tx) => effectiveCategory(tx, household.rules)),
  ];

  function inCategory(category: string): boolean {
    return categoryFilter === "" || categoryName(category) === categoryFilter;
  }

  function payeeInCategory(name: string): boolean {
    if (categoryFilter === "") return true;
    return household.transactions.some(
      (tx) => countsAsSpend(tx, household.rules) && payeeName(tx.description) === name && effectiveCategory(tx, household.rules) === categoryFilter,
    );
  }

  function saveTransactionCategory(id: string, category: string) {
    const transactions = household.transactions.map((tx) => (tx.id === id ? { ...tx, category, categoryLocked: true } : tx));
    void save({ ...household, transactions });
  }

  async function save(next: Household) {
    await life.saveHousehold({
      ...next,
      schema: 1,
      hoff: household.hoff,
      transactions: applyRules(next.transactions, next.rules),
      updatedAt: new Date().toISOString(),
    });
  }

  function saveBill() {
    if (!billDraft) return;
    const amountPence = poundsToPence(billDraft.amount);
    if (!billDraft.name.trim()) {
      life.reportError("Enter a name.");
      return;
    }
    if (amountPence == null || amountPence <= 0) {
      life.reportError("Enter an amount in pounds.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(billDraft.dueDate)) {
      life.reportError("Enter a due date.");
      return;
    }
    const bill: Bill = {
      id: billDraft.id ?? newId("bill"),
      name: billDraft.name.trim(),
      amountPence,
      frequency: billDraft.frequency,
      dueDate: billDraft.dueDate,
      account: billDraft.account.trim(),
      owner: billDraft.owner,
      category: billDraft.category.trim(),
    };
    const bills = billDraft.id
      ? household.bills.map((item) => (item.id === bill.id ? bill : item))
      : [...household.bills, bill];
    void save({ ...household, bills });
    setBillDraft(null);
  }

  function saveIncome() {
    if (!incomeDraft) return;
    const amountPence = poundsToPence(incomeDraft.amount);
    const payDay = Number(incomeDraft.payDay);
    if (amountPence == null || amountPence <= 0) {
      life.reportError("Enter an amount in pounds.");
      return;
    }
    if (!Number.isInteger(payDay) || payDay < 1 || payDay > 31) {
      life.reportError("Enter a pay day from 1 to 31.");
      return;
    }
    const entry: Income = { id: incomeDraft.id ?? newId("pay"), owner: incomeDraft.owner, amountPence, payDay };
    const income = incomeDraft.id
      ? household.income.map((item) => (item.id === entry.id ? entry : item))
      : [...household.income, entry];
    void save({ ...household, income });
    setIncomeDraft(null);
  }

  function commitImport(name: string, rows: string[][], map: AccountMap) {
    const fresh = rowsToTransactions(rows, { ...map, account: name }, name, household.rules);
    if (fresh.length === 0) {
      life.reportError("No rows matched those columns.");
      return;
    }
    void save({
      ...household,
      maps: upsertMap(household.maps, { ...map, account: name }),
      transactions: mergeTransactions(household.transactions, fresh),
    });
    setPending(null);
    setMapDraft(null);
  }

  async function onStatement(file: File) {
    const name = account.trim();
    if (!name) {
      life.reportError("Name the account first.");
      return;
    }
    let text = "";
    try {
      text = await file.text();
    } catch {
      life.reportError("That statement couldn't be read.");
      return;
    }
    const rows = parseCsv(text);
    const headers = headersOf(rows);
    if (headers.length < 2 || rows.length < 2) {
      life.reportError("That file isn't a statement.");
      return;
    }
    const saved = findMap(household.maps, name);
    if (saved && mapFits(saved, headers)) {
      commitImport(name, rows, saved);
      return;
    }
    setPending({ headers, rows });
    setMapDraft(guessMap(name, headers));
  }

  const lines = upcomingBills(household.bills, today);
  const month = monthOf(today);
  const aside = accruals(household.bills, today);
  const asideTotal = aside.reduce((sum, row) => sum + row.monthlyPence, 0);
  const savingsTarget = household.savingsTargetPence;
  const setAsideTotal = asideTotal + savingsTarget;
  const savingsMonths = holidaySavings(household, today);
  const lastSavings = savingsMonths.find((row) => !row.planned);
  const incomeTotal = incomeInMonth(household.income);
  const billsTotal = billsInMonth(household.bills, month);
  const leftTotal = leftAfterIncome(household.income, household.bills, month);
  const monthBills = billPartsInMonth(household.bills, month);
  const insight = budgetInsight(household, today);
  const spend = spendByMonth(household.transactions, household.rules, monthView);

  return (
    <section className="budget">
      <p className="eyebrow">{pane === "upcoming" || pane === "spend" ? monthLabel(pane === "spend" ? monthView : month) : "Household"}</p>
      <h2 className="step-title">{PANES.find(([id]) => id === pane)?.[1]}</h2>
      <nav className="recipe-nav budget-nav" aria-label="Budget">
        {PANES.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={pane === id}
            onClick={() => {
              setPane(id);
              setInsightDrill(null);
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {pane === "upcoming" ? (
        <>
          <div className="budget-figures">
            <button type="button" className="budget-figure" aria-pressed={totalFocus === "income"} onClick={() => toggleTotal("income")}>
              <span>Income</span>
              <strong>{formatGbp(incomeTotal)}</strong>
            </button>
            <button type="button" className="budget-figure" aria-pressed={totalFocus === "bills"} onClick={() => toggleTotal("bills")}>
              <span>Bills</span>
              <strong>{formatGbp(billsTotal)}</strong>
            </button>
            <button type="button" className="budget-figure" aria-pressed={totalFocus === "aside"} onClick={() => toggleTotal("aside")}>
              <span>Set aside</span>
              <strong>{formatGbp(setAsideTotal)}</strong>
            </button>
            <div className="budget-figure">
              <span>Left</span>
              <strong>{formatGbp(leftTotal)}</strong>
            </div>
            <div className="budget-figure">
              <span>After set aside</span>
              <strong>{formatGbp(leftTotal - setAsideTotal)}</strong>
            </div>
          </div>
          <CategoryFilter value={categoryFilter} extras={categoryExtras} onChange={setCategoryFilter} />
          <ul className="budget-list">
            {totalFocus === "income"
              ? household.income.map((entry) => (
                  <li key={entry.id}>
                    <div>
                      <p>{ownerLabel(entry.owner)}</p>
                      <p className="budget-meta">Day {entry.payDay}</p>
                    </div>
                    <div className="budget-amount">
                      <p>{formatGbp(entry.amountPence)}</p>
                    </div>
                  </li>
                ))
              : null}
            {totalFocus === "bills"
              ? monthBills.filter((part) => inCategory(part.bill.category)).map((part) => (
                  <li key={part.bill.id}>
                    <div>
                      <p>{part.bill.name}</p>
                      <p className="budget-meta">
                        {frequencyLabel(part.bill.frequency)}
                        {part.times > 1 ? ` · ${part.times} this month` : ""}
                        {part.bill.category ? ` · ${part.bill.category}` : ""}
                      </p>
                    </div>
                    <div className="budget-amount">
                      <p>{formatGbp(part.amountPence)}</p>
                    </div>
                  </li>
                ))
              : null}
            {totalFocus === "aside" ? (
              <>
                {categoryFilter === "" ? (
                  <li>
                    <div>
                      <p>Holidays and savings</p>
                      <p className="budget-meta">Each month</p>
                    </div>
                    <div className="budget-amount">
                      <p>{formatGbp(savingsTarget)}</p>
                    </div>
                  </li>
                ) : null}
                {aside.filter((row) => inCategory(row.bill.category)).map((row) => (
                  <li key={row.bill.id}>
                    <div>
                      <p>{row.bill.name}</p>
                      <p className="budget-meta">
                        {frequencyLabel(row.bill.frequency)} · {formatGbp(row.bill.amountPence)} · {formatLondonDate(row.nextDate)}
                        {row.bill.category ? ` · ${row.bill.category}` : ""}
                      </p>
                    </div>
                    <div className="budget-amount">
                      <p>{formatGbp(row.monthlyPence)}</p>
                    </div>
                  </li>
                ))}
              </>
            ) : null}
            {totalFocus === null
              ? lines.filter((line) => inCategory(line.category)).map((line) => (
                  <li key={`${line.billId}-${line.date}`}>
                    <div>
                      <p>{line.name}</p>
                      <p className="budget-meta">
                        {formatLondonDate(line.date)}
                        {line.category ? ` · ${line.category}` : ""} · {ownerLabel(line.owner)}
                      </p>
                    </div>
                    <div className="budget-amount">
                      <p>{formatGbp(line.amountPence)}</p>
                      <p className="budget-meta">{formatGbp(line.runningPence)}</p>
                    </div>
                  </li>
                ))
              : null}
          </ul>
        </>
      ) : null}

      {pane === "insight" ? (
        <>
          {insightDrill ? (
            <button
              type="button"
              className="btn btn-quiet budget-back"
              onClick={() => setInsightDrill(insightDrill.kind === "monthCategory" ? { kind: "month", month: insightDrill.month } : null)}
            >
              Back
            </button>
          ) : null}
          {insightDrill?.kind === "savings" ? (
            <>
              <h3 className="subhead">{monthLabel(insightDrill.month)}</h3>
              {savingsMonths
                .filter((row) => row.month === insightDrill.month)
                .map((row) => (
                  <ul className="budget-list" key={row.month}>
                    {(
                      [
                        ["Income", row.incomePence],
                        ["Bills", row.billsPence],
                        ["Accruals", row.accrualPence],
                        ["Spending", row.spendPence],
                        ["Left", row.leftoverPence],
                        ["Target", row.targetPence],
                        [row.planned ? "Planned" : "Set aside", row.actualPence],
                      ] as const
                    ).map(([label, pence]) => (
                      <li key={label}>
                        <p>{label}</p>
                        <div className="budget-amount">
                          <p>{formatGbp(pence)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ))}
            </>
          ) : null}
          {insightDrill?.kind === "month" ? (
            <>
              <h3 className="subhead">{monthLabel(insightDrill.month)}</h3>
              <ul className="budget-list">
                {monthCategories(household.transactions, household.rules, insightDrill.month).map((row) => (
                  <TapRow
                    key={row.category}
                    title={row.category}
                    amount={formatGbp(row.pence)}
                    onClick={() => setInsightDrill({ kind: "monthCategory", month: insightDrill.month, category: row.category })}
                  />
                ))}
              </ul>
            </>
          ) : null}
          {insightDrill?.kind === "monthCategory" ? (
            <>
              <h3 className="subhead">{insightDrill.category}</h3>
              <PaymentMonths
                transactions={household.transactions}
                rules={household.rules}
                months={[insightDrill.month]}
                category={insightDrill.category}
              />
            </>
          ) : null}
          {insightDrill?.kind === "category" ? (
            <>
              <h3 className="subhead">{insightDrill.category}</h3>
              <PaymentMonths
                transactions={household.transactions}
                rules={household.rules}
                months={[insight.toMonth, insight.fromMonth].filter((month): month is string => month != null)}
                category={insightDrill.category}
              />
            </>
          ) : null}
          {insightDrill?.kind === "payee"
            ? (() => {
                const lines = spendLines(household.transactions, household.rules, { payee: insightDrill.name });
                const months = [...new Set(lines.map((tx) => monthOf(tx.date)))].sort().reverse();
                return (
                  <>
                    <h3 className="subhead">{insightDrill.name}</h3>
                    <PaymentMonths transactions={household.transactions} rules={household.rules} months={months} payee={insightDrill.name} />
                  </>
                );
              })()
            : null}
          {insightDrill === null ? (
            <>
              <div className="budget-figures">
                <div className="budget-figure">
                  <span>Bills a month</span>
                  <strong>{formatGbp(insight.smoothedBillsPence)}</strong>
                </div>
                <div className="budget-figure">
                  <span>Set aside</span>
                  <strong>{formatGbp(insight.accrualPence + savingsTarget)}</strong>
                </div>
                <button
                  type="button"
                  className="budget-figure"
                  onClick={() => setInsightDrill({ kind: "savings", month: (lastSavings ?? savingsMonths[0]).month })}
                >
                  <span>Holidays and savings</span>
                  <strong>{formatGbp((lastSavings ?? savingsMonths[0]).actualPence)}</strong>
                </button>
                <div className="budget-figure">
                  <span>Left after set aside</span>
                  <strong>{formatGbp(insight.leftAfterSetAsidePence)}</strong>
                </div>
              </div>
              <h3 className="subhead">Holidays and savings</h3>
              <ul className="budget-list">
                {savingsMonths.map((row) => (
                  <TapRow
                    key={row.month}
                    title={monthLabel(row.month)}
                    meta={row.planned ? "Planned" : `Target ${formatGbp(row.targetPence)}`}
                    amount={formatGbp(row.actualPence)}
                    onClick={() => setInsightDrill({ kind: "savings", month: row.month })}
                  />
                ))}
              </ul>
              <ul className="budget-list">
                {insight.notes.map((note) => (
                  <li key={note}>
                    <p>{note}</p>
                  </li>
                ))}
              </ul>
              <h3 className="subhead">Months</h3>
              <ul className="budget-list">
                {insight.months.map((row) => (
                  <TapRow
                    key={row.month}
                    title={monthLabel(row.month)}
                    meta={`${row.partial ? "Partial · " : ""}Income ${formatGbp(row.incomePence)} · ${row.leftPence < 0 ? "Short" : "Left"} ${formatGbp(Math.abs(row.leftPence))}`}
                    amount={formatGbp(row.spendPence)}
                    amountMeta="Spent"
                    onClick={() => setInsightDrill({ kind: "month", month: row.month })}
                  />
                ))}
              </ul>
              <CategoryFilter value={categoryFilter} extras={categoryExtras} onChange={setCategoryFilter} />
              {insight.changes.filter((change) => inCategory(change.category)).length > 0 ? (
                <>
                  <h3 className="subhead">
                    {insight.fromMonth && insight.toMonth ? `${monthLabel(insight.fromMonth)} to ${monthLabel(insight.toMonth)}` : "Changes"}
                  </h3>
                  <ul className="budget-list">
                    {insight.changes.filter((change) => inCategory(change.category)).map((change) => (
                      <TapRow
                        key={change.category}
                        title={change.category}
                        meta={formatGbp(change.fromPence)}
                        amount={formatGbp(change.toPence)}
                        amountMeta={`${change.changePence > 0 ? "Up " : change.changePence < 0 ? "Down " : ""}${formatGbp(Math.abs(change.changePence))}`}
                        onClick={() => setInsightDrill({ kind: "category", category: change.category })}
                      />
                    ))}
                  </ul>
                </>
              ) : null}
              {insight.payees.filter((payee) => payeeInCategory(payee.name)).length > 0 ? (
                <>
                  <h3 className="subhead">Payees</h3>
                  <ul className="budget-list">
                    {insight.payees.filter((payee) => payeeInCategory(payee.name)).map((payee) => (
                      <TapRow
                        key={payee.name}
                        title={payee.name}
                        amount={formatGbp(payee.pence)}
                        onClick={() => setInsightDrill({ kind: "payee", name: payee.name })}
                      />
                    ))}
                  </ul>
                </>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      {pane === "bills" ? (
        <>
          <div className="budget-actions">
            <button type="button" className="btn btn-primary" onClick={() => setBillDraft(blankBill(today))}>
              Add
            </button>
          </div>
          {billDraft ? (
            <form
              className="budget-form"
              onSubmit={(event) => {
                event.preventDefault();
                saveBill();
              }}
            >
              <label className="field span-2">
                <span>Name</span>
                <input value={billDraft.name} onChange={(event) => setBillDraft({ ...billDraft, name: event.target.value })} />
              </label>
              <label className="field">
                <span>Amount</span>
                <input inputMode="decimal" value={billDraft.amount} onChange={(event) => setBillDraft({ ...billDraft, amount: event.target.value })} />
              </label>
              <label className="field">
                <span>Frequency</span>
                <select value={billDraft.frequency} onChange={(event) => setBillDraft({ ...billDraft, frequency: event.target.value as BillFrequency })}>
                  {FREQUENCIES.map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Due date</span>
                <input type="date" value={billDraft.dueDate} onChange={(event) => setBillDraft({ ...billDraft, dueDate: event.target.value })} />
              </label>
              <label className="field">
                <span>Account</span>
                <input value={billDraft.account} onChange={(event) => setBillDraft({ ...billDraft, account: event.target.value })} />
              </label>
              <label className="field">
                <span>Owner</span>
                <select value={billDraft.owner} onChange={(event) => setBillDraft({ ...billDraft, owner: event.target.value as MoneyOwner })}>
                  {OWNERS.map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Category</span>
                <select
                  value={categoryName(billDraft.category)}
                  onChange={(event) => setBillDraft({ ...billDraft, category: event.target.value === "Uncategorised" ? "" : event.target.value })}
                >
                  <CategoryOptions extras={categoryExtras} />
                </select>
              </label>
              <div className="budget-actions span-2">
                <button type="submit" className="btn btn-primary">
                  Save
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setBillDraft(null)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : null}
          <CategoryFilter value={categoryFilter} extras={categoryExtras} onChange={setCategoryFilter} />
          <ul className="budget-list">
            {household.bills
              .slice()
              .filter((bill) => inCategory(bill.category))
              .sort((a, b) => a.name.localeCompare(b.name, "en-GB"))
              .map((bill) => (
                <li key={bill.id}>
                  <button
                    type="button"
                    className="budget-open"
                    onClick={() =>
                      setBillDraft({
                        id: bill.id,
                        name: bill.name,
                        amount: penceToPounds(bill.amountPence),
                        frequency: bill.frequency,
                        dueDate: bill.dueDate,
                        account: bill.account,
                        owner: bill.owner,
                        category: bill.category,
                      })
                    }
                  >
                    <p>{bill.name}</p>
                    <p className="budget-meta">
                      {frequencyLabel(bill.frequency)} · {formatLondonDate(bill.dueDate)} · {ownerLabel(bill.owner)}
                      {bill.account ? ` · ${bill.account}` : ""}
                      {bill.category ? ` · ${bill.category}` : ""}
                    </p>
                  </button>
                  <div className="budget-amount">
                    <p>{formatGbp(bill.amountPence)}</p>
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={() => void save({ ...household, bills: household.bills.filter((item) => item.id !== bill.id) })}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
          </ul>
        </>
      ) : null}

      {pane === "income" ? (
        <>
          <div className="budget-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIncomeDraft({ id: null, owner: "ben", amount: "", payDay: "" })}
            >
              Add
            </button>
          </div>
          {incomeDraft ? (
            <form
              className="budget-form"
              onSubmit={(event) => {
                event.preventDefault();
                saveIncome();
              }}
            >
              <label className="field">
                <span>Owner</span>
                <select value={incomeDraft.owner} onChange={(event) => setIncomeDraft({ ...incomeDraft, owner: event.target.value as MoneyOwner })}>
                  {OWNERS.map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Amount</span>
                <input inputMode="decimal" value={incomeDraft.amount} onChange={(event) => setIncomeDraft({ ...incomeDraft, amount: event.target.value })} />
              </label>
              <label className="field">
                <span>Pay day</span>
                <input inputMode="numeric" value={incomeDraft.payDay} onChange={(event) => setIncomeDraft({ ...incomeDraft, payDay: event.target.value })} />
              </label>
              <div className="budget-actions span-2">
                <button type="submit" className="btn btn-primary">
                  Save
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setIncomeDraft(null)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : null}
          <ul className="budget-list">
            {household.income.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  className="budget-open"
                  onClick={() =>
                    setIncomeDraft({
                      id: entry.id,
                      owner: entry.owner,
                      amount: penceToPounds(entry.amountPence),
                      payDay: String(entry.payDay),
                    })
                  }
                >
                  <p>{ownerLabel(entry.owner)}</p>
                  <p className="budget-meta">Day {entry.payDay}</p>
                </button>
                <div className="budget-amount">
                  <p>{formatGbp(entry.amountPence)}</p>
                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={() => void save({ ...household, income: household.income.filter((item) => item.id !== entry.id) })}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {pane === "aside" ? (
        <>
          {lastSavings ? (
            <p className="budget-result">
              {monthLabel(lastSavings.month)}: {formatGbp(lastSavings.actualPence)} set aside for holidays and savings
            </p>
          ) : null}
          <form
            className="budget-form"
            onSubmit={(event) => {
              event.preventDefault();
              const amountPence = poundsToPence(savingsDraft);
              if (amountPence == null) {
                life.reportError("Enter an amount in pounds.");
                return;
              }
              void save({ ...household, savingsTargetPence: amountPence });
            }}
          >
            <label className="field">
              <span>Holidays and savings</span>
              <input inputMode="decimal" value={savingsDraft} onChange={(event) => setSavingsDraft(event.target.value)} />
            </label>
            <div className="budget-actions">
              <button type="submit" className="btn btn-primary">
                Save
              </button>
            </div>
          </form>
          <div className="budget-figures">
            <div className="budget-figure">
              <span>Each month</span>
              <strong>{formatGbp(setAsideTotal)}</strong>
            </div>
          </div>
          <ul className="budget-list">
            {savingsMonths.map((row) => (
              <li key={row.month}>
                <div>
                  <p>{monthLabel(row.month)}</p>
                  <p className="budget-meta">{row.planned ? "Planned" : `Target ${formatGbp(row.targetPence)}`}</p>
                </div>
                <div className="budget-amount">
                  <p>{formatGbp(row.actualPence)}</p>
                </div>
              </li>
            ))}
          </ul>
          <CategoryFilter value={categoryFilter} extras={categoryExtras} onChange={setCategoryFilter} />
          <ul className="budget-list">
            {aside.filter((row) => inCategory(row.bill.category)).map((row) => (
              <li key={row.bill.id}>
                <div>
                  <p>{row.bill.name}</p>
                  <p className="budget-meta">
                    {frequencyLabel(row.bill.frequency)} · {formatLondonDate(row.nextDate)}
                    {row.bill.category ? ` · ${row.bill.category}` : ""}
                  </p>
                </div>
                <div className="budget-amount">
                  <p>{formatGbp(row.monthlyPence)}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {pane === "spend" ? (
        <>
          <div className="budget-form">
            <label className="field">
              <span>Account</span>
              <input value={account} onChange={(event) => setAccount(event.target.value)} />
            </label>
            <label className="field">
              <span>Month</span>
              <input type="month" value={monthView} onChange={(event) => {
                if (/^\d{4}-\d{2}$/.test(event.target.value)) setMonthView(event.target.value);
              }} />
            </label>
            <label className="btn btn-primary budget-file">
              Statement
              <input
                className="sr"
                type="file"
                accept=".csv,text/csv,text/plain"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void onStatement(file);
                }}
              />
            </label>
          </div>
          {pending && mapDraft ? (
            <form
              className="budget-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!mapDraft.date || !mapDraft.description || (!mapDraft.amount && !mapDraft.moneyIn && !mapDraft.moneyOut)) {
                  life.reportError("Choose the date, description, and an amount column.");
                  return;
                }
                commitImport(account.trim(), pending.rows, mapDraft);
              }}
            >
              {(["date", "description", "amount", "moneyIn", "moneyOut"] as const).map((key) => (
                <label className="field" key={key}>
                  <span>{key === "moneyIn" ? "Money in" : key === "moneyOut" ? "Money out" : key === "date" ? "Date" : key === "description" ? "Description" : "Amount"}</span>
                  <select value={mapDraft[key]} onChange={(event) => setMapDraft({ ...mapDraft, [key]: event.target.value })}>
                    <option value=""></option>
                    {pending.headers.map((header, index) => (
                      <option key={`${header}-${index}`} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <div className="budget-actions span-2">
                <button type="submit" className="btn btn-primary">
                  Import
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => {
                    setPending(null);
                    setMapDraft(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}
          <CategoryFilter value={categoryFilter} extras={categoryExtras} onChange={setCategoryFilter} />
          <ul className="budget-list">
            {spend.filter((row) => inCategory(row.category)).map((row) => (
              <li key={row.category}>
                <div>
                  <p>{row.category}</p>
                  <p className="budget-meta">{monthLabel(shiftMonth(monthView, -1))}</p>
                </div>
                <div className="budget-amount">
                  <p>{formatGbp(row.pence)}</p>
                  <p className="budget-meta">{formatGbp(row.previousPence)}</p>
                </div>
              </li>
            ))}
          </ul>
          <h3 className="subhead">Transactions</h3>
          <ul className="budget-list">
            {household.transactions
              .filter((tx) => tx.date.startsWith(monthView) && inCategory(effectiveCategory(tx, household.rules)))
              .sort((a, b) => b.date.localeCompare(a.date) || a.description.localeCompare(b.description, "en-GB"))
              .map((tx) => (
                <li key={tx.id}>
                  <div>
                    <p>{tx.description}</p>
                    <p className="budget-meta">
                      {formatLondonDate(tx.date)}
                      {tx.account ? ` · ${tx.account}` : ""}
                    </p>
                    <select
                      className="budget-cat"
                      aria-label={`Category for ${tx.description}`}
                      value={effectiveCategory(tx, household.rules)}
                      onChange={(event) => saveTransactionCategory(tx.id, event.target.value)}
                    >
                      <CategoryOptions extras={categoryExtras} />
                    </select>
                  </div>
                  <div className="budget-amount">
                    <p>{formatGbp(tx.amountPence)}</p>
                  </div>
                </li>
              ))}
          </ul>
          <h3 className="subhead">Rules</h3>
          <form
            className="budget-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (!ruleMatch.trim() || !ruleCategory.trim()) {
                life.reportError("Enter a description and a category.");
                return;
              }
              const rules = [...household.rules, { id: newId("rule"), match: ruleMatch.trim(), category: ruleCategory.trim() }];
              void save({ ...household, rules });
              setRuleMatch("");
              setRuleCategory("");
            }}
          >
            <label className="field">
              <span>Description</span>
              <input value={ruleMatch} onChange={(event) => setRuleMatch(event.target.value)} />
            </label>
            <label className="field">
              <span>Category</span>
              <select value={ruleCategory} onChange={(event) => setRuleCategory(event.target.value)}>
                <option value=""></option>
                <CategoryOptions extras={categoryExtras} />
              </select>
            </label>
            <div className="budget-actions span-2">
              <button type="submit" className="btn btn-primary">
                Add
              </button>
            </div>
          </form>
          <ul className="budget-list">
            {household.rules.filter((rule) => inCategory(rule.category)).map((rule) => (
              <li key={rule.id}>
                <div>
                  <p>{rule.match}</p>
                  <p className="budget-meta">{rule.category}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => void save({ ...household, rules: household.rules.filter((item) => item.id !== rule.id) })}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
