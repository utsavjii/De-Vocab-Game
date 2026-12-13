import React from "react";
import { Award, Flame, Lock, Compass, Medal, Skull, Target, Zap } from "lucide-react";
import { Achievement, PlayerStats } from "../types";
import { gameAudio } from "../services/sound";

interface AchievementsViewProps {
  stats: PlayerStats;
  className?: string;
}

export const ACHIEVEMENTS_LIST: Achievement[] = [
  {
    id: "first_blood",
    title: "First Exorcism",
    description: "Annihilate your first shadow monster with correct translation magic.",
    icon: "Target",
    xpReward: 100
  },
  {
    id: "combo_king",
    title: "Tome Chain Spree",
    description: "Chain together a terrifying 8x matching combo multiplier.",
    icon: "Zap",
    xpReward: 150
  },
  {
    id: "perfect_chant",
    title: "Perfect Conjuring",
    description: "Complete any Level 3 or higher stage with flawless 100% precision.",
    icon: "Medal",
    xpReward: 250
  },
  {
    id: "boss_slayer",
    title: "Vanquisher of Monarchs",
    description: "Defeat your first Level 16+ nightmare boss phase.",
    icon: "Skull",
    xpReward: 300
  },
  {
    id: "scholar_5",
    title: "Chanter of Runes",
    description: "Completely master 5 German words into your standardized memory pool.",
    icon: "Award",
    xpReward: 200
  },
  {
    id: "survivalist",
    title: "Immortal Soul",
    description: "Survive any wave in full Survival Mode on Level 11 or higher.",
    icon: "Flame",
    xpReward: 350
  },
  {
    id: "shadow_lord",
    title: "Shadow Realm Savior",
    description: "Eradicate the Shadow Reaper boss on Level 20 in final combat.",
    icon: "Compass",
    xpReward: 500
  }
];

export const AchievementsView: React.FC<AchievementsViewProps> = ({ stats, className = "" }) => {
  const iconMap: { [key: string]: React.ComponentType<any> } = {
    Award,
    Flame,
    Lock,
    Compass,
    Medal,
    Skull,
    Target,
    Zap
  };

  const unlockedSet = new Set(stats.unlockedAchievements || []);

  const handleStatClick = () => {
    gameAudio.playSound("click" as any);
  };

  return (
    <div id="achievements-section" className={`max-w-5xl mx-auto p-4 ${className}`}>
      
      {/* Visual achievements card wrapper header */}
      <div className="flex flex-col md:flex-row items-center justify-between mb-6 pb-4 border-b border-red-950/40 gap-4">
        <div>
          <h2 className="font-sans font-black text-xl text-red-100 tracking-tight uppercase flex items-center gap-2">
            <Medal className="w-6 h-6 text-red-500 animate-pulse" />
            Vanquishing Accolades
          </h2>
          <p className="text-xs text-neutral-400 font-sans mt-1">
            Complete the challenges below. Unlocked achievements glow in green ghoul magic.
          </p>
        </div>
        <div className="bg-neutral-900 border border-red-950/80 rounded-lg px-4 py-2 flex items-center gap-2 text-xs font-mono">
          <Flame className="w-4 h-4 text-red-500" />
          <span className="text-neutral-300">COMPLETED ACCOMPLISHMENTS: </span>
          <span className="text-emerald-400 font-bold">{unlockedSet.size} / {ACHIEVEMENTS_LIST.length}</span>
        </div>
      </div>

      {/* Grid listing */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {ACHIEVEMENTS_LIST.map((ach) => {
          const isUnlocked = unlockedSet.has(ach.id);
          const IconComponent = iconMap[ach.icon] || Award;

          return (
            <div
              key={ach.id}
              onClick={handleStatClick}
              className={`relative overflow-hidden rounded-xl border p-4 backdrop-blur-md transition-all ${
                isUnlocked
                  ? "bg-emerald-950/10 border-emerald-900/60 shadow-[0_0_15px_-3px_rgba(16,185,129,0.15)] text-neutral-200"
                  : "bg-neutral-950/80 border-red-950/40 opacity-70 text-neutral-500"
              }`}
            >
              <div className="flex gap-4 items-start">
                <div className={`p-3 rounded-lg border ${
                  isUnlocked
                    ? "bg-emerald-950/40 border-emerald-500 text-emerald-400"
                    : "bg-neutral-900 border-neutral-800 text-neutral-600"
                }`}>
                  {isUnlocked ? <IconComponent className="w-6 h-6 animate-pulse" /> : <Lock className="w-6 h-6" />}
                </div>

                <div className="space-y-1">
                  <h3 className={`font-sans font-bold text-sm tracking-tight ${isUnlocked ? "text-neutral-100" : "text-neutral-500"}`}>
                    {ach.title}
                  </h3>
                  <p className="text-[11px] leading-relaxed font-sans font-normal text-neutral-400">
                    {ach.description}
                  </p>
                  
                  <div className="pt-2 flex items-center gap-1.5 font-mono text-[10px]">
                    <span className="text-red-600 font-bold uppercase">REWARD:</span>
                    <span className={isUnlocked ? "text-emerald-400" : "text-neutral-600"}>+{ach.xpReward} XP</span>
                  </div>
                </div>
              </div>

              {/* Spectral outline border decoration for unlocked state */}
              {isUnlocked && (
                <div className="absolute top-0 right-0 w-8 h-8 pointer-events-none overflow-hidden">
                  <div className="absolute top-[-10px] right-[-10px] w-6 h-6 bg-emerald-500 rotate-45 opacity-20"></div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
export default AchievementsView;
