import type { StagedCartItem } from "../types/customer.types";

const DB_NAME = "easyprint_customer_queue_db";
const DB_VERSION = 1;
const STORE_NAME = "staged_queues";

interface StoredQueueRecord {
  shopCode: string;
  updatedAt: number;
  items: StagedCartItem[];
}

function openQueueDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "shopCode" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open queue storage."));
  });
}

export async function saveStagedQueue(
  shopCode: string,
  items: StagedCartItem[]
): Promise<void> {
  if (!shopCode) return;
  try {
    const db = await openQueueDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      if (items.length === 0) {
        store.delete(shopCode);
      } else {
        const record: StoredQueueRecord = {
          shopCode,
          updatedAt: Date.now(),
          items,
        };
        store.put(record);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to save print queue."));
    });
    db.close();
  } catch {
    // Ignore storage quota or private-mode restrictions; UI still works in memory
  }
}

export async function loadStagedQueue(
  shopCode: string
): Promise<StagedCartItem[]> {
  if (!shopCode) return [];
  try {
    const db = await openQueueDb();
    const result = await new Promise<StagedCartItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(shopCode);
      req.onsuccess = () => {
        const record = req.result as StoredQueueRecord | undefined;
        resolve(Array.isArray(record?.items) ? record.items : []);
      };
      req.onerror = () =>
        reject(req.error ?? new Error("Failed to load print queue."));
    });
    db.close();
    return result;
  } catch {
    return [];
  }
}

export async function clearStagedQueue(shopCode: string): Promise<void> {
  await saveStagedQueue(shopCode, []);
}