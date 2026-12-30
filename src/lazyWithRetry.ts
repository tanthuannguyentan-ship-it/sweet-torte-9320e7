import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const CHUNK_RELOAD_STORAGE_KEY = 'chess-legacy-chunk-reload-ts';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : String(error ?? '');
  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('loading chunk') ||
    lower.includes('loading css chunk') ||
    lower.includes('chunkloaderror') ||
    (error instanceof Error && error.name === 'ChunkLoadError')
  );
}

export function tryRecoverStaleChunkReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY);
    const lastReload = raw ? Number(raw) : 0;
    const now = Date.now();
    if (!Number.isFinite(lastReload) || now - lastReload > CHUNK_RELOAD_COOLDOWN_MS) {
      window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
      window.location.reload();
      return true;
    }
  } catch {
    // sessionStorage unavailable; skip automatic reload to prevent reload loops
  }
  return false;
}

export function forceFreshAppReload(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(CHUNK_RELOAD_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('_r', String(Date.now()));
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}

async function resolveValidModule<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): Promise<{ default: T }> {
  const mod = await importer();
  if (!mod || !mod.default) {
    const err = new Error('Loading chunk returned an empty module.');
    err.name = 'ChunkLoadError';
    throw err;
  }
  return mod;
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await resolveValidModule(importer);
    } catch (firstErr) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      try {
        return await resolveValidModule(importer);
      } catch (secondErr) {
        if (isDynamicImportError(secondErr) && tryRecoverStaleChunkReload()) {
          // Wait briefly while browser navigates/reloads so ErrorBoundary doesn't flash
          return await new Promise<{ default: T }>(() => {});
        }
        throw secondErr ?? firstErr;
      }
    }
  });
}
