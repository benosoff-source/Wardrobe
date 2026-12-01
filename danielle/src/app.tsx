import { useEffect, useMemo, useState } from "react";
import { Figure } from "./figure";
import { connectSpace, loadWardrobe, saveWardrobe, SpaceError } from "./github";
import { forgetKey, loadSpace, saveGitHubSpace, saveLocalSpace, type Mode } from "./storage";
import { CLOTH_TYPES, COLOURS, emptyWardrobe, newId, TYPE_LABELS, type ClothItem, type ClothType } from "./types";

const VERSION = "Clothes 1";
const KEY_PAGE = "https://github.com/settings/personal-access-tokens/new?name=Clothes&description=For%20the%20clothes%20app";

type Screen = "welcome" | "outfits" | "clothes" | "recipes" | "budget" | "settings";

export function App() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [mode, setMode] = useState<Mode | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [repo, setRepo] = useState<string | null>(null);
  const [items, setItems] = useState<ClothItem[]>([]);
  const [sha, setSha] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<Partial<Record<ClothType, string>>>({});

  useEffect(() => {
    const space = loadSpace();
    if (!space) {
      setReady(true);
      return;
    }
    setMode(space.mode);
    setToken(space.token);
    setRepo(space.repo);
    const cached = readCache();
    setItems(cached);
    setScreen("outfits");
    if (space.mode === "github" && space.token && space.repo) {
      void loadWardrobe(space.token, space.repo)
        .then((file) => {
          setItems(file.items);
          setSha(file.sha);
          writeCache(file.items);
          setScreen("outfits");
        })
        .catch(() => {
          /* The phone keeps the last copy. */
        })
        .finally(() => setReady(true));
      return;
    }
    setReady(true);
  }, []);

  const look = useMemo(() => {
    const chosen: Partial<Record<ClothType, ClothItem>> = {};
    for (const type of CLOTH_TYPES) {
      const id = picked[type];
      const item = items.find((entry) => entry.id === id);
      if (item) chosen[type] = item;
    }
    return chosen;
  }, [items, picked]);

  const persist = async (next: ClothItem[]) => {
    setItems(next);
    writeCache(next);
    if (mode === "github" && token && repo) {
      const saved = await saveWardrobe(token, repo, next, sha);
      setSha(saved);
    }
  };

  if (!ready) return <p className="lede wait">One moment.</p>;
  if (!mode || screen === "welcome") {
    return (
      <Welcome
        onLocal={() => {
          saveLocalSpace();
          setMode("local");
          setToken(null);
          setRepo(null);
          const cached = readCache();
          setItems(cached);
          setScreen("outfits");
        }}
        onGitHub={(nextToken, nextRepo, nextItems, nextSha) => {
          saveGitHubSpace(nextToken, nextRepo);
          setMode("github");
          setToken(nextToken);
          setRepo(nextRepo);
          setItems(nextItems);
          setSha(nextSha);
          writeCache(nextItems);
          setScreen("outfits");
        }}
      />
    );
  }

  return (
    <>
      <header className="header">
        <p className="brand">Clothes</p>
        <button type="button" className="icon-btn" aria-label="Settings" onClick={() => setScreen("settings")}>
          Settings
        </button>
      </header>
      <main className="frame">
        {screen === "outfits" ? (
          <Outfits items={items} picked={picked} look={look} onPick={(type, id) => setPicked((current) => ({ ...current, [type]: id }))} onAdd={() => setScreen("clothes")} />
        ) : null}
        {screen === "clothes" ? <Clothes items={items} onChange={persist} /> : null}
        {screen === "recipes" ? <Recipes mode={mode} /> : null}
        {screen === "budget" ? (
          <section>
            <h2 className="step-title">Budget</h2>
            <p className="lede">Coming soon.</p>
          </section>
        ) : null}
        {screen === "settings" ? (
          <Settings
            mode={mode}
            repo={repo}
            onGitHub={(nextToken, nextRepo, nextItems, nextSha) => {
              saveGitHubSpace(nextToken, nextRepo);
              setMode("github");
              setToken(nextToken);
              setRepo(nextRepo);
              setItems(nextItems);
              setSha(nextSha);
              writeCache(nextItems);
            }}
            onForget={() => {
              forgetKey();
              setMode("local");
              setToken(null);
              setRepo(null);
              setSha(null);
            }}
          />
        ) : null}
      </main>
      <nav className="dock" aria-label="Sections">
        {(
          [
            ["outfits", "Outfits"],
            ["clothes", "Clothes"],
            ["recipes", "Recipes"],
            ["budget", "Budget"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" aria-current={screen === id ? "page" : undefined} onClick={() => setScreen(id)}>
            {label}
          </button>
        ))}
      </nav>
    </>
  );
}

