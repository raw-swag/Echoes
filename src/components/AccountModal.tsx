import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  auth,
  createUserWithEmailAndPassword,
  formatFirebaseAuthError,
  googleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type User,
} from '../lib/firebase.ts';
import { computeCompletionPercent } from '../engine/saveSchema.ts';
import type {
  CampaignSavePayload,
  CloudSaveRecord,
  SyncStatus,
  UserProfileRecord,
} from '../engine/types.ts';

export interface PendingSaveMigration {
  reason: 'guest_migration' | 'version_conflict';
  localSave: CampaignSavePayload;
  cloudSave: CloudSaveRecord;
}

interface AccountModalProps {
  user: User | null;
  profile: UserProfileRecord | null;
  cloudSave: CloudSaveRecord | null;
  localSave: CampaignSavePayload;
  syncStatus: SyncStatus;
  syncMessage: string;
  pendingMigration: PendingSaveMigration | null;
  onUpdateDisplayName: (displayName: string) => Promise<void>;
  onManualSync: () => Promise<void>;
  onResolveMigration: (choice: 'keep_cloud' | 'upload_local' | 'merge') => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => Promise<{ ok: boolean; message: string }>;
  onSignOut: () => Promise<void>;
  onDeleteCloudSave: () => Promise<void>;
  onDeleteAccountData: () => Promise<void>;
  onClose: () => void;
}

type AuthFormMode = 'signin' | 'signup' | 'reset';

const SYNC_STATUS_META: Record<
  SyncStatus,
  { label: string; colorClass: string }
> = {
  guest_local: { label: 'Guest · Saved locally', colorClass: 'text-[#94A3B8]' },
  saved_local: { label: 'Saved locally', colorClass: 'text-[#CBD5E1]' },
  syncing: { label: 'Syncing with Cloud SQL…', colorClass: 'text-[#38BDF8]' },
  cloud_saved: { label: 'Cloud saved', colorClass: 'text-[#67E8F9]' },
  offline_pending: { label: 'Offline — changes pending', colorClass: 'text-[#FBBF24]' },
  sync_failed: { label: 'Sync failed — retry available', colorClass: 'text-[#FDA4AF]' },
};

