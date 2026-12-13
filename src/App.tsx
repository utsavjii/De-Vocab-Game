import React, { useState, useEffect } from "react";
import { 
  Skull, Compass, Award, Trophy, BookOpen, 
  Settings, LogIn, Lock, HelpCircle, ArrowLeft, ShieldAlert,
  AlertTriangle, Copy, ExternalLink, Mail
} from "lucide-react";
import { PlayerStats, VocabularyWord, SoundEffectType } from "./types";
import { 
  loadPlayerProfileLocal, 
  savePlayerProfileLocal, 
  loadPlayerProfile, 
  savePlayerProfile, 
  isFirebaseActive, 
  auth,
  signInWithGooglePlus,
  checkIfAdmin,
  registerWithEmailAndPassword,
  loginWithEmailAndPassword
} from "./services/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { Lobby } from "./components/Lobby";
import { LevelSelector } from "./components/LevelSelector";
import { VocabGrimoire } from "./components/VocabGrimoire";
import { LeaderboardView } from "./components/LeaderboardView";
import { AchievementsView } from "./components/AchievementsView";
import { Arena } from "./components/Arena";
import { gameAudio } from "./services/sound";

function mergePlayerStats(local: PlayerStats, cloud: PlayerStats): PlayerStats {
  return {
    ...cloud,
    level: Math.max(local.level || 1, cloud.level || 1),
    xp: Math.max(local.xp || 0, cloud.xp || 0),
    score: Math.max(local.score || 0, cloud.score || 0),
    totalQuestions: Math.max(local.totalQuestions || 0, cloud.totalQuestions || 0),
    correctAnswers: Math.max(local.correctAnswers || 0, cloud.correctAnswers || 0),
    totalShots: Math.max(local.totalShots || 0, cloud.totalShots || 0),
    correctShots: Math.max(local.correctShots || 0, cloud.correctShots || 0),
    maxCombo: Math.max(local.maxCombo || 0, cloud.maxCombo || 0),
    playTime: Math.max(local.playTime || 0, cloud.playTime || 0),
    highScore: Math.max(local.highScore || 0, cloud.highScore || 0),
    masteredWords: Array.from(new Set([...(local.masteredWords || []), ...(cloud.masteredWords || [])])),
    unlockedCategories: Array.from(new Set([...(local.unlockedCategories || ["Colors", "Numbers"]), ...(cloud.unlockedCategories || ["Colors", "Numbers"])])),
    unlockedAchievements: Array.from(new Set([...(local.unlockedAchievements || []), ...(cloud.unlockedAchievements || [])])),
    reviewWords: { ...(local.reviewWords || {}), ...(cloud.reviewWords || {}) },
    customWords: Array.from(new Set([...(local.customWords || []), ...(cloud.customWords || [])])),
    isGuest: false
  };
}