function Welcome({
  onLocal,
  onGitHub,
}: {
  onLocal: () => void;
  onGitHub: (token: string, repo: string, items: ClothItem[], sha: string | null) => void;
}) {
  return (
    <main className="frame welcome" data-screen="welcome">
      <p className="eyebrow">Hello</p>
      <h1 className="step-title">Welcome</h1>
      <p className="lede">This phone starts empty. Your clothes stay in your own private space.</p>
      <ConnectForm
        title="Connect your space"
        help
        action="Check and save"
        onDone={onGitHub}
      />
      <button type="button" className="text-link tiny" onClick={onLocal}>
        Try without an account
      </button>
    </main>
  );
}

function ConnectForm({
  title,
  help,
  action,
  onDone,
}: {
  title: string;
  help?: boolean;
  action: string;
  onDone: (token: string, repo: string, items: ClothItem[], sha: string | null) => void;
}) {
  const [repo, setRepo] = useState("");
  const [key, setKey] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setMessage("");
    try {
      const space = await connectSpace(key.trim(), repo);
      const file = await loadWardrobe(key.trim(), space);
      onDone(key.trim(), space, file.items, file.sha);
    } catch (error) {
      setMessage(error instanceof SpaceError ? error.message : "Could not connect. Check the key and the space name.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h2>{title}</h2>
      {help ? (
        <>
          <p>Paste the key from GitHub, and the name of your private space.</p>
          <p>
            <a href={KEY_PAGE} target="_blank" rel="noreferrer">
              Make a key on GitHub
            </a>
          </p>
          <p className="hint">On that page, choose only your space. Set Contents to Read and write. Leave the rest off.</p>
        </>
      ) : (
        <p>Keep a copy in your private space, so you can use it on another phone.</p>
      )}
      <label className="field">
        <span>Your space</span>
        <input value={repo} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="your-name/my-clothes" onChange={(event) => setRepo(event.target.value)} />
      </label>
      <label className="field">
        <span>Your key</span>
        <input type="password" value={key} autoComplete="off" spellCheck={false} onChange={(event) => setKey(event.target.value)} />
      </label>
      <button type="button" className="btn btn-primary" disabled={busy || !repo.trim() || !key.trim()} onClick={() => void submit()}>
        {action}
      </button>
      {message ? (
        <p className="sync-line" role="status">
          {message}
        </p>
      ) : null}
    </section>
  );
}

function Outfits({
  items,
  picked,
  look,
  onPick,
  onAdd,
}: {
  items: ClothItem[];
  picked: Partial<Record<ClothType, string>>;
  look: Partial<Record<ClothType, ClothItem>>;
  onPick: (type: ClothType, id: string) => void;
  onAdd: () => void;
}) {
  if (items.length === 0) {
    return (
      <section data-screen="outfits-empty">
        <h2 className="step-title">Outfits</h2>
        <p className="lede">Your wardrobe is empty.</p>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          Add clothes
        </button>
      </section>
    );
  }
  const groups = CLOTH_TYPES.filter((type) => items.some((item) => item.type === type));
  return (
    <section data-screen="outfits">
      <h2 className="step-title">Outfits</h2>
      <Figure look={look} />
      {groups.map((type) => (
        <div key={type}>
          <h3>{TYPE_LABELS[type]}</h3>
          <div className="choices">
            {items
              .filter((item) => item.type === type)
              .map((item) => (
                <button key={item.id} type="button" className={picked[type] === item.id ? "choice is-on" : "choice"} aria-pressed={picked[type] === item.id} onClick={() => onPick(type, item.id)}>
                  <i style={{ background: item.color }} />
                  {item.name}
                </button>
              ))}
          </div>
        </div>
      ))}
    </section>
  );
}

function Clothes({ items, onChange }: { items: ClothItem[]; onChange: (items: ClothItem[]) => Promise<void> }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [type, setType] = useState<ClothType>("tee");
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLOURS[2]);
  const [message, setMessage] = useState("");

  const reset = () => {
    setEditing(null);
    setName("");
    setType("tee");
    setColor(COLOURS[2]);
  };

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setMessage("Type a name.");
      return;
    }
    const next = editing
      ? items.map((item) => (item.id === editing ? { ...item, type, name: trimmed, color } : item))
      : [...items, { id: newId(), type, name: trimmed, color }];
    try {
      await onChange(next);
      reset();
      setMessage("Saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save.");
    }
  };

  const remove = async () => {
    if (!editing) return;
    try {
      await onChange(items.filter((item) => item.id !== editing));
      reset();
      setMessage("Deleted.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not delete.");
    }
  };

  return (
    <section data-screen="clothes">
      <h2 className="step-title">Add your clothes</h2>
      <label className="field">
        <span>Type</span>
        <select value={type} onChange={(event) => setType(event.target.value as ClothType)}>
          {CLOTH_TYPES.map((entry) => (
            <option key={entry} value={entry}>
              {TYPE_LABELS[entry]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Name</span>
        <input value={name} placeholder="Red jumper" onChange={(event) => setName(event.target.value)} />
      </label>
      <p className="field-label">Colour</p>
      <div className="swatches">
        {COLOURS.map((swatch) => (
          <button key={swatch} type="button" className={color === swatch ? "swatch is-on" : "swatch"} style={{ background: swatch }} aria-label={swatch} aria-pressed={color === swatch} onClick={() => setColor(swatch)} />
        ))}
        <label className="swatch picker">
          <span className="sr">Or pick a colour</span>
          <input type="color" value={color} aria-label="Or pick a colour" onChange={(event) => setColor(event.target.value)} />
        </label>
      </div>
      <div className="action-bar">
        <button type="button" className="btn btn-primary" onClick={() => void save()}>
          Save
        </button>
        {editing ? (
          <button type="button" className="btn btn-quiet" onClick={() => void remove()}>
            Delete
          </button>
        ) : null}
      </div>
      {message ? (
        <p className="sync-line" role="status">
          {message}
        </p>
      ) : null}
      <ul className="item-list">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="choice"
              onClick={() => {
                setEditing(item.id);
                setType(item.type);
                setName(item.name);
                setColor(item.color);
              }}
            >
              <i style={{ background: item.color }} />
              {item.name}
              <em>{TYPE_LABELS[item.type]}</em>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Recipes({ mode }: { mode: Mode }) {
  return (
    <section>
      <h2 className="step-title">Recipes</h2>
      <p className="lede">
        {mode === "github"
          ? "Recipes stay in your space. None yet."
          : "Connect your space in Settings when you want recipes kept there."}
      </p>
    </section>
  );
}

function Settings({
  mode,
  repo,
  onGitHub,
  onForget,
}: {
  mode: Mode;
  repo: string | null;
  onGitHub: (token: string, repo: string, items: ClothItem[], sha: string | null) => void;
  onForget: () => void;
}) {
  return (
    <section data-screen="settings">
      <p className="eyebrow">This phone</p>
      <h2 className="step-title">Settings</h2>
      {mode === "github" ? (
        <>
          <p className="lede">Connected to {repo}.</p>
          <button type="button" className="btn btn-quiet" onClick={onForget}>
            Forget this phone's key
          </button>
        </>
      ) : (
        <ConnectForm title="Back up and sync with GitHub" action="Check and save" onDone={onGitHub} />
      )}
      <p className="version-stamp">{VERSION}</p>
    </section>
  );
}

function readCache(): ClothItem[] {
  try {
    const raw = localStorage.getItem("danielle.wardrobe");
    if (!raw) return emptyWardrobe().items;
    const body = JSON.parse(raw) as { items?: ClothItem[] };
    return Array.isArray(body.items) ? body.items : [];
  } catch {
    return [];
  }
}

function writeCache(items: ClothItem[]) {
  localStorage.setItem("danielle.wardrobe", JSON.stringify({ items }));
}