function formatShortDate(iso: string | undefined): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AccountModal({
  user,
  profile,
  cloudSave,
  localSave,
  syncStatus,
  syncMessage,
  pendingMigration,
  onUpdateDisplayName,
  onManualSync,
  onResolveMigration,
  onExportBackup,
  onImportBackup,
  onSignOut,
  onDeleteCloudSave,
  onDeleteAccountData,
  onClose,
}: AccountModalProps) {
  const [mode, setMode] = useState<AuthFormMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signupName, setSignupName] = useState('');
  const [editName, setEditName] = useState(
    profile?.displayName || user?.displayName || ''
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmAction, setConfirmAction] = useState<'none' | 'delete_save' | 'delete_account'>('none');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const statusMeta = SYNC_STATUS_META[syncStatus];

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await signInWithPopup(auth, googleAuthProvider);
      setNotice('Signed in with Google. Checking your cloud saves…');
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setNotice('Password reset instructions sent. Check your inbox.');
        setMode('signin');
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        const cleanName = signupName.trim().slice(0, 64);
        if (cleanName && cred.user) {
          await updateProfile(cred.user, { displayName: cleanName }).catch(() => undefined);
        }
        setNotice('Account created. Syncing your Echoes profile…');
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
        setNotice('Signed in. Loading your cloud progress…');
      }
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editName.trim();
    if (!trimmed) {
      setError('Display name cannot be empty.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await onUpdateDisplayName(trimmed);
      setNotice('Display name updated in Cloud SQL.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update display name.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const text = await file.text();
      const result = await onImportBackup(text);
      if (result.ok) {
        setNotice(result.message);
      } else {
        setError(result.message);
      }
    } catch {
      setError('Could not read the selected save backup file.');
    } finally {
      setBusy(false);
    }
  };

  const localCompletion = computeCompletionPercent(localSave);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#050814]/88 p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Account and Cloud Save Synchronization"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#0B1024] border border-[#243056] rounded overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#1D2747]">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-[#F8F6F0]">
              Account &amp; Cloud Saves
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Guest play works offline with IndexedDB. Sign in to sync ten-chapter progress across devices.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Account Settings"
            className="p-2 text-[#94A3B8] hover:text-[#F8F6F0] border border-[#243056] rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#0E1530] border border-[#1E2A4D] rounded text-xs">
            <div className="flex items-center gap-2 font-mono-tabular">
              {syncStatus === 'offline_pending' || syncStatus === 'sync_failed' ? (
                <CloudOff className="w-4 h-4 text-[#FBBF24]" />
              ) : (
                <Cloud className="w-4 h-4 text-[#38BDF8]" />
              )}
              <span className={statusMeta.colorClass}>{statusMeta.label}</span>
            </div>
            {syncMessage && (
              <span className="text-[11px] text-[#94A3B8]">{syncMessage}</span>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 bg-[#220E1D] border border-[#E11D48]/60 rounded text-xs text-[#FECDD3]">
              <AlertTriangle className="w-4 h-4 text-[#FB7185] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-2.5 p-3.5 bg-[#0C2135] border border-[#38BDF8]/50 rounded text-xs text-[#BAE6FD]">
              <CheckCircle2 className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {/* Guest Migration / Cloud Conflict Resolution Panel */}
          {user && pendingMigration && (
            <div className="p-5 bg-[#101938] border border-[#38BDF8]/70 rounded space-y-4">
              <div>
                <div className="text-xs font-mono-tabular tracking-widest text-[#38BDF8] mb-1">
                  {pendingMigration.reason === 'guest_migration'
                    ? 'LOCAL PROGRESS & CLOUD SAVE DETECTED'
                    : 'SAVE VERSION CONFLICT DETECTED'}
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Both this browser and your cloud account hold campaign progress. Choose how you would like to synchronize—nothing will be overwritten silently.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono-tabular">
                <div className="p-3.5 bg-[#0B1024] border border-[#24345E] rounded space-y-1">
                  <div className="text-[#38BDF8] font-semibold">LOCAL DEVICE SAVE</div>
                  <div className="text-[#F8F6F0]">
                    Chapter {pendingMigration.localSave.currentChapter} · Records{' '}
                    {pendingMigration.localSave.shardsCollected.length}/10
                  </div>
                  <div className="text-[#94A3B8]">
                    Completion {computeCompletionPercent(pendingMigration.localSave)}% · v
                    {pendingMigration.localSave.saveVersion}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    Updated {formatShortDate(pendingMigration.localSave.updatedAtIso)}
                  </div>
                </div>

                <div className="p-3.5 bg-[#0B1024] border border-[#24345E] rounded space-y-1">
                  <div className="text-[#A78BFA] font-semibold">CLOUD SQL SAVE</div>
                  <div className="text-[#F8F6F0]">
                    Chapter {pendingMigration.cloudSave.currentChapter} · Records{' '}
                    {pendingMigration.cloudSave.shardsCount}/10
                  </div>
                  <div className="text-[#94A3B8]">
                    Completion {pendingMigration.cloudSave.completionPercent}% · v
                    {pendingMigration.cloudSave.saveVersion}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    Updated {formatShortDate(pendingMigration.cloudSave.updatedAt)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    try {
                      await onResolveMigration('merge');
                      setNotice('Merged local and cloud progress cleanly.');
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Merge failed.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-4 py-2 bg-[#38BDF8] hover:bg-[#67E8F9] text-[#060914] font-display font-semibold text-xs rounded transition-colors cursor-pointer disabled:opacity-50"
                >
                  Merge Compatible Progress (Recommended)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    try {
                      await onResolveMigration('keep_cloud');
                      setNotice('Loaded your Cloud SQL save onto this device.');
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Could not load cloud save.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-[#E2E8F0] border border-[#334155] hover:border-[#38BDF8]/70 bg-[#0B1024] rounded transition-colors cursor-pointer disabled:opacity-50"
                >
                  Keep Cloud Save
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    try {
                      await onResolveMigration('upload_local');
                      setNotice('Uploaded local progress (previous cloud save backed up).');
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Upload failed.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-[#CBD5E1] border border-[#334155] hover:border-[#A78BFA]/70 bg-[#0B1024] rounded transition-colors cursor-pointer disabled:opacity-50"
                >
                  Upload Local Progress
                </button>
              </div>
            </div>
          )}

          {/* Signed-Out Auth Panel */}
          {!user && (
            <div className="space-y-4">
              <div className="p-5 bg-[#0E1530] border border-[#1E2A4D] rounded space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#F8F6F0]">
                      Sign In for Cloud Synchronization
                    </h3>
                    <p className="text-xs text-[#94A3B8]">
                      Your current guest progress (Chapter {localSave.currentChapter} ·{' '}
                      {localSave.shardsCollected.length}/10 Records) can be migrated upon sign-in.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 bg-[#F8F6F0] hover:bg-[#38BDF8] text-[#060914] font-display font-semibold text-xs rounded transition-colors cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Continue with Google
                </button>

                <div className="flex items-center gap-3 text-[11px] font-mono-tabular text-[#64748B]">
                  <span className="h-px flex-1 bg-[#1D2747]" />
                  <span>OR EMAIL &amp; PASSWORD</span>
                  <span className="h-px flex-1 bg-[#1D2747]" />
                </div>

                <div className="flex items-center gap-2 text-xs">
                  {(['signin', 'signup', 'reset'] as AuthFormMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMode(m);
                        setError('');
                        setNotice('');
                      }}
                      className={`px-3 py-1.5 rounded transition-colors cursor-pointer ${
                        mode === m
                          ? 'bg-[#19264A] text-[#F8F6F0]'
                          : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                      }`}
                    >
                      {m === 'signin'
                        ? 'Sign In'
                        : m === 'signup'
                          ? 'Create Account'
                          : 'Reset Password'}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleEmailSubmit} className="space-y-3">
                  {mode === 'signup' && (
                    <div>
                      <label className="block text-[11px] font-mono-tabular text-[#94A3B8] mb-1">
                        DISPLAY NAME
                      </label>
                      <input
                        type="text"
                        value={signupName}
                        onChange={(e) => setSignupName(e.target.value)}
                        maxLength={64}
                        placeholder="Archivist"
                        className="w-full px-3 py-2 text-xs bg-[#080C1B] border border-[#24345E] focus:border-[#38BDF8] focus:outline-none text-[#F8F6F0] rounded"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-mono-tabular text-[#94A3B8] mb-1">
                      EMAIL ADDRESS
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3 py-2 text-xs bg-[#080C1B] border border-[#24345E] focus:border-[#38BDF8] focus:outline-none text-[#F8F6F0] rounded"
                    />
                  </div>

                  {mode !== 'reset' && (
                    <div>
                      <label className="block text-[11px] font-mono-tabular text-[#94A3B8] mb-1">
                        PASSWORD
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full px-3 py-2 text-xs bg-[#080C1B] border border-[#24345E] focus:border-[#38BDF8] focus:outline-none text-[#F8F6F0] rounded"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full px-4 py-2.5 bg-[#38BDF8] hover:bg-[#67E8F9] text-[#060914] font-display font-semibold text-xs rounded transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {busy
                      ? 'Working…'
                      : mode === 'signin'
                        ? 'Sign In with Email'
                        : mode === 'signup'
                          ? 'Create Account'
                          : 'Send Password Reset Email'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Signed-In Profile & Cloud Save Management */}
          {user && (
            <div className="space-y-4">
              <div className="p-5 bg-[#0E1530] border border-[#1E2A4D] rounded space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded bg-[#172544] border border-[#38BDF8]/40 flex items-center justify-center text-[#38BDF8]">
                      <UserIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-display text-sm font-semibold text-[#F8F6F0]">
                        {profile?.displayName || user.displayName || 'Archivist'}
                      </div>
                      <div className="text-xs font-mono-tabular text-[#94A3B8]">
                        {profile?.email || user.email || 'Authenticated Account'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError('');
                      try {
                        await onSignOut();
                        setNotice('Signed out. Local saves remain on this browser.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#CBD5E1] hover:text-[#F8F6F0] border border-[#334155] hover:border-[#38BDF8]/60 bg-[#0B1024] rounded transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>

                <form onSubmit={handleSaveName} className="flex flex-wrap items-end gap-2 pt-3 border-t border-[#1D2747]">
                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-[11px] font-mono-tabular text-[#94A3B8] mb-1">
                      DISPLAY NAME
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      maxLength={64}
                      className="w-full px-3 py-2 text-xs bg-[#080C1B] border border-[#24345E] focus:border-[#38BDF8] focus:outline-none text-[#F8F6F0] rounded"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 text-xs font-medium text-[#060914] bg-[#38BDF8] hover:bg-[#67E8F9] rounded transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Save Name
                  </button>
                </form>
              </div>

              {/* Cloud Save Summary */}
              <div className="p-5 bg-[#0E1530] border border-[#1E2A4D] rounded space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono-tabular tracking-widest text-[#38BDF8]">
                      CLOUD SAVE SLOT · PRIMARY
                    </div>
                    <div className="text-xs text-[#94A3B8] mt-0.5">
                      {cloudSave
                        ? `Last synced ${formatShortDate(cloudSave.updatedAt)} · Save v${cloudSave.saveVersion}`
                        : 'No cloud save uploaded yet.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy || syncStatus === 'syncing'}
                    onClick={async () => {
                      setBusy(true);
                      setError('');
                      setNotice('');
                      try {
                        await onManualSync();
                        setNotice('Synchronization complete.');
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Sync failed.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#172544] hover:bg-[#1E335E] text-[#38BDF8] border border-[#38BDF8]/50 text-xs font-medium rounded transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                    Sync Now
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono-tabular">
                  <div className="p-2.5 bg-[#0B1024] border border-[#1D2747] rounded">
                    <div className="text-[#64748B]">Chapter</div>
                    <div className="text-sm text-[#F8F6F0] mt-0.5">
                      {cloudSave?.currentChapter ?? localSave.currentChapter}/10
                    </div>
                  </div>
                  <div className="p-2.5 bg-[#0B1024] border border-[#1D2747] rounded">
                    <div className="text-[#64748B]">Records</div>
                    <div className="text-sm text-[#38BDF8] mt-0.5">
                      {cloudSave?.shardsCount ?? localSave.shardsCollected.length}/10
                    </div>
                  </div>
                  <div className="p-2.5 bg-[#0B1024] border border-[#1D2747] rounded">
                    <div className="text-[#64748B]">Completion</div>
                    <div className="text-sm text-[#A78BFA] mt-0.5">
                      {cloudSave?.completionPercent ?? localCompletion}%
                    </div>
                  </div>
                  <div className="p-2.5 bg-[#0B1024] border border-[#1D2747] rounded">
                    <div className="text-[#64748B]">Achievements</div>
                    <div className="text-sm text-[#67E8F9] mt-0.5">
                      {(cloudSave?.savePayload.unlockedAchievements ?? localSave.unlockedAchievements).length}/9
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Local Backup Export / Import (Always Available for Guest & Signed-In) */}
          <div className="p-4 bg-[#0E1530] border border-[#1E2A4D] rounded flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-[#F8F6F0]">
                Portable Save Backup (JSON)
              </div>
              <div className="text-[11px] text-[#94A3B8]">
                Export or restore a validated local backup without losing offline playability.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E2E8F0] hover:text-[#38BDF8] border border-[#334155] hover:border-[#38BDF8]/60 bg-[#0B1024] rounded transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E2E8F0] hover:text-[#38BDF8] border border-[#334155] hover:border-[#38BDF8]/60 bg-[#0B1024] rounded transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </div>

          {/* Explicit Cloud Data Deletion (Only When Signed In) */}
          {user && (
            <div className="pt-3 border-t border-[#1D2747] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#94A3B8]">
                  Cloud Data Privacy · Raw Echo inputs are never uploaded.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmAction('delete_save')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#FDA4AF] border border-[#E11D48]/40 hover:border-[#E11D48] bg-[#220E1D]/60 rounded transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete Cloud Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction('delete_account')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#FDA4AF] border border-[#E11D48]/60 hover:border-[#E11D48] bg-[#220E1D] rounded transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete Account Data
                  </button>
                </div>
              </div>

              {confirmAction !== 'none' && (
                <div className="p-4 bg-[#220E1D] border border-[#E11D48]/70 rounded space-y-3 text-xs">
                  <p className="text-[#FECDD3] leading-relaxed">
                    {confirmAction === 'delete_save'
                      ? 'Confirm deletion of your primary Cloud SQL save slot? Your local browser save will remain untouched.'
                      : 'Confirm permanent deletion of your Cloud SQL profile and all cloud saves? You will be signed out afterward.'}
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        setError('');
                        try {
                          if (confirmAction === 'delete_save') {
                            await onDeleteCloudSave();
                            setNotice('Cloud save slot deleted.');
                          } else {
                            await onDeleteAccountData();
                            setNotice('Account data deleted from Cloud SQL.');
                          }
                          setConfirmAction('none');
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Delete failed.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3.5 py-1.5 bg-[#E11D48] hover:bg-[#FB7185] text-white font-medium rounded transition-colors cursor-pointer"
                    >
                      {confirmAction === 'delete_save' ? 'Confirm Delete Save' : 'Confirm Delete Account Data'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction('none')}
                      className="px-3 py-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
