import { relations } from 'drizzle-orm';
import {
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { CampaignSavePayload } from '../engine/types.ts';

export const profiles = pgTable('profiles', {
  uid: text('uid').primaryKey(), // Firebase Auth UID
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gameSaves = pgTable(
  'game_saves',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .references(() => profiles.uid, { onDelete: 'cascade' })
      .notNull(),
    slotKey: text('slot_key').notNull(), // 'primary' | 'backup'
    schemaVersion: integer('schema_version').notNull().default(2),
    saveVersion: integer('save_version').notNull().default(1),
    currentChapter: integer('current_chapter').notNull().default(1),
    shardsCount: integer('shards_count').notNull().default(0),
    completionPercent: integer('completion_percent').notNull().default(0),
    savePayload: jsonb('save_payload').$type<CampaignSavePayload>().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('game_saves_user_slot_idx').on(table.userUid, table.slotKey)]
);

export const profilesRelations = relations(profiles, ({ many }) => ({
  saves: many(gameSaves),
}));

export const gameSavesRelations = relations(gameSaves, ({ one }) => ({
  profile: one(profiles, {
    fields: [gameSaves.userUid],
    references: [profiles.uid],
  }),
}));
