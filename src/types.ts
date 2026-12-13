export interface VocabularyWord {
  id: string;
  english: string;
  german: string;
  pronunciation: string; // Phonetic pronunciation, e.g., "/'vasɐ/"
  exampleSentence: string; // "Ich trinke Wasser."
  exampleTranslation: string; // "I drink water."
  category: string;
  difficulty: "A1" | "A2" | "B1";
  gender?: "der" | "die" | "das" | "none"; // For German nouns
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlockedAt?: string; // ISO string if unlocked
  icon: string; // Lucide icon name
  xpReward: number;
}

export interface PlayerStats {
  uid?: string;
  isGuest: boolean;
  username: string;
  level: number; // Current unlocked level (1-20)
  xp: number;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  totalShots: number;
  correctShots: number;
  maxCombo: number;
  playTime: number; // In seconds
  masteredWords: string[]; // List of word IDs
  reviewWords: { [wordId: string]: number }; // wordId -> missCount
  unlockedCategories: string[];
  unlockedAchievements: string[]; // id list
  highScore: number;
  customWords?: VocabularyWord[];
}

export interface LeaderboardEntry {
  username: string;
  level: number;
  score: number;
  xp: number;
  isCurrentUser?: boolean;
}

export type GameModeType = "PRACTICE" | "ARCADE" | "SURVIVAL" | "BOSS";

export interface EnvironmentInfo {
  name: string;
  atmosphere: string;
  colorTheme: string; // Tailwind bg-gradient or custom colors
  fogDensity: "low" | "medium" | "high" | "extreme";
  creatures: string[];
  bossName?: string;
}

export interface GameLevel {
  levelNumber: number;
  environment: string; // e.g., "Haunted Village"
  categories: string[]; // Word categories
  mode: GameModeType;
  timerDuration: number; // in seconds, null if unlimited
  spawnInterval: number; // in ms
  requiredAnswers: number; // to win level
  speedMultiplier: number; // enemy move speed scalar
  words: VocabularyWord[];
}

export interface MonsterState {
  id: string;
  word: VocabularyWord;
  isCorrect: boolean;
  x: number; // 0 to 100 (percentage of screen width)
  y: number; // 0 to 100 (percentage of screen height)
  scale: number; // size scaling for depth effect
  speedY: number; // speed at which it zooms closer
  opacity: number;
  type: "ghost" | "skeleton" | "zombie" | "knight" | "demon" | "boss";
  maxHp: number;
  hp: number;
  isDying: boolean;
  deathTimer: number; // logic timer for animation
}

export enum SoundEffectType {
  AMBIENT_LOBBY = "ambient_lobby",
  AMBIENT_LEVEL = "ambient_level",
  AMBIENT_BOSS = "ambient_boss",
  SHOOT = "shoot",
  HIT_CORRECT = "hit_correct",
  HIT_WRONG = "hit_wrong",
  GROWL = "growl",
  BOSS_ROAR = "boss_roar",
  THUNDER = "thunder",
  CLICK = "click",
  VICTORY = "victory",
  DEFEAT = "defeat",
  LEVEL_UP = "level_up"
}
