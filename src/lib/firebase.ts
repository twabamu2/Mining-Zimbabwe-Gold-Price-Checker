import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { GoldFlyerRecord, PriceAlert, ThemeMode, WeightUnit } from '../types/gold';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'nyashasungiso@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function isBootstrappedAdmin(user: User | null): boolean {
  if (!user?.email) return false;
  return (
    user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
    user.emailVerified === true
  );
}

export async function resolveIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isBootstrappedAdmin(user)) return true;

  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    // Non-admins querying their own /admins/{uid} get allow get: if isOwner(adminId);
    // only throw structured error on unexpected failures.
    if (error instanceof Error && !error.message.includes('permission')) {
      console.warn('Admin check warning:', error.message);
    } else if (error instanceof Error && error.message.includes('permission')) {
      handleFirestoreError(error, OperationType.GET, adminPath);
    }
    return false;
  }
}

export async function ensureUserProfile(
  user: User,
  preferredUnit: WeightUnit,
  preferredTheme: ThemeMode
): Promise<{ preferredUnit?: WeightUnit; preferredTheme?: ThemeMode }> {
  const userRef = doc(db, 'users', user.uid);
  const userPath = `users/${user.uid}`;
  try {
    const snap = await getDoc(userRef);
    const displayName = (user.displayName || '').trim().slice(0, 120);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        ...(displayName ? { displayName } : {}),
        preferredUnit,
        preferredTheme,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { preferredUnit, preferredTheme };
    }
    const data = snap.data();
    return {
      preferredUnit:
        data.preferredUnit === 'ounce' || data.preferredUnit === 'gram'
          ? data.preferredUnit
          : undefined,
      preferredTheme:
        data.preferredTheme === 'light' || data.preferredTheme === 'dark'
          ? data.preferredTheme
          : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateUserPreferences(
  uid: string,
  prefs: { preferredUnit?: WeightUnit; preferredTheme?: ThemeMode }
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...(prefs.preferredUnit ? { preferredUnit: prefs.preferredUnit } : {}),
      ...(prefs.preferredTheme ? { preferredTheme: prefs.preferredTheme } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function fetchPublishedFlyers(): Promise<GoldFlyerRecord[]> {
  const path = 'flyers';
  try {
    const q = query(
      collection(db, path),
      where('published', '==', true),
      limit(365)
    );
    const snap = await getDocs(q);
    const records: GoldFlyerRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (typeof data.date === 'string' && Array.isArray(data.items)) {
        records.push({
          date: data.date,
          currency: typeof data.currency === 'string' ? data.currency : 'USD',
          items: data.items
            .filter(
              (item: { category?: unknown; pricePerGram?: unknown }) =>
                typeof item?.category === 'string' &&
                typeof item?.pricePerGram === 'number'
            )
            .map((item: { category: string; pricePerGram: number; lowConfidence?: boolean }) => ({
              category: item.category,
              pricePerGram: Number(item.pricePerGram),
              ...(typeof item.lowConfidence === 'boolean'
                ? { lowConfidence: item.lowConfidence }
                : {}),
            })),
          notes: typeof data.notes === 'string' ? data.notes : '',
          source:
            data.source === 'demo' || data.source === 'manual' ? data.source : 'scanned',
          updatedAt: timestampToIso(data.updatedAt),
        });
      }
    });
    return records.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribePublishedFlyers(
  onUpdate: (records: GoldFlyerRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'flyers';
  const q = query(
    collection(db, path),
    where('published', '==', true),
    limit(365)
  );
  return onSnapshot(
    q,
    (snap) => {
      const records: GoldFlyerRecord[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        if (typeof data.date === 'string' && Array.isArray(data.items)) {
          records.push({
            date: data.date,
            currency: typeof data.currency === 'string' ? data.currency : 'USD',
            items: data.items
              .filter(
                (item: { category?: unknown; pricePerGram?: unknown }) =>
                  typeof item?.category === 'string' &&
                  typeof item?.pricePerGram === 'number'
              )
              .map((item: { category: string; pricePerGram: number; lowConfidence?: boolean }) => ({
                category: item.category,
                pricePerGram: Number(item.pricePerGram),
                ...(typeof item.lowConfidence === 'boolean'
                  ? { lowConfidence: item.lowConfidence }
                  : {}),
              })),
            notes: typeof data.notes === 'string' ? data.notes : '',
            source:
              data.source === 'demo' || data.source === 'manual'
                ? data.source
                : 'scanned',
            updatedAt: timestampToIso(data.updatedAt),
          });
        }
      });
      onUpdate(records.sort((a, b) => b.date.localeCompare(a.date)));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function migrateLocalUpdatesToFirestore(
  existingFirestoreFlyers: GoldFlyerRecord[],
  uid: string
): Promise<boolean> {
  try {
    const raw = localStorage.getItem('mz_gold_desk_flyers_v1');
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Record<string, GoldFlyerRecord>;
    const localRealUpdates = Object.values(parsed).filter(
      (f) => f && f.source !== 'demo' && Array.isArray(f.items) && f.items.length > 0
    );
    if (localRealUpdates.length === 0) return false;

    const existingMap = new Map(existingFirestoreFlyers.map((f) => [f.date, f]));
    let migratedAny = false;

    for (const localFlyer of localRealUpdates.slice(0, 10)) {
      const remote = existingMap.get(localFlyer.date);
      if (!remote || remote.source === 'demo') {
        await saveFlyerToFirestore(localFlyer, uid);
        migratedAny = true;
      }
    }
    return migratedAny;
  } catch {
    return false;
  }
}

export async function saveFlyerToFirestore(
  record: GoldFlyerRecord,
  uid: string
): Promise<void> {
  const path = `flyers/${record.date}`;
  const flyerRef = doc(db, 'flyers', record.date);

  const sanitizedItems = record.items.slice(0, 25).map((item) => ({
    category: item.category.trim().slice(0, 32),
    pricePerGram: Number(item.pricePerGram.toFixed(2)),
    ...(typeof item.lowConfidence === 'boolean'
      ? { lowConfidence: item.lowConfidence }
      : {}),
  }));

  try {
    const existingSnap = await getDoc(flyerRef);
    if (existingSnap.exists()) {
      await updateDoc(flyerRef, {
        currency: (record.currency || 'USD').trim().slice(0, 12),
        items: sanitizedItems,
        notes: (record.notes || '').trim().slice(0, 2000),
        source: record.source,
        published: true,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(flyerRef, {
        date: record.date,
        currency: (record.currency || 'USD').trim().slice(0, 12),
        items: sanitizedItems,
        notes: (record.notes || '').trim().slice(0, 2000),
        source: record.source,
        published: true,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFlyerFromFirestore(date: string): Promise<void> {
  const path = `flyers/${date}`;
  try {
    await deleteDoc(doc(db, 'flyers', date));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDemoFlyersToFirestore(
  demoFlyers: GoldFlyerRecord[],
  uid: string
): Promise<void> {
  const batch = writeBatch(db);
  const capped = demoFlyers.slice(0, 10);
  try {
    for (const record of capped) {
      const ref = doc(db, 'flyers', record.date);
      batch.set(ref, {
        date: record.date,
        currency: record.currency.slice(0, 12),
        items: record.items.slice(0, 25).map((item) => ({
          category: item.category.slice(0, 32),
          pricePerGram: Number(item.pricePerGram.toFixed(2)),
        })),
        notes: record.notes.slice(0, 2000),
        source: 'demo',
        published: true,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'flyers');
  }
}

export async function clearDemoFlyersInFirestore(
  flyers: GoldFlyerRecord[]
): Promise<void> {
  const demoDocs = flyers.filter((f) => f.source === 'demo');
  if (demoDocs.length === 0) return;
  const batch = writeBatch(db);
  try {
    for (const record of demoDocs) {
      batch.delete(doc(db, 'flyers', record.date));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'flyers');
  }
}

export async function fetchUserAlerts(uid: string): Promise<PriceAlert[]> {
  const path = `users/${uid}/alerts`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const list: PriceAlert[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (typeof data.id === 'string' && typeof data.category === 'string') {
        list.push({
          id: data.id,
          category: data.category,
          condition:
            data.condition === 'below' || data.condition === 'change_pct'
              ? data.condition
              : 'above',
          threshold: Number(data.threshold || 0),
          enabled: Boolean(data.enabled),
          createdAt: timestampToIso(data.createdAt),
          ...(typeof data.lastTriggeredAt === 'string'
            ? { lastTriggeredAt: data.lastTriggeredAt }
            : {}),
        });
      }
    });
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserAlertToFirestore(
  uid: string,
  alert: PriceAlert
): Promise<void> {
  const safeId = alert.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/alerts/${safeId}`;
  const ref = doc(db, 'users', uid, 'alerts', safeId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        category: alert.category.slice(0, 32),
        condition: alert.condition,
        threshold: Number(alert.threshold),
        enabled: alert.enabled,
        ...(alert.lastTriggeredAt
          ? { lastTriggeredAt: alert.lastTriggeredAt.slice(0, 40) }
          : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        category: alert.category.slice(0, 32),
        condition: alert.condition,
        threshold: Number(alert.threshold),
        enabled: alert.enabled,
        ...(alert.lastTriggeredAt
          ? { lastTriggeredAt: alert.lastTriggeredAt.slice(0, 40) }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserAlertFromFirestore(
  uid: string,
  alertId: string
): Promise<void> {
  const safeId = alertId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${uid}/alerts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'alerts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
