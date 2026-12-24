import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fileCache, type StoredFile } from "./db";
import { dataUrlToBase64, ghDelete, ghGet, ghGetDataUrl, ghList, ghPut, ghWriteJson, GitHubError } from "./github";
import { LIFE_README } from "./seed";
import {
  emptyPlan,
  emptyShopping,
  type MealPlan,
  type Party,
  type Profile,
  type Recipe,
  type ShoppingList,
} from "./types";
import { LOOKS_STORAGE_KEY, emptyLooks, parseDiary, parseLooks, type DiaryEntry, type LooksFile, type SavedLook } from "./looks";
import { SHOP_PATH, SHOP_STORAGE_KEY, emptyShop, parseShop, type ShopFile } from "../logic/shopList";
import { wardrobeOwner } from "./owner";
import { withMenuFile } from "./menu";
import { emptyHousehold, parseHousehold, BUDGET_PATH, type Household } from "../budget/money";
import { CELLAR_PATH, emptyCellar, labelPaths, parseCellar, serializeCellar, type Cellar } from "../wine/cellar";
import { londonNow } from "../health/dates";
import { healthPaths } from "../health/paths";
import { previewDocuments, previewRequested } from "../health/preview";
import { mondayOf } from "./plan";
import { PREP_PATH, emptyPrep, parsePrep, type PrepFile } from "./prep";
import { parseParty } from "./partyTime";

const TOKEN_KEY = "life-github-token";

type Status = "local" | "syncing" | "synced" | "offline" | "error";

type LifeValue = {
  profile: Profile;
  connected: boolean;
  status: Status;
  detail: string;
  reportError: (message: string) => void;
  clearError: () => void;
  recipes: Recipe[];
  plan: MealPlan;
  shopping: ShoppingList;
  parties: Party[];
  images: Record<string, string>;
  looks: SavedLook[];
  diary: DiaryEntry[];
  household: Household;
  cellar: Cellar;
  shop: ShopFile;
  ready: boolean;
  saveLooks: (looks: SavedLook[]) => Promise<void>;
  saveShop: (shop: ShopFile) => Promise<void>;
  connect: (token: string) => Promise<void>;
  disconnect: () => void;
  saveRecipe: (recipe: Recipe, photoDataUrl?: string) => Promise<void>;
  deleteRecipe: (id: string) => Promise<void>;
  savePlan: (plan: MealPlan) => Promise<void>;
  saveShopping: (list: ShoppingList) => Promise<void>;
  prep: PrepFile;
  savePrep: (next: PrepFile) => Promise<void>;
  saveParty: (party: Party) => Promise<void>;
  deleteParty: (id: string) => Promise<void>;
  saveAttachment: (path: string, dataUrl: string) => Promise<boolean>;
  deleteAttachment: (path: string) => Promise<void>;
  openAttachment: (path: string) => Promise<string | null>;
  saveHousehold: (next: Household) => Promise<void>;
  saveCellar: (next: Cellar) => Promise<void>;
  documents: { path: string; text: string }[];
  saveDocument: (path: string, text: string, message: string) => Promise<void>;
};

const LifeContext = createContext<LifeValue | null>(null);

function parseJson<T>(text: string, fallback: T): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

function updatedAtOf(text: string): number {
  const value = parseJson<unknown>(text, null);
  if (!value || typeof value !== "object") return 0;
  const stamp = Date.parse(String((value as { updatedAt?: unknown }).updatedAt ?? ""));
  return Number.isFinite(stamp) ? stamp : 0;
}

function isRecipe(value: Recipe): boolean {
  return Boolean(value && value.id && value.name && Array.isArray(value.ingredients) && Array.isArray(value.steps));
}

