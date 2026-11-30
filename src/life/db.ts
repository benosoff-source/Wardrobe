export type StoredFile = {
  path: string;
  sha: string | null;
  text: string;
  pending: boolean;
  deleted?: boolean;
};

const DB_NAME = "life-data";
const STORE = "files";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function run<T>(mode: IDBTransactionMode, job: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = job(tx.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );
}

export const fileCache = {
  all(): Promise<StoredFile[]> {
    return run<StoredFile[]>("readonly", (store) => store.getAll());
  },
  get(path: string): Promise<StoredFile | undefined> {
    return run("readonly", (store) => store.get(path));
  },
  put(file: StoredFile): Promise<void> {
    return run("readwrite", (store) => store.put(file, file.path)).then(() => undefined);
  },
  remove(path: string): Promise<void> {
    return run("readwrite", (store) => store.delete(path)).then(() => undefined);
  },
};
