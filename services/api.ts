import { Report, User, UserRole, PastorData } from '../types.ts';
import { firebaseConfig } from '../firebaseConfig.ts';

// Tell TypeScript that window has a firebase property of type 'any'.
// This is a common approach when a library is loaded via a script tag instead of an import.
declare global {
    interface Window {
        firebase: any;
    }
}

// Declare the firebase namespace to resolve type errors for Firestore Query.
declare namespace firebase {
    namespace firestore {
        type Query = any;
    }
}

// --- FIREBASE INITIALIZATION ---
// This ensures Firebase is initialized only once.
if (!window.firebase.apps.length) {
  window.firebase.initializeApp(firebaseConfig);
}

const auth = window.firebase.auth();
const db = window.firebase.firestore();
const functions = window.firebase.functions();

// --- Secondary Firebase App for User Creation ---
// We create a secondary app instance to handle creating new users
// without signing out the current admin user.
let secondaryAuth: any = null;
try {
    const secondaryApp = window.firebase.initializeApp(firebaseConfig, 'secondary');
    secondaryAuth = secondaryApp.auth();
} catch (error: any) {
    if (error.code === 'app/duplicate-app') {
        secondaryAuth = window.firebase.app('secondary').auth();
    } else {
        console.error("Error initializing secondary Firebase app", error);
    }
}

// Disable persistence to get clearer permission errors instead of offline timeout errors.
// This must be done before any other Firestore operations.
try {
  db.settings({ persistence: false });
} catch (error: any) {
  if (error.code !== 'failed-precondition') {
      console.error("Error setting firestore persistence", error);
  }
  // This error can happen with hot-reloading, it's generally safe to ignore.
}


// --- API FUNCTIONS ---

export const api = {
  // --- AUTH ---
  login: async (email: string, pass: string): Promise<User> => {
    const userCredential = await auth.signInWithEmailAndPassword(email, pass);
    if (!userCredential.user) {
      throw new Error("Erreur d'authentification.");
    }
    const userDoc = await db.collection('users').doc(userCredential.user.uid).get();
    if (!userDoc.exists) {
      throw new Error("Aucun profil utilisateur trouvé pour cet identifiant.");
    }
    return { uid: userDoc.id, ...userDoc.data() } as User;
  },
  
  onAuthStateChanged: (callback: (user: User | null) => void): (() => void) => {
    return auth.onAuthStateChanged(async (user: any) => {
      if (user) {
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (userDoc.exists) {
          callback({ uid: userDoc.id, ...userDoc.data() } as User);
        } else {
          callback(null);
        }
      } else {
        callback(null);
      }
    });
  },

  logout: (): Promise<void> => {
    return auth.signOut();
  },

  resetPassword: (email: string): Promise<void> => {
    return auth.sendPasswordResetEmail(email);
  },

  // --- REPORTS ---
  submitReport: async (reportData: Omit<Report, 'id' | 'submittedAt'>): Promise<Report> => {
    const reportWithTimestamp = {
      ...reportData,
      submittedAt: new Date().toISOString(),
    };
    const docRef = await db.collection('reports').add(reportWithTimestamp);
    return { ...reportWithTimestamp, id: docRef.id };
  },

  getReports: async (user: User, dateRange: { start: string; end: string }): Promise<Report[]> => {
    let query: firebase.firestore.Query = db.collection('reports');
    
    if (user.role === UserRole.REGIONAL_PASTOR && user.region) {
      query = query.where('region', '==', user.region);
    }
    
    // Server-side filtering by date.
    // NOTE: This query may require a composite index in Firestore.
    // If you get a "FAILED_PRECONDITION" error, the console will provide a link to create it.
    // The index would typically be on (region ASC, cellDate DESC).
    query = query.where('cellDate', '>=', dateRange.start);
    query = query.where('cellDate', '<=', dateRange.end);
    
    const snapshot = await query.orderBy('cellDate', 'desc').get();
    return snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() } as Report));
  },
  
  deleteReport: async (reportId: string): Promise<void> => {
    await db.collection('reports').doc(reportId).delete();
  },

  // --- PASTOR MANAGEMENT (National Coordinator only) ---
  getPastors: async (): Promise<User[]> => {
      const snapshot = await db.collection('users')
        .where('role', '==', UserRole.REGIONAL_PASTOR)
        .get();
      return snapshot.docs.map((doc: any) => ({ uid: doc.id, ...doc.data() } as User));
  },

  addPastor: async (pastorData: PastorData): Promise<User> => {
    // This client-side implementation is a fallback for when the 'addPastor' Cloud Function is not deployed.
    // It creates the user in Firebase Auth and then creates their profile in Firestore.
    // For this to work, Firestore security rules must allow the logged-in admin to write to the 'users' collection.
    if (!pastorData.password) {
      throw new Error("Le mot de passe est requis pour créer un pasteur.");
    }
    
    try {
        // First, try the recommended Cloud Function method
        const addPastorFunction = functions.httpsCallable('addPastor');
        const result = await addPastorFunction(pastorData);
        return result.data as User;
    } catch (error: any) {
        // If the Cloud Function fails (e.g., not deployed), fall back to client-side creation.
        console.warn("Cloud function 'addPastor' failed. Falling back to client-side method.", error.message);

        if (!secondaryAuth) {
          throw new Error("L'initialisation de l'authentification secondaire a échoué. Impossible de créer un utilisateur.");
        }

        // 1. Create the user in Firebase Auth using the secondary app instance.
        const userCredential = await secondaryAuth.createUserWithEmailAndPassword(pastorData.email, pastorData.password);
        const newUser = userCredential.user;

        if (!newUser) {
          throw new Error("La création de l'utilisateur dans Firebase Auth a échoué.");
        }
        
        // 2. Sign out the new user from the secondary app instance to not affect the admin's session.
        await secondaryAuth.signOut();

        // 3. Create the user profile document in Firestore using the admin's credentials.
        const userData: Omit<User, 'uid'> = {
          email: pastorData.email,
          name: pastorData.name,
          role: UserRole.REGIONAL_PASTOR,
          region: pastorData.region,
        };
        
        await db.collection('users').doc(newUser.uid).set(userData);

        // 4. Return the complete new user object.
        return {
          uid: newUser.uid,
          ...userData,
        };
    }
  },

  updatePastor: async (uid: string, pastorData: Partial<PastorData>): Promise<User> => {
    const pastorRef = db.collection('users').doc(uid);
    // We don't update password here
    const { password, ...dataToUpdate } = pastorData;
    await pastorRef.update(dataToUpdate);
    const updatedDoc = await pastorRef.get();
    return { uid: updatedDoc.id, ...updatedDoc.data() } as User;
  },

  deletePastor: async (uid: string): Promise<void> => {
    // The ideal way to delete a pastor is with a Cloud Function that deletes
    // both the Firebase Auth user and their Firestore document.
    // We attempt to call it first, and if it fails, we fall back to deleting
    // only the Firestore document.
    try {
        const deletePastorFunction = functions.httpsCallable('deletePastor');
        await deletePastorFunction({ uid });
    } catch (error: any) {
        console.warn("Cloud function 'deletePastor' failed. Falling back to deleting only the Firestore document.", error.message);
        // This fallback will leave an orphaned user in Firebase Authentication,
        // but they will be removed from the application's user interface.
        await db.collection('users').doc(uid).delete();
    }
  }
};