export function LifeProvider({ children }: { children: ReactNode }) {
  const tokenRef = useRef<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [profile] = useState<Profile>(wardrobeOwner);
  const [status, setStatus] = useState<Status>("local");
  const [detail, setDetail] = useState("");
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [ready, setReady] = useState(false);
  const filesRef = useRef<StoredFile[]>([]);

  const remember = useCallback((next: StoredFile[]) => {
    filesRef.current = next;
    setFiles(next);
  }, []);

  const upsert = useCallback(
    (file: StoredFile) => {
      const next = filesRef.current.filter((item) => item.path !== file.path);
      next.push(file);
      remember(next);
    },
    [remember],
  );

  useEffect(() => {
    let cancel = false;
    try {
      tokenRef.current = localStorage.getItem(TOKEN_KEY);
      setConnected(Boolean(tokenRef.current));
    } catch {
      tokenRef.current = null;
    }
    fileCache
      .all()
      .then((stored) => {
        if (cancel) return;
        const live = stored.filter((file) => !file.deleted);
        if (!live.some((file) => file.path === SHOP_PATH)) {
          try {
            const rawShop = localStorage.getItem(SHOP_STORAGE_KEY);
            if (rawShop) {
              const file = { path: SHOP_PATH, sha: null, text: rawShop.endsWith("\n") ? rawShop : `${rawShop}\n`, pending: true };
              live.push(file);
              void fileCache.put(file);
            }
          } catch {
            /* The in-memory list is still empty. */
          }
        }
        if (!live.some((file) => file.path === "looks.json")) {
          try {
            const raw = localStorage.getItem(LOOKS_STORAGE_KEY);
            if (raw) {
              const file = { path: "looks.json", sha: null, text: raw.endsWith("\n") ? raw : `${raw}\n`, pending: true };
              live.push(file);
              void fileCache.put(file);
            }
          } catch {
            /* The in-memory list is still empty. */
          }
        }
        if (previewRequested() && !tokenRef.current) {
          const seen = new Set(live.map((file) => file.path));
          for (const doc of previewDocuments(wardrobeOwner(), londonNow().date)) {
            if (seen.has(doc.path)) continue;
            live.push({ path: doc.path, sha: null, text: doc.text, pending: false });
          }
        }
        remember(live);
        setReady(true);
      })
      .catch(() => {
        if (!cancel) setReady(true);
      });
    return () => {
      cancel = true;
    };
  }, [remember]);

  const pushFile = useCallback(
    async (file: StoredFile, message: string, image = false) => {
      const token = tokenRef.current;
      if (!token) return;
      if (file.deleted) {
        return;
      }
      if (image) {
        try {
          const sha = await ghPut(token, file.path, dataUrlToBase64(file.text), file.sha, message, true);
          const saved = { ...file, sha, pending: false };
          await fileCache.put(saved);
          upsert(saved);
        } catch (error) {
          if (error instanceof GitHubError && error.status === 409) {
            const remote = await ghGet(token, file.path);
            const sha = await ghPut(token, file.path, dataUrlToBase64(file.text), remote?.sha ?? null, message, true);
            const saved = { ...file, sha, pending: false };
            await fileCache.put(saved);
            upsert(saved);
            return;
          }
          throw error;
        }
        return;
      }
      const local = parseJson(file.text, {});
      const written = await ghWriteJson(token, file.path, local, file.sha, message);
      const saved = { ...file, sha: written.sha, text: `${JSON.stringify(written.json, null, 2)}\n`, pending: false };
      await fileCache.put(saved);
      upsert(saved);
    },
    [upsert],
  );

  const sync = useCallback(async () => {
    const token = tokenRef.current;
    if (!token) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setStatus("offline");
      return;
    }
    setStatus("syncing");
    try {
      const readme = await ghGet(token, "README.md");
      if (!readme) {
        const sha = await ghPut(token, "README.md", LIFE_README, null, "Describe the life-data layout");
        const file = { path: "README.md", sha, text: LIFE_README, pending: false };
        await fileCache.put(file);
        upsert(file);
      }
      const pending = filesRef.current.filter((file) => file.pending && !file.deleted);
      for (const file of pending) {
        if (!file.text.startsWith("data:")) {
          const remote = await ghGet(token, file.path);
          if (remote && updatedAtOf(remote.text) > updatedAtOf(file.text)) {
            const adopted = { path: file.path, sha: remote.sha, text: remote.text, pending: false };
            await fileCache.put(adopted);
            upsert(adopted);
            continue;
          }
        }
        await pushFile(file, `Sync ${file.path}`, file.text.startsWith("data:"));
      }
      const paths = ["mealplan.json", "shopping.json", "looks.json", "calendar.json", "budget/household.json", SHOP_PATH, CELLAR_PATH, PREP_PATH];
      const health = healthPaths(wardrobeOwner());
      paths.push(health.profile, health.weights, health.nutrition);
      const healthWeeks = await ghList(token, health.weeksDir);
      for (const entry of healthWeeks) {
        if (entry.type === "file" && entry.path.endsWith(".json")) paths.push(entry.path);
      }
      const recipeEntries = await ghList(token, "recipes");
      const partyEntries = await ghList(token, "parties");
      for (const entry of [...recipeEntries, ...partyEntries]) {
        if (entry.type === "file" && !entry.path.startsWith("recipes/images/")) paths.push(entry.path);
      }
      const imageDirs = recipeEntries.filter((entry) => entry.type === "dir" && entry.path.replace(/\/$/, "") === "recipes/images");
      const attachments = await ghList(token, "parties/attachments");
      const labelEntries = await ghList(token, "cellar/labels");
      const listedImages = [
        ...recipeEntries.filter((entry) => entry.type === "file" && entry.path.startsWith("recipes/images/")),
        ...(
          await Promise.all(imageDirs.map((dir) => ghList(token, dir.path)))
        ).flat(),
        ...labelEntries,
      ];
      for (const path of paths) {
        const local = filesRef.current.find((file) => file.path === path);
        if (local?.pending) continue;
        const remote = await ghGet(token, path);
        if (!remote) continue;
        if (local?.sha === remote.sha) continue;
        const file = { path, sha: remote.sha, text: remote.text, pending: false };
        await fileCache.put(file);
        upsert(file);
      }
      const cellarFile = filesRef.current.find((file) => file.path === CELLAR_PATH);
      for (const path of labelPaths(parseJson(cellarFile?.text ?? "", null))) {
        if (!listedImages.some((entry) => entry.path === path)) listedImages.push({ path, type: "file", sha: "" });
      }
      for (const entry of [...listedImages, ...attachments]) {
        if (entry.type === "dir") continue;
        const local = filesRef.current.find((file) => file.path === entry.path);
        if (local?.text.startsWith("data:") && local.sha === entry.sha) continue;
        const remote = await ghGetDataUrl(token, entry.path);
        if (!remote) continue;
        const file = { path: entry.path, sha: remote.sha, text: remote.text, pending: false };
        await fileCache.put(file);
        upsert(file);
      }
      setStatus("synced");
      setDetail("");
    } catch (error) {
      const message = error instanceof GitHubError ? error.message : "Couldn't reach life-data.";
      setStatus(error instanceof GitHubError ? "error" : "offline");
      setDetail(message);
    }
  }, [pushFile, upsert]);

  useEffect(() => {
    if (!connected) return;
    const timer = window.setTimeout(() => {
      void sync();
    }, 0);
    const onOnline = () => void sync();
    window.addEventListener("online", onOnline);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", onOnline);
    };
  }, [connected, sync]);

  const write = useCallback(
    async (path: string, text: string, message: string, image = false) => {
      const previous = filesRef.current.find((file) => file.path === path);
      const file: StoredFile = { path, sha: previous?.sha ?? null, text, pending: true };
      await fileCache.put(file).catch(() => undefined);
      upsert(file);
      if (!tokenRef.current) {
        setStatus("local");
        return;
      }
      try {
        await pushFile(file, message, image);
        setStatus("synced");
      } catch (error) {
        setStatus(typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "error");
        setDetail(error instanceof GitHubError ? error.message : "Couldn't reach life-data.");
      }
    },
    [pushFile, upsert],
  );

  const recipes = useMemo(
    () =>
      files
        .filter((file) => file.path.startsWith("recipes/") && file.path.endsWith(".json") && !file.deleted)
        .map((file) => parseJson<Recipe | null>(file.text, null))
        .filter((recipe): recipe is Recipe => !!recipe && isRecipe(recipe))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [files],
  );

  const plan = useMemo(() => {
    const file = files.find((item) => item.path === "mealplan.json");
    return file ? parseJson<MealPlan>(file.text, emptyPlan(mondayOf())) : emptyPlan(mondayOf());
  }, [files]);

  const shopping = useMemo(() => {
    const file = files.find((item) => item.path === "shopping.json");
    return file ? parseJson<ShoppingList>(file.text, emptyShopping()) : emptyShopping();
  }, [files]);

  const prep = useMemo(() => {
    const file = files.find((item) => item.path === PREP_PATH);
    return file ? parsePrep(file.text) : emptyPrep();
  }, [files]);

  const parties = useMemo(
    () =>
      files
        .filter((file) => file.path.startsWith("parties/") && file.path.endsWith(".json"))
        .map((file) => parseParty(parseJson<unknown>(file.text, null)))
        .filter((party): party is Party => !!party && Boolean(party.id))
        .map((party) => withMenuFile(party))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [files],
  );

  const looksFile = useMemo(() => {
    const file = files.find((item) => item.path === "looks.json");
    return file ? parseLooks(file.text) : emptyLooks();
  }, [files]);

  const looks = looksFile.looks;

  const shop = useMemo(() => {
    const file = files.find((item) => item.path === SHOP_PATH);
    return file ? parseShop(file.text) : emptyShop();
  }, [files]);

  const diary = useMemo(() => {
    const file = files.find((item) => item.path === "calendar.json");
    return file ? parseDiary(file.text) : [];
  }, [files]);

  const household = useMemo(() => {
    const file = files.find((item) => item.path === BUDGET_PATH);
    return file ? parseHousehold(parseJson(file.text, null)) : emptyHousehold();
  }, [files]);

  const cellar = useMemo(() => {
    const file = files.find((item) => item.path === CELLAR_PATH);
    return file ? parseCellar(parseJson(file.text, null)) : emptyCellar();
  }, [files]);

  const documents = useMemo(
    () => files.filter((file) => !file.deleted && !file.text.startsWith("data:")).map((file) => ({ path: file.path, text: file.text })),
    [files],
  );

  const images = useMemo(() => {
    const found: Record<string, string> = {};
    for (const file of files) {
      if (file.text.startsWith("data:")) found[file.path] = file.text;
    }
    return found;
  }, [files]);

  const value = useMemo<LifeValue>(
    () => ({
      profile,
      connected,
      status,
      detail,
      reportError: (message: string) => setDetail(message),
      clearError: () => setDetail(""),
      recipes,
      plan,
      shopping,
      prep,
      parties,
      images,
      looks,
      diary,
      household,
      cellar,
      shop,
      documents,
      ready,
      saveLooks: async (next) => {
        const doc: LooksFile = { schema: 1, updatedAt: new Date().toISOString(), looks: next };
        const text = `${JSON.stringify(doc, null, 2)}\n`;
        try {
          localStorage.setItem(LOOKS_STORAGE_KEY, text);
        } catch {
          /* IndexedDB still holds the copy. */
        }
        await write("looks.json", text, "Save looks");
      },
      saveShop: async (next) => {
        const text = `${JSON.stringify(next, null, 2)}\n`;
        try {
          localStorage.setItem(SHOP_STORAGE_KEY, text);
        } catch {
          /* IndexedDB still holds the copy. */
        }
        await write(SHOP_PATH, text, "Save shop");
      },
      connect: async (token) => {
        const trimmed = token.trim();
        if (!trimmed) return;
        tokenRef.current = trimmed;
        try {
          localStorage.setItem(TOKEN_KEY, trimmed);
        } catch {
          setDetail("This browser wouldn't store the token.");
          throw new Error("This browser wouldn't store the token.");
        }
        setConnected(true);
        await sync();
      },
      disconnect: () => {
        tokenRef.current = null;
        try {
          localStorage.removeItem(TOKEN_KEY);
        } catch {
          /* Already gone. */
        }
        setConnected(false);
        setStatus("local");
      },
      saveRecipe: async (recipe, photoDataUrl) => {
        const next: Recipe = {
          ...recipe,
          schema: 1,
          updatedAt: new Date().toISOString(),
          createdAt: recipe.createdAt || new Date().toISOString(),
        };
        if (photoDataUrl) next.imagePath = `recipes/images/${next.id}.jpg`;
        await write(`recipes/${next.id}.json`, `${JSON.stringify(next, null, 2)}\n`, `Save ${next.name}`);
        if (photoDataUrl && next.imagePath) await write(next.imagePath, photoDataUrl, `Photo for ${next.name}`, true);
      },
      deleteRecipe: async (id) => {
        const path = `recipes/${id}.json`;
        const previous = filesRef.current.find((file) => file.path === path);
        remember(filesRef.current.filter((file) => file.path !== path));
        await fileCache.remove(path).catch(() => undefined);
        const token = tokenRef.current;
        if (token && previous?.sha) {
          try {
            await ghDelete(token, path, previous.sha, `Remove ${id}`);
            return;
          } catch (error) {
            setDetail(error instanceof GitHubError ? error.message : "Couldn't reach life-data.");
            return;
          }
        }
      },
      savePlan: async (next) => {
        await write("mealplan.json", `${JSON.stringify({ ...next, schema: 1 }, null, 2)}\n`, "Update the meal plan");
      },
      saveShopping: async (next) => {
        await write(
          "shopping.json",
          `${JSON.stringify({ ...next, schema: 1, updatedAt: new Date().toISOString() }, null, 2)}\n`,
          "Update the shopping list",
        );
      },
      savePrep: async (next) => {
        const doc: PrepFile = { ...next, schema: 1, updatedAt: new Date().toISOString() };
        await write(PREP_PATH, `${JSON.stringify(doc, null, 2)}\n`, "Update the prep list");
      },
      saveParty: async (party) => {
        const next = { ...party, schema: 1 as const, updatedAt: new Date().toISOString() };
        await write(`parties/${next.id}.json`, `${JSON.stringify(next, null, 2)}\n`, `Save ${next.name}`);
      },
      deleteParty: async (id) => {
        const path = `parties/${id}.json`;
        remember(filesRef.current.filter((file) => file.path !== path));
        await fileCache.remove(path).catch(() => undefined);
      },
      saveAttachment: async (path, dataUrl) => {
        if (!tokenRef.current) {
          setDetail("Connect life-data to save a menu.");
          return false;
        }
        await write(path, dataUrl, "Save a menu", true);
        const saved = filesRef.current.find((file) => file.path === path);
        return Boolean(saved && !saved.pending);
      },
      deleteAttachment: async (path) => {
        const previous = filesRef.current.find((file) => file.path === path);
        remember(filesRef.current.filter((file) => file.path !== path));
        await fileCache.remove(path).catch(() => undefined);
        const token = tokenRef.current;
        if (!token) {
          setDetail("Connect life-data to save a menu.");
          return;
        }
        if (!previous?.sha) return;
        try {
          await ghDelete(token, path, previous.sha, "Remove a menu");
        } catch (error) {
          setDetail(error instanceof GitHubError ? error.message : "Couldn't reach life-data.");
        }
      },
      openAttachment: async (path) => {
        const cached = filesRef.current.find((file) => file.path === path && file.text.startsWith("data:"));
        if (cached) return cached.text;
        const token = tokenRef.current;
        if (!token) {
          setDetail("Connect life-data to open the menu.");
          return null;
        }
        try {
          const remote = await ghGetDataUrl(token, path);
          if (!remote) {
            setDetail("life-data has no file there yet.");
            return null;
          }
          const file = { path, sha: remote.sha, text: remote.text, pending: false };
          await fileCache.put(file).catch(() => undefined);
          upsert(file);
          return remote.text;
        } catch (error) {
          setDetail(error instanceof GitHubError ? error.message : "Couldn't reach life-data.");
          return null;
        }
      },
      saveHousehold: async (next) => {
        const doc: Household = { ...next, schema: 1, hoff: next.hoff ?? [], updatedAt: new Date().toISOString() };
        await write(BUDGET_PATH, `${JSON.stringify(doc, null, 2)}\n`, "Save the household budget");
      },
      saveCellar: async (next) => {
        const doc = serializeCellar({ ...next, schema: 1, updatedAt: new Date().toISOString() });
        await write(CELLAR_PATH, `${JSON.stringify(doc, null, 2)}\n`, "Save the cellar");
      },
      saveDocument: async (path, text, message) => {
        await write(path, text.endsWith("\n") ? text : `${text}\n`, message);
      },
    }),
    [cellar, connected, detail, diary, documents, files, household, images, looks, parties, plan, prep, profile, ready, recipes, remember, shop, shopping, status, sync, upsert, write],
  );

  return <LifeContext.Provider value={value}>{children}</LifeContext.Provider>;
}

export function useLife(): LifeValue {
  const value = useContext(LifeContext);
  if (!value) throw new Error("useLife must be used inside LifeProvider");
  return value;
}
