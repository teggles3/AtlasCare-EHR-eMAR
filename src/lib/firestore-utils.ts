import { auth, db, collection, doc, setDoc } from '../firebase';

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
  authInfo: any;
}

export async function logAuditEvent(
  action: 'create' | 'update' | 'delete' | 'get',
  collectionName: string,
  documentId: string,
  facilityId: string
) {
  try {
    const user = auth.currentUser;
    if (!user) return;

    const logRef = doc(collection(db, 'audit_logs'));
    await setDoc(logRef, {
      collection: collectionName,
      documentId,
      action,
      userId: user.uid,
      timestamp: new Date().toISOString(),
      facilityId
    });
  } catch (error) {
    console.error('Failed to log audit event:', error);
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
