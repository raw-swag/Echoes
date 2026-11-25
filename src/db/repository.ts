import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { gameSaves, profiles } from './schema.ts';
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  computeCompletionPercent,
  sanitizeCampaignSave,
} from '../engine/saveSchema.ts';
import type {
  CampaignSavePayload,
  ChapterNumber,
  CloudSaveRecord,
  UserProfileRecord,
} from '../engine/types.ts';

function toProfileRecord(row: typeof profiles.$inferSelect): UserProfileRecord {
  return {
    uid: row.uid,
    email: row.email,
    displayName: row.displayName,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toCloudSaveRecord(row: typeof gameSaves.$inferSelect): CloudSaveRecord {
  const sanitized = sanitizeCampaignSave(row.savePayload);
  return {
    slotKey: row.slotKey === 'backup' ? 'backup' : 'primary',
    schemaVersion: row.schemaVersion,
    saveVersion: row.saveVersion,
    currentChapter: (row.currentChapter as ChapterNumber) || sanitized.currentChapter,
    shardsCount: row.shardsCount,
    completionPercent: row.completionPercent,
    savePayload: sanitized,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function sanitizeDisplayName(name: string | undefined, fallbackEmail: string): string {
  const cleaned = (name ?? '').replace(/[\r\n\t<>]/g, '').trim().slice(0, 48);
  if (cleaned.length >= 2) return cleaned;
  const localPart = fallbackEmail.split('@')[0]?.replace(/[^a-zA-Z0-9 ._-]/g, '').trim().slice(0, 32);
  return localPart && localPart.length >= 2 ? localPart : 'Archive Witness';
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName?: string
): Promise<UserProfileRecord> {
  const existing = await db.select().from(profiles).where(eq(profiles.uid, uid)).limit(1);
  if (existing.length > 0) {
    return toProfileRecord(existing[0]);
  }
  const safeName = sanitizeDisplayName(displayName, email);
  const now = new Date();
  const [inserted] = await db
    .insert(profiles)
    .values({
      uid,
      email: email || `${uid}@users.local`,
      displayName: safeName,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: profiles.uid,
      set: {
        email: email || `${uid}@users.local`,
        updatedAt: now,
      },
    })
    .returning();
  return toProfileRecord(inserted);
}

export async function updateUserProfileName(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfileRecord> {
  const safeName = sanitizeDisplayName(displayName, email);
  const now = new Date();
  await ensureUserProfile(uid, email, safeName);
  const [updated] = await db
    .update(profiles)
    .set({
      displayName: safeName,
      updatedAt: now,
    })
    .where(eq(profiles.uid, uid))
    .returning();
  return toProfileRecord(updated);
}

export async function listUserCloudSaves(uid: string): Promise<CloudSaveRecord[]> {
  const rows = await db
    .select()
    .from(gameSaves)
    .where(eq(gameSaves.userUid, uid))
    .orderBy(desc(gameSaves.updatedAt));
  return rows.map(toCloudSaveRecord);
}

export interface UpsertCloudSaveResult {
  status: 'saved' | 'conflict';
  save: CloudSaveRecord;
  cloudSave?: CloudSaveRecord;
}

export async function upsertUserCloudSave(params: {
  uid: string;
  email: string;
  displayName?: string;
  slotKey: 'primary' | 'backup';
  rawPayload: unknown;
  expectedVersion?: number;
  forceOverwrite?: boolean;
  createBackupBeforeOverwrite?: boolean;
}): Promise<UpsertCloudSaveResult> {
  await ensureUserProfile(params.uid, params.email, params.displayName);

  const sanitized: CampaignSavePayload = sanitizeCampaignSave(params.rawPayload);

  const existingRows = await db
    .select()
    .from(gameSaves)
    .where(and(eq(gameSaves.userUid, params.uid), eq(gameSaves.slotKey, params.slotKey)))
    .limit(1);

  const existing = existingRows[0];

  if (
    existing &&
    !params.forceOverwrite &&
    typeof params.expectedVersion === 'number' &&
    existing.saveVersion > params.expectedVersion
  ) {
    return {
      status: 'conflict',
      save: toCloudSaveRecord(existing),
      cloudSave: toCloudSaveRecord(existing),
    };
  }

  // Optionally preserve previous primary save into backup slot before overwriting during migration/conflict resolution
  if (existing && params.slotKey === 'primary' && params.createBackupBeforeOverwrite) {
    const backupNow = new Date();
    await db
      .insert(gameSaves)
      .values({
        userUid: params.uid,
        slotKey: 'backup',
        schemaVersion: existing.schemaVersion,
        saveVersion: existing.saveVersion,
        currentChapter: existing.currentChapter,
        shardsCount: existing.shardsCount,
        completionPercent: existing.completionPercent,
        savePayload: existing.savePayload,
        updatedAt: backupNow,
      })
      .onConflictDoUpdate({
        target: [gameSaves.userUid, gameSaves.slotKey],
        set: {
          schemaVersion: existing.schemaVersion,
          saveVersion: existing.saveVersion,
          currentChapter: existing.currentChapter,
          shardsCount: existing.shardsCount,
          completionPercent: existing.completionPercent,
          savePayload: existing.savePayload,
          updatedAt: backupNow,
        },
      });
  }

  const nextVersion = existing ? Math.max(existing.saveVersion, sanitized.saveVersion) + 1 : Math.max(1, sanitized.saveVersion);
  const now = new Date();
  const finalPayload: CampaignSavePayload = {
    ...sanitized,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    saveVersion: nextVersion,
    updatedAtIso: now.toISOString(),
  };

  const completionPercent = computeCompletionPercent(finalPayload);
  const shardsCount = finalPayload.shardsCollected.length;

  const [savedRow] = await db
    .insert(gameSaves)
    .values({
      userUid: params.uid,
      slotKey: params.slotKey,
      schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      saveVersion: nextVersion,
      currentChapter: finalPayload.currentChapter,
      shardsCount,
      completionPercent,
      savePayload: finalPayload,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [gameSaves.userUid, gameSaves.slotKey],
      set: {
        schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
        saveVersion: nextVersion,
        currentChapter: finalPayload.currentChapter,
        shardsCount,
        completionPercent,
        savePayload: finalPayload,
        updatedAt: now,
      },
    })
    .returning();

  return {
    status: 'saved',
    save: toCloudSaveRecord(savedRow),
  };
}

export async function deleteUserCloudSave(uid: string, slotKey: 'primary' | 'backup'): Promise<void> {
  await db
    .delete(gameSaves)
    .where(and(eq(gameSaves.userUid, uid), eq(gameSaves.slotKey, slotKey)));
}

export async function deleteUserAccountData(uid: string): Promise<void> {
  // Cascade foreign key removes all game_saves belonging to uid
  await db.delete(profiles).where(eq(profiles.uid, uid));
}
