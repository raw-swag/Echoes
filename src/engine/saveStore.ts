import {
  CURRENT_SAVE_SCHEMA_VERSION,
  createEmptyCampaignSave,
  sanitizeCampaignSave,
} from './saveSchema.ts';
import type {
  AccessibilitySettings,
  BehaviorLedger,
  CampaignSavePayload,
  ChapterNumber,
  CloudSaveRecord,
  HeroId,
  SectionId,
  UserProfileRecord,
} from './types.ts';

const IDB_NAME = 'echoes_saves_db';
const IDB_VERSION = 1;
const IDB_STORE = 'saves';
const PRIMARY_KEY = 'primary_campaign_v2';
const LS_FALLBACK_KEY = 'echoes_campaign_save_v2';
const PENDING_SYNC_KEY = 'echoes_pending_cloud_sync_v1';

function openSaveDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve(null);
      return;
    }
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadLocalCampaignSave(): Promise<CampaignSavePayload | null> {
  const db = await openSaveDb();
  if (db) {
    try {
      const result = await new Promise<unknown>((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const getReq = store.get(PRIMARY_KEY);
        getReq.onsuccess = () => resolve(getReq.result ?? null);
        getReq.onerror = () => resolve(null);
      });
      if (result) {
        return sanitizeCampaignSave(result);
      }
    } catch {
      // Fall through to localStorage
    }
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) {
        return sanitizeCampaignSave(JSON.parse(raw));
      }
    }
  } catch {
    // Ignore parse error
  }
  return null;
}

export async function writeLocalCampaignSave(save: CampaignSavePayload): Promise<CampaignSavePayload> {
  const sanitized = sanitizeCampaignSave({
    ...save,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    updatedAtIso: new Date().toISOString(),
  });

  // Always mirror to localStorage as synchronous backup
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(sanitized));
    }
  } catch {
    // Ignore quota errors
  }

  // Primary local-first persistence in IndexedDB
  const db = await openSaveDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const putReq = store.put(sanitized, PRIMARY_KEY);
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => resolve();
      });
    } catch {
      // LocalStorage mirror already succeeded
    }
  }

  return sanitized;
}

export async function clearLocalCampaignSave(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(LS_FALLBACK_KEY);
      window.localStorage.removeItem(PENDING_SYNC_KEY);
    }
  } catch {
    // Ignore
  }
  const db = await openSaveDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(PRIMARY_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore
    }
  }
}

export function setPendingCloudSyncFlag(pending: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (pending) {
        window.localStorage.setItem(PENDING_SYNC_KEY, '1');
      } else {
        window.localStorage.removeItem(PENDING_SYNC_KEY);
      }
    }
  } catch {
    // Ignore
  }
}

export function hasPendingCloudSyncFlag(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      Boolean(window.localStorage?.getItem(PENDING_SYNC_KEY))
    );
  } catch {
    return false;
  }
}

export function buildCampaignSaveFromRuntime(params: {
  previousSave: CampaignSavePayload | null;
  ledger: BehaviorLedger;
  accessibility: AccessibilitySettings;
  currentChapter: ChapterNumber;
  currentSection: SectionId;
  activeHeroId: HeroId;
}): CampaignSavePayload {
  const prev = params.previousSave ?? createEmptyCampaignSave();
  return sanitizeCampaignSave({
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    saveVersion: prev.saveVersion + 1,
    updatedAtIso: new Date().toISOString(),
    currentChapter: params.currentChapter,
    currentSection: params.currentSection,
    activeHeroId: params.activeHeroId,
    unlockedChapters: params.ledger.unlockedChapters,
    completedChapters: params.ledger.completedChapters,
    bossesDefeated: params.ledger.bossesDefeated,
    shardsCollected: params.ledger.shardsCollected,
    unlockedHeroes: ['blitz', 'nova', 'grim', 'echo', 'volt'],
    collectedItems: params.ledger.itemsCollected,
    discoveredArchiveIds: params.ledger.discoveredArchiveIds,
    unlockedAchievements: params.ledger.unlockedAchievements,
    chapter9Choices: params.ledger.chapter9Choices,
    challengeRoomsCleared: params.ledger.challengeRoomsCleared,
    completedEndings: params.ledger.completedEndings,
    chosenEnding: params.ledger.chosenEnding,
    accessibility: params.accessibility,
  });
}

export function exportSaveAsJson(save: CampaignSavePayload): string {
  return JSON.stringify(
    {
      format: 'echoes-save-backup',
      exportedAtIso: new Date().toISOString(),
      savePayload: sanitizeCampaignSave(save),
    },
    null,
    2
  );
}

export function parseImportedSaveJson(rawText: string): CampaignSavePayload | null {
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const candidate =
      parsed.savePayload && typeof parsed.savePayload === 'object'
        ? parsed.savePayload
        : parsed;
    if (
      typeof (candidate as Record<string, unknown>).currentChapter !== 'number' &&
      !Array.isArray((candidate as Record<string, unknown>).bossesDefeated)
    ) {
      return null;
    }
    return sanitizeCampaignSave(candidate);
  } catch {
    return null;
  }
}

// =========================================================================
// CLOUD SYNC API CLIENT (Bearer Firebase ID token held only in memory)
// =========================================================================

export async function fetchCloudProfileAndSaves(idToken: string): Promise<{
  profile: UserProfileRecord;
  saves: CloudSaveRecord[];
}> {
  const res = await fetch('/api/profile', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Could not load cloud profile.');
  }
  return res.json();
}

export async function updateCloudDisplayName(
  idToken: string,
  displayName: string
): Promise<UserProfileRecord> {
  const res = await fetch('/api/profile', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ displayName }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Could not update display name.');
  }
  const data = await res.json();
  return data.profile;
}

export type CloudPushOutcome =
  | { status: 'saved'; save: CloudSaveRecord }
  | { status: 'conflict'; cloudSave: CloudSaveRecord };

export async function pushCloudSave(params: {
  idToken: string;
  savePayload: CampaignSavePayload;
  slotKey?: 'primary' | 'backup';
  expectedVersion?: number;
  forceOverwrite?: boolean;
  createBackupBeforeOverwrite?: boolean;
}): Promise<CloudPushOutcome> {
  const slot = params.slotKey ?? 'primary';
  const res = await fetch(`/api/saves/${slot}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.idToken}`,
    },
    body: JSON.stringify({
      savePayload: sanitizeCampaignSave(params.savePayload),
      expectedVersion: params.expectedVersion,
      forceOverwrite: params.forceOverwrite ?? false,
      createBackupBeforeOverwrite: params.createBackupBeforeOverwrite ?? false,
    }),
  });

  if (res.status === 409) {
    const body = await res.json().catch(() => ({}));
    if (body.cloudSave) {
      return { status: 'conflict', cloudSave: body.cloudSave };
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Cloud save sync failed.');
  }

  const data = await res.json();
  return { status: 'saved', save: data.save };
}

export async function deleteCloudSaveSlot(
  idToken: string,
  slotKey: 'primary' | 'backup' = 'primary'
): Promise<void> {
  const res = await fetch(`/api/saves/${slotKey}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Unable to delete cloud save.');
  }
}

export async function deleteCloudAccountRecord(idToken: string): Promise<void> {
  const res = await fetch('/api/account', {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Unable to delete account data.');
  }
}
