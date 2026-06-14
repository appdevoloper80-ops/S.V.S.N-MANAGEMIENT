import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDocs, collection, query, where, Timestamp } from 'firebase/firestore';

interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE';
  class: string;
  section: string;
  branch: string;
  markedBy: string;
  updatedAt: string;
}

// Global state to store whether Firestore is connected with real credentials
let isFirestoreReal = false;
let dbInstance: any = null;

// Initialize Firestore lazily depending on whether configuration exists
export function getFirestoreDb() {
  if (dbInstance) return dbInstance;

  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;

  if (apiKey && projectId) {
    try {
      const config = {
        apiKey,
        authDomain: `${projectId}.firebaseapp.com`,
        projectId,
        storageBucket: `${projectId}.appspot.com`,
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1234567890",
        appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1234567890:web:12abc34def56",
        firestoreDatabaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID || undefined
      };
      const app = getApps().length === 0 ? initializeApp(config) : getApp();
      dbInstance = getFirestore(app);
      isFirestoreReal = true;
      console.log("Firebase Firestore Client SDK Initialized successfully with custom credentials.");
    } catch (e) {
      console.warn("Could not load Firebase. Initializing placeholder instance.", e);
    }
  }

  // If no credentials found or failed, we return null so callers fallback to direct local/server-state mode
  return dbInstance;
}

/**
 * Returns if real active connection to Firestore is established
 */
export function isFirestoreActive(): boolean {
  getFirestoreDb();
  return isFirestoreReal && dbInstance !== null;
}

/**
 * Sync single or batch attendance records to Firestore
 */
export async function syncAttendanceToFirestore(records: AttendanceRecord[]): Promise<boolean> {
  const db = getFirestoreDb();
  if (!db || !isFirestoreReal) {
    return false;
  }

  try {
    for (const record of records) {
      // Document ID: date + studentId is unique and deterministic, preventing duplicates
      const targetDocId = `${record.date}_${record.studentId}`;
      const docRef = doc(db, 'attendance', targetDocId);
      
      await setDoc(docRef, {
        studentId: record.studentId,
        date: record.date,
        status: record.status,
        class: record.class,
        section: record.section,
        branch: record.branch,
        markedBy: record.markedBy,
        updatedAt: Timestamp.fromDate(new Date(record.updatedAt))
      }, { merge: true });
    }
    return true;
  } catch (error) {
    console.warn("Firestore sync operation failed:", error);
    return false;
  }
}

/**
 * Load attendance records from Firestore filtered by date, class, section, and branch
 */
export async function loadAttendanceFromFirestore(date: string, className: string, section: string, branch: string): Promise<Record<string, 'PRESENT' | 'ABSENT' | 'LATE'>> {
  const db = getFirestoreDb();
  if (!db || !isFirestoreReal) {
    return {};
  }

  try {
    const q = query(
      collection(db, 'attendance'),
      where('date', '==', date),
      where('class', '==', className),
      where('section', '==', section),
      where('branch', '==', branch)
    );

    const snapshot = await getDocs(q);
    const result: Record<string, 'PRESENT' | 'ABSENT' | 'LATE'> = {};
    
    snapshot.forEach(docSnap => {
      const data = docSnap.data();
      if (data.studentId && data.status) {
        result[data.studentId] = data.status;
      }
    });

    return result;
  } catch (error) {
    console.warn("Could not query attendance records from Firestore. Returning empty logs.", error);
    return {};
  }
}
