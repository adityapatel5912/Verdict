// IndexedDB utility for Verdict — stores decisions, file blobs, and audit snapshots locally
import { openDB, type IDBPDatabase } from 'idb';
import type { DecisionState } from '../types';

const DB_NAME = 'verdict_db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('decisions')) {
          db.createObjectStore('decisions', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('evidence_blobs')) {
          db.createObjectStore('evidence_blobs', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('snapshots')) {
          const snapshotStore = db.createObjectStore('snapshots', { keyPath: 'id' });
          snapshotStore.createIndex('by_decision', 'decision_id');
        }
      },
    });
  }
  return dbPromise;
}

export interface StoredDecisionRecord {
  id: string;
  question: string;
  state: DecisionState;
  updated_at: number;
  hash: string;
}

export interface StoredBlobRecord {
  id: string;
  decision_id: string;
  filename: string;
  type: string;
  blob: Blob;
  size: number;
  uploaded_at: number;
}

export async function saveDecisionLocal(decision: StoredDecisionRecord): Promise<void> {
  try {
    const db = await getDB();
    await db.put('decisions', decision);
  } catch (err) {
    console.warn('Failed to save decision to IndexedDB:', err);
  }
}

export async function loadDecisionLocal(id: string): Promise<StoredDecisionRecord | undefined> {
  try {
    const db = await getDB();
    return await db.get('decisions', id);
  } catch (err) {
    console.warn('Failed to load decision from IndexedDB:', err);
    return undefined;
  }
}

export async function listDecisionsLocal(): Promise<StoredDecisionRecord[]> {
  try {
    const db = await getDB();
    return await db.getAll('decisions');
  } catch (err) {
    console.warn('Failed to list decisions from IndexedDB:', err);
    return [];
  }
}

export async function deleteDecisionLocal(id: string): Promise<void> {
  try {
    const db = await getDB();
    await db.delete('decisions', id);
  } catch (err) {
    console.warn('Failed to delete decision from IndexedDB:', err);
  }
}

export async function saveFileBlob(blobRecord: StoredBlobRecord): Promise<void> {
  try {
    const db = await getDB();
    await db.put('evidence_blobs', blobRecord);
  } catch (err) {
    console.warn('Failed to save file blob to IndexedDB:', err);
  }
}

export async function getFileBlobs(decisionId: string): Promise<StoredBlobRecord[]> {
  try {
    const db = await getDB();
    const all = await db.getAll('evidence_blobs');
    return all.filter((b) => b.decision_id === decisionId);
  } catch (err) {
    console.warn('Failed to get file blobs from IndexedDB:', err);
    return [];
  }
}
