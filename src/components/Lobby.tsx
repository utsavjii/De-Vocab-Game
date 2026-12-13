import React, { useEffect, useRef, useState } from "react";
import { 
  Flame, Skull, Volume2, User, Key, KeyRound, 
  Settings, LogIn, LogOut, CheckCircle, HelpCircle, ChevronRight, Play,
  AlertTriangle, Copy, ExternalLink, X
} from "lucide-react";
import { PlayerStats, VocabularyWord } from "../types";
import { signInWithGooglePlus, signOutUser, isFirebaseActive } from "../services/firebase";
import { SoundSettings } from "./SoundSettings";
import { gameAudio } from "../services/sound";
import { VOCABULARY_DATABASE } from "../data/vocabulary";

interface LobbyProps {
  stats: PlayerStats;
  onUpdateStats: (newStats: PlayerStats) => void;
  onSelectPlay: () => void;
  onSelectGrimoire: () => void;
  onSelectLeaderboard: () => void;
  onSelectAchievements: () => void;
  onTriggerAuth?: () => void;
}

export const Lobby: React.FC<LobbyProps> = ({
  stats,
  onUpdateStats,
  onSelectPlay,
  onSelectGrimoire,
  onSelectLeaderboard,
  onSelectAchievements,
  onTriggerAuth
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [unauthorizedDomainError, setUnauthorizedDomainError] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  // Animated canvas floating sparks in background
  useEffect(() => {
    // Play menu atmospheric loop
    gameAudio.playAmbient("ambient_lobby" as any);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    const particles: any[] = [];
    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    // Seed floating embers
    for (let i = 0; i < 45; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height + canvas.height,
        vx: Math.random() * 0.8 - 0.4,
        vy: -(Math.random() * 1.2 + 0.3),
        size: Math.random() * 3.5 + 1.2,
        alpha: Math.random() * 0.6 + 0.2,
        color: Math.random() < 0.35 ? "rgba(16, 185, 129," : "rgba(153, 27, 27," // green vs red spooky embers
      });
    }

    const drawsparks = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // dark gradient bottom glow
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, "rgba(2, 2, 4, 0.98)");
      grad.addColorStop(1, "rgba(18, 11, 28, 0.98)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      particles.forEach(p => {
        p.y += p.vy;
        p.x += p.vx;
        if (p.y < -10) {
          p.y = canvas.height + 10;
          p.x = Math.random() * canvas.width;
        }

        ctx.fillStyle = `${p.color} ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      animId = requestAnimationFrame(drawsparks);
    };
    drawsparks();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resizeCanvas);
    };
  }, []);

  const handleSignIn = async () => {
    gameAudio.playSound("click" as any);
    if (onTriggerAuth) {
      onTriggerAuth();
      return;
    }

    if (!isFirebaseActive()) {
      setAuthMsg("Firebase not connected dynamically. Running sandbox fallback browser-save.");
      setTimeout(() => setAuthMsg(null), 4000);
      return;
    }

    setIsSyncing(true);
    setAuthMsg(null);
    try {
      const u = await signInWithGooglePlus();
      if (u) {
        // Sync local stats to cloud!
        const cloudStats: PlayerStats = {
          ...stats,
          isGuest: false,
          username: u.displayName || u.email?.split("@")[0] || "Exorcist Scholar",
          uid: u.uid
        };
        onUpdateStats(cloudStats);
        setAuthMsg(`Exorcist logged into cloud: ${cloudStats.username}!`);
        gameAudio.playSound("level_up" as any);
      }
    } catch (e: any) {
      console.error("Authentication error caught in lobby:", e);
      if (e.code === "auth/unauthorized-domain" || (e.message && e.message.includes("unauthorized-domain"))) {
        setUnauthorizedDomainError(window.location.hostname);
      } else if (e.code === "auth/popup-closed-by-user" || (e.message && e.message.includes("closed-by-user"))) {
        setAuthMsg("Sign-in popup was closed before completing.");
      } else {
        setAuthMsg(e.message || "Failed to establish cloud connection.");
      }
    } finally {
      setIsSyncing(false);
      setTimeout(() => setAuthMsg(null), 6000);
    }
  };

  const handleSignOut = async () => {
    gameAudio.playSound("click" as any);
    setIsSyncing(true);
    try {
      await signOutUser();
      const guestStats: PlayerStats = {
        ...stats,
        isGuest: true,
        username: "Wandering Soul",
        uid: undefined
      };
      onUpdateStats(guestStats);
      setAuthMsg("Soul successfully detached from core cloud.");
    } catch (e) {
      console.error(e);
    } finally {
      setIsSyncing(false);
      setTimeout(() => setAuthMsg(null), 4000);
    }
  };

  const handleLinkClick = () => {
    gameAudio.playSound("click" as any);
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-between text-neutral-300 overflow-hidden select-none px-4 py-8">
      {/* Background canvas sparks */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full z-0 pointer-events-none" />

      {/* 1. APP HEADER PANEL ROW (Sound, Sync profiles, Credentials) */}
      <div className="w-full max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-4 z-10 relative mb-8">
        
        {/* Sound sliders & toggles */}
        <SoundSettings />

        {/* Credentials / Cloud panel */}
        <div className="bg-neutral-900/90 border border-red-950 px-4 py-2.5 rounded-lg shadow-lg flex items-center justify-between gap-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <User className={`w-4 h-4 ${stats.isGuest ? "text-neutral-500" : "text-emerald-500 animate-pulse"}`} />
            <div>
              <p className="font-sans font-bold text-xs text-neutral-200">
                {stats.username}
              </p>
              <p className="text-[10px] text-neutral-500 font-mono uppercase">
                {stats.isGuest ? "Local Offline Session" : "Cloud Persistence Active"}
              </p>
            </div>
          </div>

          <div>
            {stats.isGuest ? (
              <button
                id="btn-cloud-login"
                onClick={handleSignIn}
                disabled={isSyncing}
                className="px-3 py-1.5 bg-red-950/40 hover:bg-red-900/40 text-red-400 font-mono text-[10px] font-bold rounded shadow-inner border border-red-900 hover:scale-105 active:scale-95 transition-all text-xs cursor-pointer flex items-center gap-1"
              >
                <LogIn className="w-3 h-3" />
                CONNECT SOUL
              </button>
            ) : (
              <button
                id="btn-cloud-logout"
                onClick={handleSignOut}
                disabled={isSyncing}
                className="px-3 py-1.5 bg-neutral-950/80 hover:bg-neutral-900 text-neutral-500 font-mono text-[10px] font-bold rounded border border-neutral-800 hover:text-red-500 active:scale-95 transition-colors cursor-pointer flex items-center gap-1"
              >
                <LogOut className="w-3 h-3" />
                DETACH
              </button>
            )}
          </div>
        </div>
      </div>

      {authMsg && (
        <div className="z-20 fixed top-24 left-1/2 transform -translate-x-1/2 bg-red-950 border border-red-600 px-4 py-2.5 rounded-lg text-xs font-mono font-bold text-red-200 shadow-2xl animate-pulse">
          {authMsg}
        </div>
      )}

      {unauthorizedDomainError && (
        <div className="z-50 fixed inset-0 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="bg-neutral-950 border border-red-900 rounded-xl p-6 max-w-lg w-full shadow-2xl space-y-4 transform transition-all duration-300">
            <div className="flex items-start gap-3 border-b border-red-950/40 pb-3">
              <AlertTriangle className="w-6 h-6 text-red-500 shrink-0" />
              <div>
                <h3 className="font-sans font-black text-base text-red-200 uppercase tracking-tight">
                  Realm Authentication Restriction
                </h3>
                <p className="text-[10px] text-neutral-500 font-mono">
                  ERROR: auth/unauthorized-domain
                </p>
              </div>
            </div>

            <p className="text-xs text-neutral-300 font-sans leading-relaxed">
              Your Firebase Project's security gates are blocking authentication requests from this preview realm. 
              To allow signing in from here, you must authorize this server domain in your Firebase Console.
            </p>

            <div className="bg-neutral-900/90 border border-red-950/50 rounded-lg p-3.5 space-y-2">
              <span className="block font-mono text-[9px] text-neutral-500 uppercase tracking-wider">
                Current Domain to Authorize:
              </span>
              <div className="flex items-center justify-between gap-2.5 bg-neutral-950 px-3 py-2 rounded border border-neutral-800">
                <code className="text-xs text-emerald-400 font-mono select-all truncate">
                  {unauthorizedDomainError}
                </code>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(unauthorizedDomainError);
                    setCopiedDomain(true);
                    gameAudio.playSound("click" as any);
                    setTimeout(() => setCopiedDomain(false), 2000);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1 bg-red-950/30 hover:bg-red-905/30 border border-red-900/40 hover:text-white rounded text-[10.5px] font-mono cursor-pointer transition-colors"
                >
                  <Copy className="w-3 h-3 text-red-400" />
                  <span>{copiedDomain ? "COPIED!" : "COPY"}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block font-mono text-[9px] text-red-500 font-black uppercase tracking-wider">
                Sanctuary Inscription Guide:
              </span>
              <ul className="list-decimal list-inside text-[11px] text-neutral-400 font-sans space-y-1.5 leading-relaxed">
                <li>
                  Open your <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-red-400 hover:text-red-300 underline font-semibold inline-flex items-center gap-0.5">Firebase Console <ExternalLink className="w-2.5 h-2.5" /></a>
                </li>
                <li>
                  Select your project: <strong className="text-red-200">devocabgame</strong>
                </li>
                <li>
                  Go to <strong className="text-neutral-200">Authentication</strong> (Build pipeline) &gt; <strong className="text-neutral-200">Settings</strong> (top tab) &gt; <strong className="text-neutral-200">Authorized domains</strong>.
                </li>
                <li>
                  Click <strong className="text-red-400">Add domain</strong>, paste the copied domain above, and click <strong className="text-neutral-200">Add</strong>.
                </li>
                <li>
                  Reload this page to complete the spell bind!
                </li>
              </ul>
            </div>

            <div className="flex gap-2.5 pt-3.5 border-t border-red-950/20">
              <button
                onClick={() => {
                  setUnauthorizedDomainError(null);
                  gameAudio.playSound("click" as any);
                }}
                className="flex-1 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 border border-neutral-800 text-xs font-mono rounded cursor-pointer transition-colors"
              >
                Continue Offline (Guest Play)
              </button>
              <a
                href="https://console.firebase.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => gameAudio.playSound("click" as any)}
                className="flex-1 py-1 px-3 bg-red-800 hover:bg-red-700 text-white text-xs font-mono font-bold rounded border border-red-650 flex items-center justify-center gap-1 text-center shadow-lg hover:scale-[1.02] cursor-pointer transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Firebase Console
              </a>
            </div>
          </div>
        </div>
      )}

      {/* 2. GAME MAIN LOGO HERO BOX */}
      <div className="w-full max-w-4xl text-center z-10 space-y-4 my-auto">
        <div className="inline-block relative">
          {/* Gothic Spooky Halo */}
          <div className="absolute inset-x-0 -bottom-3 h-10 bg-red-800/20 filter blur-xl animate-pulse rounded-full"></div>
          
          <h1 className="font-sans font-extrabold text-3xl sm:text-5xl lg:text-6xl text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-rose-500 to-amber-600 uppercase tracking-tight leading-none filter drop-shadow-[0_2px_15px_rgba(251,113,133,0.3)]">
            German Vocabulary
          </h1>
          <h2 className="font-mono font-black text-2xl sm:text-4xl lg:text-5xl text-emerald-400 uppercase tracking-widest leading-none mt-2">
            Horror Shooter
          </h2>
        </div>
        
        <p className="max-w-xl mx-auto text-xs sm:text-sm text-neutral-400 font-sans leading-relaxed">
          Arm yourself with the mystical grimoire. Load German translations into your spell weapon to vanquish skeleton waves, specters, and giant nightmares!
        </p>

        {/* Coded Play Campagin Primary CTA */}
        <div className="pt-6">
          <button
            id="btn-main-play-campaign"
            onClick={onSelectPlay}
            className="group relative px-8 py-4 bg-red-800 hover:bg-red-700 text-white font-mono font-black rounded-xl text-lg shadow-[0_0_30px_rgb(153,27,27,0.4)] border-2 border-red-500 hover:scale-105 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-2"
          >
            <Play className="w-5 h-5 fill-current text-white group-hover:animate-ping mr-1" />
            ENTER GATE OF DUNGEONS
          </button>
        </div>
      </div>

      {/* 3. CORE SUB-MENU NAVIGATION SYSTEMS & PROGRESS PORTS (Bento Cards) */}
      <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-4 gap-4 z-10 relative mt-8">
        
        {/* Core Stats Progress Panel Widget */}
        <div className="md:col-span-2 bg-neutral-950/80 border border-red-950/45 p-4 rounded-xl backdrop-blur-md flex flex-col justify-between">
          <div>
            <span className="font-mono text-[10px] text-red-500 font-black uppercase tracking-wider">
              Wizards Progress Stat Ledger
            </span>
            <div className="grid grid-cols-2 gap-4 mt-3">
              <div>
                <span className="text-[10px] font-mono text-neutral-500 block leading-none">HIGHEST LEVEL</span>
                <span className="text-xl font-black text-red-200">Zone {stats.level}</span>
              </div>
              <div>
                <span className="text-[10px] font-mono text-neutral-500 block leading-none">TOTAL SCORE</span>
                <span className="text-xl font-bold text-emerald-400">{stats.score.toLocaleString()}</span>
              </div>
              <div>
                <span className="text-[10px] font-mono text-neutral-500 block leading-none">EXPERIENCE (XP)</span>
                <span className="text-sm font-semibold text-neutral-300">{stats.xp.toLocaleString()} XP</span>
              </div>
              <div>
                <span className="text-[10px] font-mono text-neutral-500 block leading-none">CLEANSED ACCURACY</span>
                <span className="text-sm font-semibold text-neutral-300">
                  {stats.totalShots > 0 ? `${Math.round((stats.correctShots / stats.totalShots) * 100)}%` : "0%"}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3.5 border-t border-red-950/20 flex justify-between items-center text-[10px] font-mono text-neutral-500">
            <span>Vocabulary Pool: {VOCABULARY_DATABASE.length} terms</span>
            <span>Mastered: {stats.masteredWords.length}</span>
          </div>
        </div>

        {/* Nav Button 1: Grimoire Spellbook */}
        <div 
          onClick={onSelectGrimoire}
          className="bg-neutral-950/80 border border-red-950/40 p-4 rounded-xl backdrop-blur-md hover:border-red-650 hover:bg-neutral-900/40 cursor-pointer group transition-all"
        >
          <div className="h-full flex flex-col justify-between">
            <span className="font-mono text-[9px] text-red-500 font-bold uppercase tracking-wider">Vocab Codex</span>
            <div>
              <h3 className="font-sans font-black text-sm text-neutral-200 group-hover:text-red-400 mt-2">
                Spell Grimoire
              </h3>
              <p className="text-[10.5px] text-neutral-500 leading-normal mt-1">
                Explore definitions, phonetic spelling, and customize reviews.
              </p>
            </div>
            <div className="flex items-center gap-1 font-mono text-[10px] text-red-500 font-black mt-3 group-hover:translate-x-1 transition-transform">
              OPEN CODEX <ChevronRight className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>

        {/* Nav Button 2: Achievements Board */}
        <div 
          onClick={onSelectAchievements}
          className="bg-neutral-950/80 border border-red-950/40 p-4 rounded-xl backdrop-blur-md hover:border-emerald-950 hover:bg-neutral-900/40 cursor-pointer group transition-all"
        >
          <div className="h-full flex flex-col justify-between">
            <span className="font-mono text-[9px] text-emerald-500 font-bold uppercase tracking-wider">Accolades</span>
            <div>
              <h3 className="font-sans font-black text-sm text-neutral-200 group-hover:text-emerald-400 mt-2">
                Achievements
              </h3>
              <p className="text-[10.5px] text-neutral-500 leading-normal mt-1">
                View locked milestones and rewards earned from hunts.
              </p>
            </div>
            <div className="flex items-center gap-1 font-mono text-[10px] text-emerald-500 font-black mt-3 group-hover:translate-x-1 transition-transform">
              OBSERVE PROGRESS <ChevronRight className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </div>

      {/* 4. FOOTER CREDITS */}
      <div className="w-full text-center py-4 font-mono text-[10px] text-neutral-600 z-10 select-none border-t border-neutral-900/20 max-w-5xl mt-6">
        <p className="uppercase tracking-widest leading-none">Deutsch Vokab • A1-B1 curriculum</p>
        <div className="flex justify-center gap-4 mt-2">
          <span onClick={onSelectLeaderboard} className="hover:text-neutral-400 cursor-pointer transition-colors">SCORES PORTFOLIO</span>
          <span>•</span>
          <span>STANDARDIZED CORE RAGE PROTOCALS INTACT</span>
        </div>
      </div>
    </div>
  );
};
export default Lobby;
