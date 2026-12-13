import React, { useState, useEffect } from "react";
import { Volume2, VolumeX, Flame } from "lucide-react";
import { gameAudio } from "../services/sound";

interface SoundSettingsProps {
  className?: string;
  onSoundChange?: () => void;
}

export const SoundSettings: React.FC<SoundSettingsProps> = ({ className = "", onSoundChange }) => {
  const [muted, setMuted] = useState<boolean>(gameAudio.getIsMuted());
  const [volume, setVolume] = useState<number>(gameAudio.getVolume());

  useEffect(() => {
    // Sync UI with audio engine
    setMuted(gameAudio.getIsMuted());
    setVolume(gameAudio.getVolume());
  }, []);

  const handleMuteToggle = () => {
    const isMuted = gameAudio.toggleMute();
    setMuted(isMuted);
    gameAudio.playSound("click" as any);
    if (onSoundChange) onSoundChange();
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    gameAudio.setVolume(newVol);
    setVolume(newVol);
    if (onSoundChange) onSoundChange();
  };

  return (
    <div id="sound-control-panel" className={`flex items-center gap-3 bg-neutral-900/90 border border-red-950 px-4 py-2 rounded-lg shadow-lg backdrop-blur-md ${className}`}>
      <button
        id="btn-toggle-mute"
        onClick={handleMuteToggle}
        className="text-red-500 hover:text-red-400 p-1 rounded hover:bg-red-950/40 transition-colors cursor-pointer"
        title={muted ? "Unmute Ambient Music" : "Mute Sound"}
      >
        {muted ? <VolumeX className="w-5 h-5 animate-pulse" /> : <Volume2 className="w-5 h-5 text-emerald-500" />}
      </button>

      <div className="flex items-center gap-2">
        <Flame className={`w-3 h-3 ${muted ? "text-neutral-600" : "text-red-500 animate-bounce"}`} />
        <input
          id="sound-volume-slider"
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={handleVolumeChange}
          disabled={muted}
          className="w-20 md:w-28 accent-red-600 h-1 bg-neutral-800 rounded-lg appearance-auto cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
        />
      </div>
      <span className="font-mono text-xs text-neutral-400 w-8 text-right hidden sm:block">
        {muted ? "MUTE" : `${Math.round(volume * 100)}%`}
      </span>
    </div>
  );
};
export default SoundSettings;
