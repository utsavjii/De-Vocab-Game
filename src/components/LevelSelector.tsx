import React from "react";
import { Lock, Skull, Star, Play, Sparkles } from "lucide-react";
import { PlayerStats, GameLevel } from "../types";
import { getLevelConfig, ENVIRONMENTS } from "../data/vocabulary";
import { gameAudio } from "../services/sound";

interface LevelSelectorProps {
  stats: PlayerStats;
  onSelectLevel: (levelNumber: number) => void;
  onTriggerAuth: () => void;
  className?: string;
}

export const LevelSelector: React.FC<LevelSelectorProps> = ({
  stats,
  onSelectLevel,
  onTriggerAuth,
  className = ""
}) => {
  const handleSelect = (lvlNum: number, isCredentialLocked: boolean, isLevelProgressLocked: boolean) => {
    gameAudio.playSound("click" as any);
    if (isCredentialLocked) {
      onTriggerAuth();
    } else if (!isLevelProgressLocked) {
      onSelectLevel(lvlNum);
    }
  };

  // Compile full 1-20 level information
  const levels: any[] = [];
  for (let i = 1; i <= 20; i++) {
    levels.push(getLevelConfig(i, stats.customWords));
  }

  return (
    <div id="level-selection-grimoire" className={`max-w-6xl mx-auto p-4 ${className}`}>
      
      {/* Intro header */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-6 pb-4 border-b border-red-950/40 gap-4">
        <div>
          <h2 className="font-sans font-black text-xl text-red-100 uppercase tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-red-500 animate-pulse" />
            Venture into Corrupted Zones
          </h2>
          <p className="text-xs text-neutral-400 font-sans mt-0.5">
            Complete stages sequentially. Guest players enjoy Level 1-3 free. Set up a secure account to unlock the full 20-level nightmare progression.
          </p>
        </div>
      </div>

      {/* Grid container */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {levels.map((lvl) => {
          const isGuest = stats.isGuest;
          // Credentials Lock rules: Level >= 4 requires user login
          const isCredentialLocked = isGuest && lvl.levelNumber >= 4;
          // Normal sequential level progression lock: Can't skip uncompleted stages
          const isLevelProgressLocked = lvl.levelNumber > stats.level;
          const isLocked = isCredentialLocked || isLevelProgressLocked;

          const env = ENVIRONMENTS[lvl.environment] || { name: lvl.environment, atmosphere: "The surrounding mist hangs heavy.", colorTheme: "from-zinc-900 to-black", fogDensity: "medium" as const, creatures: [] as string[] };

          // Estimate Stars: standard calculations (simulate local record or accuracy stars)
          // For demo, we give stars if they have progressed past this level
          const earnedStars = lvl.levelNumber < stats.level ? 3 : 0;

          return (
            <div
              key={lvl.levelNumber}
              onClick={() => handleSelect(lvl.levelNumber, isCredentialLocked, isLevelProgressLocked)}
              className={`relative overflow-hidden rounded-xl border p-4 bg-gradient-to-br ${env.colorTheme} transition-all duration-300 ${
                isLocked
                  ? "opacity-45 hover:opacity-55 border-neutral-900 cursor-not-allowed cursor-default"
                  : "hover:scale-[1.03] hover:shadow-[0_8px_30px_rgb(185,28,28,0.1)] border-red-950/60 cursor-pointer text-neutral-200"
              }`}
            >
              {/* Overlay card details */}
              <div className="flex justify-between items-start mb-3">
                <span className="font-mono text-2xl font-black text-red-700/60 leading-none">
                  L{String(lvl.levelNumber).padStart(2, "0")}
                </span>
                
                {isLocked ? (
                  <div className="flex items-center gap-1 bg-black/60 border border-neutral-950 px-2 py-0.5 rounded font-mono text-[9px] text-red-500 font-black tracking-wider uppercase">
                    <Lock className="w-2.5 h-2.5" />
                    {isCredentialLocked ? "SIGNUP REQUIRED" : "LOCKED"}
                  </div>
                ) : (
                  <div className="flex items-center gap-1 bg-emerald-950/40 border border-emerald-900/40 px-2 py-0.5 rounded font-mono text-[9px] text-emerald-400 font-bold uppercase tracking-wide">
                    {lvl.mode}
                  </div>
                )}
              </div>

              {/* Title & Description of environment */}
              <div className="space-y-1 mb-4 h-16">
                <h3 className={`font-sans font-bold text-sm tracking-tight truncate ${isLocked ? "text-neutral-500" : "text-white"}`}>
                  {lvl.environment}
                </h3>
                <p className="text-[10px] text-neutral-400 font-sans line-clamp-2 leading-relaxed">
                  {env.atmosphere}
                </p>
              </div>

              {/* Bottom detail status */}
              <div className="flex items-end justify-between border-t border-neutral-900/50 pt-3">
                {/* Star visual representation */}
                <div id={`level-stars-${lvl.levelNumber}`} className="flex items-center gap-0.5">
                  {[1, 2, 3].map((starIdx) => (
                    <Star
                      key={starIdx}
                      className={`w-3.5 h-3.5 ${
                        starIdx <= earnedStars 
                          ? "text-amber-500 fill-amber-500 drop-shadow-[0_0_3px_rgb(245,158,11)]" 
                          : "text-neutral-800"
                      }`}
                    />
                  ))}
                </div>

                {/* Micro CTA play indicator */}
                {!isLocked && (
                  <button
                    id={`btn-play-level-${lvl.levelNumber}`}
                    className="p-1.5 rounded-full bg-red-700 hover:bg-red-600 text-white shadow shadow-red-900 animate-pulse border border-red-600 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </button>
                )}
              </div>

              {/* Special warning marker for guests */}
              {isCredentialLocked && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4 bg-black/80 backdrop-blur-[1px] text-center">
                  <Skull className="w-7 h-7 text-red-600 mb-1 animate-bounce" />
                  <p className="font-sans font-black text-xs text-red-400 uppercase tracking-widest leading-none">
                    Requires Account
                  </p>
                  <p className="text-[9px] font-mono text-neutral-400 mt-1 max-w-[130px] leading-tight mx-auto">
                    Progress on Level 4+ requires authentication. Set up your profile.
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
export default LevelSelector;
