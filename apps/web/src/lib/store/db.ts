import { get as getBlob, put as putBlob } from '@vercel/blob';
import {
  readStore as readLocalStore,
  writeStore as writeLocalStore,
} from './db-base';
import type { StoreSchema } from './db-base';

export * from './db-base';

const BLOB_STORE_PATH = 'alphacouncil/store.json';

function hasBlobStorage(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

async function readBlobStore(): Promise<StoreSchema | null> {
  try {
    const result = await getBlob(BLOB_STORE_PATH, {
      access: 'private',
      useCache: false,
    });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return null;
    }
    const raw = await new Response(result.stream).text();
    if (!raw.trim()) {
      return null;
    }
    const parsed = JSON.parse(raw) as StoreSchema;
    if (!parsed || typeof parsed !== 'object' || !parsed.markets) {
      return null;
    }
    return parsed;
  } catch (err) {
    console.error('[AlphaCouncil Store] Failed to read from Vercel Blob:', err);
    return null;
  }
}

async function writeBlobStore(store: StoreSchema): Promise<void> {
  await putBlob(BLOB_STORE_PATH, JSON.stringify(store, null, 2), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json; charset=utf-8',
  });
}

export async function readStore(): Promise<StoreSchema> {
  if (hasBlobStorage()) {
    const remote = await readBlobStore();
    if (remote) {
      await writeLocalStore(remote).catch(() => {});
      return remote;
    }
    const initial = await readLocalStore();
    try {
      await writeBlobStore(initial);
    } catch (err) {
      console.error('[AlphaCouncil Store] Failed to seed Vercel Blob:', err);
    }
    return initial;
  }
  return readLocalStore();
}

export async function writeStore(store: StoreSchema): Promise<void> {
  if (hasBlobStorage()) {
    await writeBlobStore(store);
  }
  await writeLocalStore(store).catch((err) => {
    if (!hasBlobStorage()) {
      throw err;
    }
    console.warn('[AlphaCouncil Store] Local mirror write skipped:', err);
  });
}
