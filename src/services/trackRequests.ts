import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { TrackRequestItem, TrackRequestStatus } from '../types/mix';

export const TRACK_REQUEST_COLLECTION = 'track_requests';

export const TRACK_LIMITS = {
  trackNameMin: 2,
  trackNameMax: 140,
  senderNameMin: 2,
  senderNameMax: 100,
  urlMax: 500
} as const;

export interface SubmitTrackRequestInput {
  trackName: string;
  senderName: string;
  spotifyLink?: string;
  beatportLink?: string;
  soundCloudLink?: string;
  downloadLink?: string;
}

function sanitizeText(raw: string, maxLen: number): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeAndValidateHttpUrl(
  raw: string | undefined
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { ok: true, value: '' };
  if (trimmed.length > TRACK_LIMITS.urlMax) {
    return { ok: false, error: 'URL exceeds maximum allowed length (500 chars).' };
  }
  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Only http:// or https:// links are allowed.' };
    }
    const normalized = parsed.toString();
    if (normalized.length > TRACK_LIMITS.urlMax || !/^https?:\/\/.+/.test(normalized)) {
      return { ok: false, error: 'Please enter a valid web URL.' };
    }
    return { ok: true, value: normalized };
  } catch {
    return { ok: false, error: 'Please enter a valid web URL.' };
  }
}

function createSafeRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const rand = Math.random().toString(36).slice(2, 10);
  return `tr_${Date.now()}_${rand}`;
}

export function extractFriendlyFirestoreError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (parsed?.error) {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Missing or insufficient permissions for this action.';
      }
      if (parsed.error.includes('Quota exceeded')) {
        return 'Daily database quota exceeded. Please try again tomorrow.';
      }
      return parsed.error;
    }
  } catch {
    // Not JSON-encoded FirestoreErrorInfo
  }
  return err.message || fallback;
}

export async function submitTrackRequest(input: SubmitTrackRequestInput): Promise<string> {
  const trackName = sanitizeText(input.trackName, TRACK_LIMITS.trackNameMax);
  const senderName = sanitizeText(input.senderName, TRACK_LIMITS.senderNameMax);

  if (trackName.length < TRACK_LIMITS.trackNameMin) {
    throw new Error('Please enter the Track Name (at least 2 characters).');
  }
  if (senderName.length < TRACK_LIMITS.senderNameMin) {
    throw new Error('Please enter your Name and Last Name (at least 2 characters).');
  }

  const spotifyRes = normalizeAndValidateHttpUrl(input.spotifyLink);
  if (!spotifyRes.ok) throw new Error(spotifyRes.error);

  const beatportRes = normalizeAndValidateHttpUrl(input.beatportLink);
  if (!beatportRes.ok) throw new Error(beatportRes.error);

  const soundCloudRes = normalizeAndValidateHttpUrl(input.soundCloudLink);
  if (!soundCloudRes.ok) throw new Error(soundCloudRes.error);

  const downloadRes = normalizeAndValidateHttpUrl(input.downloadLink);
  if (!downloadRes.ok) throw new Error(downloadRes.error);

  const spotifyLink = spotifyRes.value;
  const beatportLink = beatportRes.value;
  const soundCloudLink = soundCloudRes.value;
  const downloadLink = downloadRes.value;

  if (!spotifyLink && !beatportLink && !soundCloudLink && !downloadLink) {
    throw new Error(
      'Please include at least one link (Spotify, Beatport, SoundCloud, or Download).'
    );
  }

  const requestId = createSafeRequestId();
  const docPath = `${TRACK_REQUEST_COLLECTION}/${requestId}`;
  try {
    await setDoc(doc(db, TRACK_REQUEST_COLLECTION, requestId), {
      trackName,
      senderName,
      spotifyLink,
      beatportLink,
      soundCloudLink,
      downloadLink,
      status: 'new',
      createdAt: serverTimestamp()
    });
    return requestId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function listTrackRequestsForAdmin(): Promise<TrackRequestItem[]> {
  try {
    const q = query(
      collection(db, TRACK_REQUEST_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawCreated = data.createdAt;
      let createdAtIso = new Date().toISOString();
      if (rawCreated instanceof Timestamp) {
        createdAtIso = rawCreated.toDate().toISOString();
      } else if (typeof rawCreated === 'string') {
        createdAtIso = rawCreated;
      }
      const rawStatus = data.status;
      const status: TrackRequestStatus =
        rawStatus === 'reviewed' || rawStatus === 'in_crate' ? rawStatus : 'new';

      return {
        id: d.id,
        trackName: typeof data.trackName === 'string' ? data.trackName : 'Untitled Track',
        senderName: typeof data.senderName === 'string' ? data.senderName : 'Anonymous',
        spotifyLink: typeof data.spotifyLink === 'string' ? data.spotifyLink : '',
        beatportLink: typeof data.beatportLink === 'string' ? data.beatportLink : '',
        soundCloudLink:
          typeof data.soundCloudLink === 'string' ? data.soundCloudLink : '',
        downloadLink: typeof data.downloadLink === 'string' ? data.downloadLink : '',
        status,
        createdAt: createdAtIso
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, TRACK_REQUEST_COLLECTION);
  }
}

export async function updateTrackRequestStatusForAdmin(
  id: string,
  status: TrackRequestStatus
): Promise<void> {
  const docPath = `${TRACK_REQUEST_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, TRACK_REQUEST_COLLECTION, id), {
      status,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteTrackRequestForAdmin(id: string): Promise<void> {
  const docPath = `${TRACK_REQUEST_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, TRACK_REQUEST_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
