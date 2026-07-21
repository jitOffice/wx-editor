const databaseName = 'wx-ai-editor-db';
const databaseVersion = 1;
const storeName = 'kv';

let databasePromise: Promise<IDBDatabase> | undefined;

export async function readIndexedDbValue<T>(key: string): Promise<T | undefined> {
  const database = await openDatabase();
  return runTransaction<T | undefined>(database, 'readonly', (store, resolve, reject) => {
    const request = store.get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error);
  });
}

export async function writeIndexedDbValue<T>(key: string, value: T): Promise<void> {
  const database = await openDatabase();
  await runTransaction<void>(database, 'readwrite', (store, resolve, reject) => {
    const request = store.put(value, key);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function openDatabase(): Promise<IDBDatabase> {
  if (!('indexedDB' in window)) return Promise.reject(new Error('当前浏览器不支持 IndexedDB'));
  databasePromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(storeName)) {
        database.createObjectStore(storeName);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      databasePromise = undefined;
      reject(request.error);
    };
    request.onblocked = () => {
      databasePromise = undefined;
      reject(new Error('IndexedDB 打开被阻塞'));
    };
  });
  return databasePromise;
}

function runTransaction<T>(
  database: IDBDatabase,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore, resolve: (value: T) => void, reject: (reason?: unknown) => void) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    executor(store, resolve, reject);
    transaction.onerror = () => reject(transaction.error);
  });
}
