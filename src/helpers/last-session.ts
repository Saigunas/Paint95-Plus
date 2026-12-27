const DATABASE_NAME = 'paint95-session';
const STORE_NAME = 'session';
const SESSION_KEY = 'latest';

export interface LastSession {
  image: Blob;
  title: string;
  dirty: boolean;
}

/** Saves the current picture so it can be restored when the app opens again. */
export async function saveLastSession(
  canvas: HTMLCanvasElement,
  title: string,
  dirty: boolean,
): Promise<void> {
  const image = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );
  if (!image) return;
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction
      .objectStore(STORE_NAME)
      .put({ image, title, dirty }, SESSION_KEY);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  }).finally(() => database.close());
}

/** Returns the last picture, if the browser has one stored. */
export async function getLastSession(): Promise<LastSession | undefined> {
  const database = await openDatabase();
  return new Promise<LastSession | undefined>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(SESSION_KEY);
    request.onsuccess = () => {
      const value: unknown = request.result;
      const image =
        typeof value === 'object' && value !== null && 'image' in value
          ? (value as { image?: unknown }).image
          : undefined;
      if (
        typeof value === 'object' &&
        value !== null &&
        image instanceof Blob
      ) {
        const record = value as Partial<LastSession>;
        resolve({
          image,
          title: typeof record.title === 'string' ? record.title : 'untitled',
          dirty: record.dirty === true,
        });
      } else {
        resolve(undefined);
      }
    };
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => {
      database.close();
      reject(transaction.error);
    };
  });
}

function openDatabase(): Promise<IDBDatabase> {
  if (!('indexedDB' in globalThis)) {
    return Promise.reject(new Error('IndexedDB is not available.'));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Session storage is blocked.'));
  });
}
