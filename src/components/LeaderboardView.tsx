import React from "react";
import { Skull, Trophy, Shield, ChevronUp, User } from "lucide-react";
import { PlayerStats, LeaderboardEntry } from "../types";
import { gameAudio } from "../services/sound";

interface LeaderboardViewProps {
  stats: PlayerStats;
  className?: string;
}

export const SEED_LEADERBOARD: LeaderboardEntry[] = [
  { username: "SlayerDeutscher", level: 20, score: 18500, xp: 9500 },
  { username: "GothicWitch77", level: 18, score: 14200, xp: 7200 },
  { username: "RuneScribeA1", level: 15, score: 11950, xp: 5800 },
  { username: "MeisterKlaas", level: 12, score: 9100, xp: 4500 },
  { username: "HexenExorcist", level: 9, score: 6800, xp: 3200 },
  { username: "VampireSlayer", level: 7, score: 4500, xp: 2200 },
  { username: "GermanB1God", level: 5, score: 3100, xp: 1450 }
];

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({ stats, className = "" }) => {
  // Merge user into leaderboard dynamically
  const userEntry: LeaderboardEntry = {
    username: stats.username || "Wandering Soul (Offline)",
    level: stats.level,
    score: stats.highScore || stats.score,
    xp: stats.xp,
    isCurrentUser: true
  };

  const fullList = [...SEED_LEADERBOARD, userEntry];

  // Sort by score first, then level, then xp
  fullList.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.level !== a.level) return b.level - a.level;
    return b.xp - a.xp;
  });

  const handleRowClick = () => {
    gameAudio.playSound("click" as any);
  };

  return (
    <div id="leaderboard" className={`max-w-4xl mx-auto p-4 ${className}`}>
      
      {/* Title */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-6 pb-4 border-b border-red-950/40 gap-4">
        <div>
          <h2 className="font-sans font-black text-xl text-red-100 uppercase tracking-tight flex items-center gap-2">
            <Trophy className="w-5 h-5 text-red-500 animate-pulse" />
            Vanguard of Surviving Chanteurs
          </h2>
          <p className="text-xs text-neutral-400 font-sans mt-0.5">
            Leaderboard containing surviving scholars. Slay demon waves, increase combinations, and rise.
          </p>
        </div>
      </div>

      {/* Leaderboard Table Container */}
      <div className="overflow-hidden border border-red-950/40 rounded-xl bg-neutral-950/80 backdrop-blur-md shadow-2xl">
        <table className="w-full text-left border-collapse font-sans text-xs">
          <thead>
            <tr className="border-b border-red-950/40 bg-neutral-900/60 font-mono text-[10px] text-neutral-500 uppercase tracking-wider">
              <th className="py-3 px-4 text-center w-16">Rank</th>
              <th className="py-3 px-4">Scholar Name</th>
              <th className="py-3 px-4 text-center">Unlocked Level</th>
              <th className="py-3 px-4 text-center">Score Portfolio</th>
              <th className="py-3 px-4 text-center w-28">Total Experience</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-900 text-neutral-300">
            {fullList.map((entry, index) => {
              const rank = index + 1;
              const isUser = entry.isCurrentUser;

              // Style rank colors
              let rankStyle = "text-neutral-500";
              if (rank === 1) rankStyle = "text-amber-500 font-bold bg-amber-500/10 border border-amber-500/30 px-1 py-0.5 rounded";
              else if (rank === 2) rankStyle = "text-gray-300 font-bold bg-gray-300/10 border border-gray-300/30 px-1 py-0.5 rounded";
              else if (rank === 3) rankStyle = "text-amber-700 font-bold bg-amber-700/10 border border-amber-700/30 px-1 py-0.5 rounded";

              return (
                <tr
                  key={`${entry.username}-${index}`}
                  onClick={handleRowClick}
                  className={`transition-colors hover:bg-neutral-900/40 duration-150 cursor-pointer ${
                    isUser 
                      ? "bg-red-950/30 font-semibold text-red-100 border-y border-red-900/30" 
                      : ""
                  }`}
                >
                  {/* Rank Column */}
                  <td className="py-3 px-4 text-center">
                    <span className={`font-mono inline-block text-[11px] ${rankStyle}`}>
                      #{rank}
                    </span>
                  </td>

                  {/* Username Column */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      {isUser ? (
                        <div className="p-1 rounded bg-red-800 text-red-100">
                          <User className="w-3.5 h-3.5 animate-pulse" />
                        </div>
                      ) : (
                        <div className="p-1 rounded bg-neutral-900 text-neutral-500 border border-neutral-800">
                          <Skull className="w-3.5 h-3.5" />
                        </div>
                      )}
                      <div>
                        <span className={`tracking-wide text-[13px] ${isUser ? "text-red-300 font-black" : "text-neutral-200 font-medium"}`}>
                          {entry.username}
                        </span>
                        {isUser && (
                          <span className="ml-2 font-mono text-[9px] px-1.5 py-0.5 rounded bg-red-950 border border-red-800/20 text-red-400 capitalize">
                            YOUR STATS
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Level Column */}
                  <td className="py-3 px-4 text-center font-mono">
                    <span className="text-neutral-400">Level</span>{" "}
                    <span className="text-neutral-100 font-bold">{entry.level}</span>
                  </td>

                  {/* Highscore Column */}
                  <td className="py-3 px-4 text-center font-mono">
                    <span className="text-emerald-400 font-bold text-sm tracking-tight">
                      {entry.score.toLocaleString()}
                    </span>
                  </td>

                  {/* Experience Column */}
                  <td className="py-3 px-4 text-center font-mono">
                    <div className="flex items-center justify-center gap-1">
                      <ChevronUp className="w-3.5 h-3.5 text-neutral-600" />
                      <span className="text-neutral-300 text-[11px] font-bold">
                        {entry.xp.toLocaleString()} XP
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
export default LeaderboardView;
