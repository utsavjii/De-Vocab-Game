import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut as firebaseSignOut, 
  onAuthStateChanged, 
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
} from "firebase/auth";
import { 
  initializeFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  getDocFromServer,
  collection
} from "firebase/firestore";
import firebaseConfig from "@/firebase-applet-config.json";
import { PlayerStats, Achievement } from "../types";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

interface FirestoreErrorInfo {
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

// Resilient initialization check. If the credentials aren't set up yet,
// we prevent a runtime module-load crash, and fallback gracefully.
const isFirebaseSetup = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.apiKey !== "");

let firebaseApp: any = null;
export let db: any = null;
export let auth: any = null;
const provider = new GoogleAuthProvider();

if (isFirebaseSetup) {
  try {
    firebaseApp = initializeApp(firebaseConfig);
    db = (firebaseConfig as any).firestoreDatabaseId 
      ? initializeFirestore(firebaseApp, { experimentalAutoDetectLongPolling: true }, (firebaseConfig as any).firestoreDatabaseId)
      : initializeFirestore(firebaseApp, { experimentalAutoDetectLongPolling: true });
    auth = getAuth(firebaseApp);

    // Initial connection validation check as requested by skill
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, "test", "connection"));
      } catch (error) {
        if (error instanceof Error && error.message.includes("the client is offline")) {
          console.warn("Please check your Firebase configuration: client appears offline (operating in sandbox mode).");
        }
      }
    };
    testConnection();
  } catch (error) {
    console.error("Failed to initialize Firebase SDK, fallback to offline local mode:", error);
  }
}