export default function App() {
  const [view, setView] = useState<"LOBBY" | "PLAY" | "GRIMOIRE" | "LEADERBOARD" | "ACHIEVEMENTS" | "ARENA">("LOBBY");
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  
  // Custom arena configuration states
  const [targetLevelNumber, setTargetLevelNumber] = useState<number>(1);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [modalAuthError, setModalAuthError] = useState<string | null>(null);
  const [modalUnauthorizedDomain, setModalUnauthorizedDomain] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  // Email/Password states
  const [authTab, setAuthTab] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);

  // 1. Initial Profile Loading
  useEffect(() => {
    // Attempt connecting to active Firebase auth listener
    if (isFirebaseActive() && auth) {
      const unsubscribe = onAuthStateChanged(auth, async (user) => {
        if (user) {
          const isUserAdmin = await checkIfAdmin(user.uid);
          setIsAdmin(isUserAdmin);
          const cloudStats = await loadPlayerProfile(user.uid);
          if (cloudStats) {
            // Merging local guest stats into cloud stats so guest progress isn't lost!
            const local = loadPlayerProfileLocal();
            const merged = mergePlayerStats(local, cloudStats);
            setStats(merged);
            savePlayerProfileLocal(merged);
            await savePlayerProfile(user.uid, merged);
          } else {
            // New cloud account: seed from what they completed locally as Guest!
            const local = loadPlayerProfileLocal();
            const fresh: PlayerStats = {
              ...local,
              isGuest: false,
              username: user.displayName || user.email?.split("@")[0] || "Exorcist Scholar",
              uid: user.uid
            };
            setStats(fresh);
            savePlayerProfileLocal(fresh);
            await savePlayerProfile(user.uid, fresh);
          }
        } else {
          setIsAdmin(false);
          setStats(loadPlayerProfileLocal());
        }
      });
      return () => unsubscribe();
    } else {
      setStats(loadPlayerProfileLocal());
    }
  }, []);

  // Sync back local or cloud on profile change
  const updateStats = async (newStats: PlayerStats) => {
    setStats(newStats);
    savePlayerProfileLocal(newStats); // ALWAYS save to local storage as robust cache!
    if (!newStats.isGuest && newStats.uid) {
      await savePlayerProfile(newStats.uid, newStats);
    }
  };

  // Google SSO credentials call triggered inside Level Select locks
  const handleTriggerAuth = () => {
    gameAudio.playSound("thunder" as any);
    setIsAuthModalOpen(true);
  };

  const executeGoogleLogin = async () => {
    if (!isFirebaseActive()) {
      setPendingNotice("Firebase Credentials not yet established. Guest mode active.");
      setTimeout(() => setPendingNotice(null), 3000);
      return;
    }
    setModalAuthError(null);
    setModalUnauthorizedDomain(null);
    try {
      const u = await signInWithGooglePlus();
      if (u) {
        setIsAuthModalOpen(false);
        gameAudio.playSound("level_up" as any);
      }
    } catch (e: any) {
      const errorStr = String(e);
      if (
        e.code === "auth/popup-closed-by-user" || 
        e.code === "auth/cancelled-popup-request" || 
        errorStr.includes("closed-by-user") || 
        errorStr.includes("popup-closed-by-user") || 
        errorStr.includes("cancelled-popup-request")
      ) {
        console.warn("Popup Auth cancelled by user:", e);
      } else {
        console.error("Popup Auth failed:", e);
      }
      if (e.code === "auth/unauthorized-domain" || (e.message && e.message.includes("unauthorized-domain"))) {
        setModalUnauthorizedDomain(window.location.hostname);
      } else if (
        e.code === "auth/popup-closed-by-user" || 
        e.code === "auth/cancelled-popup-request" || 
        (e.message && (e.message.includes("closed-by-user") || e.message.includes("cancelled-popup-request")))
      ) {
        setModalAuthError("Popup closed or cancelled before completing sign-in.");
      } else {
        setModalAuthError(e.message || "Failed to establish secure connection.");
      }
    }
  };

  const executeEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseActive()) {
      setPendingNotice("Firebase Credentials not yet established. Guest mode active.");
      setTimeout(() => setPendingNotice(null), 3000);
      return;
    }
    if (!emailInput || !passwordInput) {
      setModalAuthError("Please fill in both email and password fields.");
      return;
    }
    if (passwordInput.length < 6) {
      setModalAuthError("Password must be at least 6 characters.");
      return;
    }

    setIsAuthSubmitting(true);
    setModalAuthError(null);
    setModalUnauthorizedDomain(null);
    gameAudio.playSound("click" as any);

    try {
      let u;
      if (authTab === "REGISTER") {
        u = await registerWithEmailAndPassword(emailInput, passwordInput);
      } else {
        u = await loginWithEmailAndPassword(emailInput, passwordInput);
      }

      if (u) {
        setIsAuthModalOpen(false);
        // Clear forms
        setEmailInput("");
        setPasswordInput("");
        gameAudio.playSound("level_up" as any);
      }
    } catch (e: any) {
      console.error("Email auth failed:", e);
      if (e.code === "auth/email-already-in-use") {
        setModalAuthError("This email address is already inscribed. Try logging in instead.");
      } else if (e.code === "auth/weak-password") {
        setModalAuthError("Your password is too weak. Inscribe at least 6 characters.");
      } else if (e.code === "auth/invalid-email") {
        setModalAuthError("The email address form is invalid.");
      } else if (e.code === "auth/user-not-found" || e.code === "auth/wrong-password" || e.code === "auth/invalid-credential") {
        setModalAuthError("Invalid credentials. Please verify your spell and try again.");
      } else {
        setModalAuthError(e.message || "Failed to establish secure connection.");
      }
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  // 2. Battle arena success reports
  const handleLevelComplete = async (updatedStats: PlayerStats, starsEarned: number) => {
    // Calculate and trigger newly emerged accomplishments!
    const newestRoundStats = {
      score: updatedStats.score - (stats?.score || 0),
      // Estimate max combo achieved during active arena run
      maxCombo: updatedStats.maxCombo,
      totalShots: updatedStats.totalShots - (stats?.totalShots || 0),
      correctShots: updatedStats.correctShots - (stats?.correctShots || 0),
      accuracy: updatedStats.totalShots > 0 ? Math.round((updatedStats.correctShots / updatedStats.totalShots) * 100) : 0,
      levelNumber: targetLevelNumber
    };

    const currentUnlocked = new Set(updatedStats.unlockedAchievements || []);
    const nextUnlocked = [...(updatedStats.unlockedAchievements || [])];
    let rewardedXp = 0;

    // 1. "first_blood": matched first hit
    if (!currentUnlocked.has("first_blood") && updatedStats.correctAnswers > 0) {
      nextUnlocked.push("first_blood");
      rewardedXp += 100;
    }

    // 2. "combo_king" : 8x combo
    if (!currentUnlocked.has("combo_king") && newestRoundStats.maxCombo >= 8) {
      nextUnlocked.push("combo_king");
      rewardedXp += 150;
    }

    // 3. "perfect_chant" : 100% precision on Level >= 3
    if (!currentUnlocked.has("perfect_chant") && newestRoundStats.levelNumber >= 3 && newestRoundStats.accuracy === 100) {
      nextUnlocked.push("perfect_chant");
      rewardedXp += 250;
    }

    // 4. "boss_slayer" : beat a boss lvl 16+
    if (!currentUnlocked.has("boss_slayer") && newestRoundStats.levelNumber >= 16) {
      nextUnlocked.push("boss_slayer");
      rewardedXp += 300;
    }

    // 5. "scholar_5" : mastered 5 lines
    if (!currentUnlocked.has("scholar_5") && updatedStats.masteredWords.length >= 5) {
      nextUnlocked.push("scholar_5");
      rewardedXp += 200;
    }

    // 6. "survivalist" : clear survival mode stage (levels 11-15)
    if (!currentUnlocked.has("survivalist") && newestRoundStats.levelNumber >= 11) {
      nextUnlocked.push("survivalist");
      rewardedXp += 350;
    }

    // 7. "shadow_lord" : pass final lvl 20 Shadow Realm
    if (!currentUnlocked.has("shadow_lord") && newestRoundStats.levelNumber === 20) {
      nextUnlocked.push("shadow_lord");
      gainedXpAwardAudio();
      nextUnlocked.push("shadow_lord");
      rewardedXp += 500;
    }

    // Form final updated packet
    const finalStats: PlayerStats = {
      ...updatedStats,
      unlockedAchievements: nextUnlocked,
      xp: updatedStats.xp + rewardedXp
    };

    if (rewardedXp > 0) {
      setPendingNotice(`Accomplishment Unlocked! +${rewardedXp} XP Issued.`);
      setTimeout(() => setPendingNotice(null), 5000);
    }

    await updateStats(finalStats);
    // Return back to play carousel
    setView("PLAY");
    gameAudio.playAmbient("ambient_lobby" as any);
  };

  const gainedXpAwardAudio = () => {
    gameAudio.playSound("level_up" as any);
  };

  const handleSelectLevelAndLaunch = (lvlNum: number) => {
    setTargetLevelNumber(lvlNum);
    setView("ARENA");
  };

  const handleLaunchReviewRun = (reviewWords: VocabularyWord[]) => {
    // Setup temporary custom arena loading only reviewWords:
    // Simply launch Level 1 (or current stats level) with reviewWords loaded
    setView("ARENA");
  };

  const handleGoLobby = () => {
    gameAudio.playSound("click" as any);
    setView("LOBBY");
    gameAudio.playAmbient("ambient_lobby" as any);
  };

  const handleTabSelect = (tab: "LOBBY" | "PLAY" | "GRIMOIRE" | "LEADERBOARD" | "ACHIEVEMENTS") => {
    gameAudio.playSound("click" as any);
    setView(tab);
    if (tab === "LOBBY") {
      gameAudio.playAmbient("ambient_lobby" as any);
    }
  };

  if (!stats) {
    // Spooky gothic baseline loading screen
    return (
      <div className="min-h-screen bg-[#020205] text-red-500 font-mono flex flex-col items-center justify-center space-y-3">
        <Skull className="w-12 h-12 animate-spin text-red-650" />
        <span className="text-xs uppercase tracking-widest leading-none">Establishing Spiritual Connection...</span>
      </div>
    );
  }

  // Draw full application structure
  return (
    <div className="min-h-screen bg-[#020205] text-neutral-200 font-sans flex flex-col min-w-[325px]">
      
      {/* Visual notification banner */}
      {pendingNotice && (
        <div className="fixed top-16 right-4 z-50 bg-emerald-950/95 border border-emerald-500 text-emerald-400 font-bold font-mono text-xs px-4 py-3 rounded-lg shadow-2xl animate-bounce">
          {pendingNotice}
        </div>
      )}

      {/* Navigation Sub-Header Bar (except in battle) */}
      {view !== "ARENA" && (
        <nav className="w-full bg-neutral-950 border-b border-red-950/40 px-4 py-3.5 z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span 
              onClick={handleGoLobby} 
              className="font-sans font-black text-sm text-red-100 tracking-tight uppercase select-none cursor-pointer flex items-center gap-1 hover:text-red-500 transition-colors"
            >
              <Skull className="w-5 h-5 text-red-600 animate-pulse fill-current" />
              Grimoire Exorcist
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            {[
              { id: "LOBBY", name: "Village Mall" },
              { id: "PLAY", name: "Play Map" },
              { id: "GRIMOIRE", name: "Grimoire Spellbook" },
              { id: "LEADERBOARD", name: "Scores Portfolio" },
              { id: "ACHIEVEMENTS", name: "Milestones" }
            ].map((tab) => (
              <button
                key={tab.id}
                id={`nav-${tab.id.toLowerCase()}`}
                onClick={() => handleTabSelect(tab.id as any)}
                className={`px-3 py-1.5 rounded font-mono text-[10.5px] font-bold tracking-wider uppercase transition-all cursor-pointer ${
                  view === tab.id 
                    ? "bg-red-950 text-red-200 border border-red-800"
                    : "text-neutral-500 hover:text-neutral-300"
                }`}
              >
                {tab.name}
              </button>
            ))}
          </div>
        </nav>
      )}

      {/* View router canvas content */}
      <main className="flex-1 w-full relative z-0">
        {view === "LOBBY" && (
          <Lobby
            stats={stats}
            onUpdateStats={updateStats}
            onSelectPlay={() => handleTabSelect("PLAY")}
            onSelectGrimoire={() => handleTabSelect("GRIMOIRE")}
            onSelectLeaderboard={() => handleTabSelect("LEADERBOARD")}
            onSelectAchievements={() => handleTabSelect("ACHIEVEMENTS")}
            onTriggerAuth={handleTriggerAuth}
          />
        )}

        {view === "PLAY" && (
          <LevelSelector
            stats={stats}
            onSelectLevel={handleSelectLevelAndLaunch}
            onTriggerAuth={handleTriggerAuth}
            className="py-12"
          />
        )}

        {view === "GRIMOIRE" && (
          <VocabGrimoire
            stats={stats}
            onUpdateStats={updateStats}
            onTriggerAuth={handleTriggerAuth}
            onLaunchReviewMode={() => handleSelectLevelAndLaunch(Math.min(stats.level, 2))}
            isAdmin={isAdmin}
            className="py-12"
          />
        )}

        {view === "LEADERBOARD" && (
          <LeaderboardView
            stats={stats}
            className="py-12"
          />
        )}

        {view === "ACHIEVEMENTS" && (
          <AchievementsView
            stats={stats}
            className="py-12"
          />
        )}

        {view === "ARENA" && (
          <Arena
            levelNumber={targetLevelNumber}
            stats={stats}
            onLevelComplete={handleLevelComplete}
            onExit={handleGoLobby}
          />
        )}
      </main>

      {/* 3. DEMONIC CREDENTIAL SYNCS AUTHENTICATION PROMPT MODAL */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-neutral-950 border border-red-950 p-6 rounded-xl text-center shadow-2xl relative space-y-4">
            <ShieldAlert className="w-10 h-10 text-red-600 mx-auto animate-pulse" />
            
            <div className="space-y-1">
              <h3 className="font-sans font-black text-base text-red-100 uppercase tracking-tight">
                Establish Soul Credentials
              </h3>
              <p className="text-[10.5px] text-neutral-400 font-sans leading-normal">
                Secure authenticated profile required starting from Level 4. Sync level records, XP rewards, stars earned, grimoire vocab reviews, and highscores securely across devices!
              </p>
            </div>

            {/* Tab switch between Login and Register */}
            <div className="grid grid-cols-2 gap-1 bg-neutral-900/80 p-1 rounded-lg border border-neutral-900">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("LOGIN");
                  setModalAuthError(null);
                  gameAudio.playSound("click" as any);
                }}
                className={`py-1.5 text-[10px] font-bold font-mono rounded transition-colors ${
                  authTab === "LOGIN"
                    ? "bg-red-950/80 text-red-200 border border-red-900"
                    : "text-neutral-500 hover:text-neutral-300"
                }`}
              >
                LOG IN
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("REGISTER");
                  setModalAuthError(null);
                  gameAudio.playSound("click" as any);
                }}
                className={`py-1.5 text-[10px] font-bold font-mono rounded transition-colors ${
                  authTab === "REGISTER"
                    ? "bg-red-950/80 text-red-200 border border-red-900"
                    : "text-neutral-500 hover:text-neutral-300"
                }`}
              >
                SIGN UP
              </button>
            </div>

            {modalAuthError && (
              <div className="text-[10px] font-mono text-center text-red-400 bg-red-950/30 border border-red-900/40 p-2 rounded">
                {modalAuthError}
              </div>
            )}

            {modalUnauthorizedDomain && (
              <div className="p-3 bg-neutral-900 border border-red-950 rounded-lg text-left space-y-3">
                <div className="flex items-center gap-1.5 text-red-400 font-sans font-bold text-xs">
                  <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                  RESTRICTED REALM DOMAIN
                </div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  Your Firebase gating rules must authorize this preview domain:
                </p>
                <div className="flex items-center justify-between gap-2 bg-neutral-950 px-2 py-1.5 rounded border border-neutral-800">
                  <code className="text-[10px] text-emerald-400 font-mono truncate select-all">{modalUnauthorizedDomain}</code>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(modalUnauthorizedDomain);
                      setCopiedDomain(true);
                      gameAudio.playSound("click" as any);
                      setTimeout(() => setCopiedDomain(false), 2000);
                    }}
                    className="px-2 py-0.5 bg-red-950/40 border border-red-900/50 rounded text-[9.5px] font-mono text-red-300 hover:text-white"
                  >
                    {copiedDomain ? "COPIED" : "COPY"}
                  </button>
                </div>
                <p className="text-[9.5px] text-neutral-500 leading-relaxed font-sans">
                  Go to <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-red-400 underline inline-flex items-center gap-0.5">Firebase Console <ExternalLink className="w-2.5 h-2.5" /></a> &gt; Auth &gt; Settings &gt; Authorized Domains and add this domain, then reload.
                </p>
              </div>
            )}

            {/* Email / Password Form */}
            <form onSubmit={executeEmailAuth} className="space-y-3 text-left">
              <div className="space-y-1">
                <label className="block text-[9px] font-mono text-neutral-400 uppercase tracking-wider">
                  Soul Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 w-4 h-4 text-neutral-500" />
                  <input
                    type="email"
                    required
                    placeholder="exorcist@realm.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-neutral-900 border border-neutral-850 focus:border-red-500 focus:ring-1 focus:ring-red-500 rounded text-xs text-neutral-200 font-mono outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[9px] font-mono text-neutral-400 uppercase tracking-wider">
                  Secret Incantation (Password)
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 w-4 h-4 text-neutral-500" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-neutral-900 border border-neutral-850 focus:border-red-500 focus:ring-1 focus:ring-red-500 rounded text-xs text-neutral-200 font-mono outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isAuthSubmitting}
                className="w-full py-2 bg-red-950 hover:bg-red-900 text-red-200 font-mono text-xs font-bold rounded border border-red-800 shadow hover:scale-[1.01] transition-transform flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {isAuthSubmitting
                  ? "TRANSMITTING SOUL..."
                  : authTab === "LOGIN"
                  ? "INSCRIBE SECRETS & LOG IN"
                  : "CREATE PROFILE & SIGN UP"}
              </button>
            </form>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-neutral-900"></div>
              <span className="flex-shrink mx-3 text-[9px] font-mono text-neutral-500 uppercase">OR CONNECT INSTANTLY</span>
              <div className="flex-grow border-t border-neutral-900"></div>
            </div>

            <div className="space-y-2">
              <button
                id="modal-btn-google-login"
                type="button"
                onClick={executeGoogleLogin}
                className="w-full py-2 bg-neutral-900 hover:bg-neutral-850 text-neutral-300 font-mono text-xs font-bold rounded border border-neutral-800 shadow-md hover:scale-[1.01] transition-transform flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <svg className="w-3.5 h-3.5 mr-1 text-neutral-400 fill-current" viewBox="0 0 24 24">
                  <path d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.136 4.114A5.99 5.99 0 018 12.5a5.99 5.99 0 015.99-6.015c1.633 0 3.126.653 4.22 1.71l3.155-3.155C19.332 3.11 16.827 2 13.99 2 8.47 2 4 6.47 4 12s4.47 10 9.99 10c5.77 0 9.99-4.052 9.99-10 0-.618-.07-1.215-.2-1.715H12.24z"/>
                </svg>
                CONNECT GOOGLE PROFILE
              </button>
              
              <button
                id="modal-btn-cancel-auth"
                type="button"
                onClick={() => {
                  gameAudio.playSound("click" as any);
                  setIsAuthModalOpen(false);
                  setModalAuthError(null);
                  setModalUnauthorizedDomain(null);
                }}
                className="w-full py-1.5 bg-transparent hover:bg-neutral-900/10 text-neutral-600 hover:text-neutral-500 font-mono text-[9.5px] rounded transition-colors cursor-pointer"
              >
                STAY LOCAL GUEST (MAX ZONE 3)
              </button>
            </div>

            <div className="text-[9px] font-mono text-neutral-600 pt-1 border-t border-neutral-900/30">
              GUEST ACCOUNTS SAVED ON DECAYING LOCAL CACHE ONLY.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
