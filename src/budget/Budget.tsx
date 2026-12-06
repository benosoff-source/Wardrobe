import { useState } from "react";
import { useLife } from "../life/Life";
import { londonToday } from "../life/london";
import { newId } from "../life/types";
import {
  accruals,
  applyRules,
  billsInMonth,
  findMap,
  formatGbp,
  formatLondonDate,
  guessMap,
  headersOf,
  incomeInMonth,
  leftAfterIncome,
  mapFits,
  mergeTransactions,
  monthLabel,
  monthOf,
  parseCsv,
  penceToPounds,
  poundsToPence,
  rowsToTransactions,
  shiftMonth,
  spendByMonth,
  upcomingBills,
  upsertMap,
  type AccountMap,
  type Bill,
  type BillFrequency,
  type Household,
  type Income,
  type MoneyOwner,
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

type Pane = "upcoming" | "bills" | "income" | "aside" | "spend";

const PANES: Array<[Pane, string]> = [
  ["upcoming", "Upcoming"],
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
  const spend = spendByMonth(household.transactions, household.rules, monthView);

  return (
    <section className="budget">
      <p className="eyebrow">{pane === "upcoming" || pane === "spend" ? monthLabel(pane === "spend" ? monthView : month) : "Household"}</p>
      <h2 className="step-title">{PANES.find(([id]) => id === pane)?.[1]}</h2>
      <nav className="recipe-nav budget-nav" aria-label="Budget">
        {PANES.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={pane === id} onClick={() => setPane(id)}>
            {label}
          </button>
        ))}
      </nav>

      {pane === "upcoming" ? (
        <>
          <dl className="budget-figures">
            <div>
              <dt>Income</dt>
              <dd>{formatGbp(incomeInMonth(household.income))}</dd>
            </div>
            <div>
              <dt>Bills</dt>
              <dd>{formatGbp(billsInMonth(household.bills, month))}</dd>
            </div>
            <div>
              <dt>Left</dt>
              <dd>{formatGbp(leftAfterIncome(household.income, household.bills, month))}</dd>
            </div>
          </dl>
          <ul className="budget-list">
            {lines.map((line) => (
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
            ))}
          </ul>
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
                <input value={billDraft.category} onChange={(event) => setBillDraft({ ...billDraft, category: event.target.value })} />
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
          <ul className="budget-list">
            {household.bills
              .slice()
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
          <dl className="budget-figures">
            <div>
              <dt>Each month</dt>
              <dd>{formatGbp(asideTotal)}</dd>
            </div>
          </dl>
          <ul className="budget-list">
            {aside.map((row) => (
              <li key={row.bill.id}>
                <div>
                  <p>{row.bill.name}</p>
                  <p className="budget-meta">
                    {frequencyLabel(row.bill.frequency)} · {formatLondonDate(row.nextDate)}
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
          <ul className="budget-list">
            {spend.map((row) => (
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
              <input value={ruleCategory} onChange={(event) => setRuleCategory(event.target.value)} />
            </label>
            <div className="budget-actions span-2">
              <button type="submit" className="btn btn-primary">
                Add
              </button>
            </div>
          </form>
          <ul className="budget-list">
            {household.rules.map((rule) => (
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