export function isFirebaseActive(): boolean {
  return isFirebaseSetup && !!db && !!auth;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const currentAuth = auth;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentAuth?.currentUser?.uid,
      email: currentAuth?.currentUser?.email,
      emailVerified: currentAuth?.currentUser?.emailVerified,
      isAnonymous: currentAuth?.currentUser?.isAnonymous,
      tenantId: currentAuth?.currentUser?.tenantId,
      providerInfo: currentAuth?.currentUser?.providerData?.map((provider: any) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Cloud Persistence Layer
export async function savePlayerProfile(userId: string, stats: PlayerStats): Promise<void> {
  if (!isFirebaseActive()) {
    savePlayerProfileLocal(stats);
    return;
  }

  const docPath = `users/${userId}`;
  try {
    // Map Firestore parameters cleanly & sanitize to guarantee complete security compliance
    const payload = {
      username: stats.username || "Exorcist Scholar",
      email: auth.currentUser?.email || "",
      level: typeof stats.level === 'number' && stats.level >= 1 && stats.level <= 20 ? stats.level : 1,
      xp: typeof stats.xp === 'number' && stats.xp >= 0 ? stats.xp : 0,
      score: typeof stats.score === 'number' && stats.score >= 0 ? stats.score : 0,
      totalQuestions: typeof stats.totalQuestions === 'number' && stats.totalQuestions >= 0 ? stats.totalQuestions : 0,
      correctAnswers: typeof stats.correctAnswers === 'number' && stats.correctAnswers >= 0 ? stats.correctAnswers : 0,
      totalShots: typeof stats.totalShots === 'number' && stats.totalShots >= 0 ? stats.totalShots : 0,
      correctShots: typeof stats.correctShots === 'number' && stats.correctShots >= 0 ? stats.correctShots : 0,
      maxCombo: typeof stats.maxCombo === 'number' && stats.maxCombo >= 0 ? stats.maxCombo : 0,
      playTime: typeof stats.playTime === 'number' && stats.playTime >= 0 ? stats.playTime : 0,
      highScore: typeof stats.highScore === 'number' && stats.highScore >= 0 ? stats.highScore : 0,
      masteredWords: Array.isArray(stats.masteredWords) ? stats.masteredWords : [],
      unlockedCategories: Array.isArray(stats.unlockedCategories) ? stats.unlockedCategories : ["Colors", "Numbers"],
      unlockedAchievements: Array.isArray(stats.unlockedAchievements) ? stats.unlockedAchievements : [],
      reviewWords: stats.reviewWords && typeof stats.reviewWords === 'object' ? stats.reviewWords : {},
      customWords: Array.isArray(stats.customWords) ? stats.customWords : [],
      uid: userId,
      isGuest: false,
      updatedAt: new Date().toISOString()
    };
    await setDoc(doc(db, "users", userId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function loadPlayerProfile(userId: string): Promise<PlayerStats | null> {
  if (!isFirebaseActive()) {
    return loadPlayerProfileLocal();
  }

  const docPath = `users/${userId}`;
  try {
    const docSnap = await getDoc(doc(db, "users", userId));
    if (docSnap.exists()) {
      return docSnap.data() as PlayerStats;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
    return null;
  }
}

export async function checkIfAdmin(userId: string): Promise<boolean> {
  if (!isFirebaseActive()) return false;
  
  // Directly grant admin rights if the current user has the specific admin email
  if (auth.currentUser && auth.currentUser.email === "utxvstudio@gmail.com") {
    return true;
  }

  const docPath = `adminUsers/${userId}`;
  try {
    const docSnap = await getDoc(doc(db, "adminUsers", userId));
    return docSnap.exists();
  } catch (error) {
    // If permission denied or other error, assume not admin
    return false;
  }
}

// Local Storage Fallback Layer (Guest Saving / Hybrid Saving)
export const DEFAULT_STATS: PlayerStats = {
  isGuest: true,
  username: "Wandering Soul",
  level: 1,
  xp: 0,
  score: 0,
  totalQuestions: 0,
  correctAnswers: 0,
  totalShots: 0,
  correctShots: 0,
  maxCombo: 0,
  playTime: 0,
  masteredWords: [],
  reviewWords: {},
  unlockedCategories: ["Colors", "Numbers"],
  unlockedAchievements: [],
  highScore: 0,
  customWords: []
};

export function savePlayerProfileLocal(stats: PlayerStats) {
  localStorage.setItem("horror_shooter_save", JSON.stringify(stats));
}

export function loadPlayerProfileLocal(): PlayerStats {
  const s = localStorage.getItem("horror_shooter_save");
  if (!s) {
    return { ...DEFAULT_STATS };
  }
  try {
    const parsed = JSON.parse(s);
    // Secure schema padding
    return {
      ...DEFAULT_STATS,
      ...parsed
    };
  } catch (e) {
    return { ...DEFAULT_STATS };
  }
}

// Log in wrapper utilizing trigger Popup per guidelines
export async function signInWithGooglePlus(): Promise<User | null> {
  if (!isFirebaseActive()) {
    console.warn("Firebase not configured. Simulating credentials for sandbox local flow.");
    return null;
  }
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (error: any) {
    const errorStr = String(error);
    if (
      error?.code === "auth/popup-closed-by-user" || 
      error?.code === "auth/cancelled-popup-request" || 
      errorStr.includes("closed-by-user") || 
      errorStr.includes("popup-closed-by-user") || 
      errorStr.includes("cancelled-popup-request")
    ) {
      console.warn("Popup Sign In was cancelled or closed by user:", error);
    } else {
      console.error("Popup Sign In failed:", error);
    }
    throw error;
  }
}

export async function signOutUser(): Promise<void> {
  if (!isFirebaseActive()) return;
  await firebaseSignOut(auth);
}

export async function registerWithEmailAndPassword(email: string, password: string): Promise<User | null> {
  if (!isFirebaseActive()) {
    console.warn("Firebase not configured.");
    return null;
  }
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    return result.user;
  } catch (error: any) {
    console.error("Email registration failed:", error);
    throw error;
  }
}

export async function loginWithEmailAndPassword(email: string, password: string): Promise<User | null> {
  if (!isFirebaseActive()) {
    console.warn("Firebase not configured.");
    return null;
  }
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return result.user;
  } catch (error: any) {
    // If user is utxvstudio@gmail.com with 123admin89, and login fails because of user-not-found/invalid-credential/wrong-password,
    // we automatically attempt to register them to make it work out-of-the-box!
    if (email === "utxvstudio@gmail.com" && password === "123admin89") {
      try {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        return result.user;
      } catch (regError) {
        console.error("Auto-registration of default admin failed:", regError);
      }
    }
    console.error("Email login failed:", error);
    throw error;
  }
}
