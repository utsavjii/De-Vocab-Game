import React, { useState } from "react";
import { 
  BookOpen, Skull, BadgeCheck, Zap, Search, ChevronRight, 
  HelpCircle, Plus, Trash2, Lock, Sparkles, X, Swords 
} from "lucide-react";
import { VocabularyWord, PlayerStats } from "../types";
import { VOCABULARY_DATABASE } from "../data/vocabulary";
import { gameAudio } from "../services/sound";

interface VocabGrimoireProps {
  stats: PlayerStats;
  onLaunchReviewMode: (wordsToReview: VocabularyWord[]) => void;
  onUpdateStats?: (newStats: PlayerStats) => void;
  onTriggerAuth?: () => void;
  isAdmin?: boolean;
  className?: string;
}

export const VocabGrimoire: React.FC<VocabGrimoireProps> = ({ 
  stats, 
  onLaunchReviewMode, 
  onUpdateStats,
  onTriggerAuth,
  isAdmin = false,
  className = "" 
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  
  // Merge custom words added by user to active display list
  const userCustomWords = stats.customWords || [];
  const allAvailableWords = [...userCustomWords, ...VOCABULARY_DATABASE];

  const [selectedWord, setSelectedWord] = useState<VocabularyWord | null>(
    allAvailableWords.length > 0 ? allAvailableWords[0] : null
  );

  // Addition form states
  const [isAdding, setIsAdding] = useState(false);
  const [newEnglish, setNewEnglish] = useState("");
  const [newGerman, setNewGerman] = useState("");
  const [newPronunciation, setNewPronunciation] = useState("");
  const [newExampleSentence, setNewExampleSentence] = useState("");
  const [newExampleTranslation, setNewExampleTranslation] = useState("");
  const [newCategory, setNewCategory] = useState("Custom");
  const [newDifficulty, setNewDifficulty] = useState<"A1" | "A2" | "B1">("A1");
  const [newGender, setNewGender] = useState<"der" | "die" | "das" | "none">("none");
  const [errMessage, setErrMessage] = useState("");

  const categories = ["All", ...Array.from(new Set(allAvailableWords.map(w => w.category)))];

  // Map stats variables
  const masteredSet = new Set(stats.masteredWords || []);
  const reviewMap = stats.reviewWords || {};
  const reviewIds = Object.keys(reviewMap).filter(id => reviewMap[id] > 0);

  // Filter words
  const filteredWords = allAvailableWords.filter(word => {
    const matchesSearch =
      word.english.toLowerCase().includes(searchTerm.toLowerCase()) ||
      word.german.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === "All" || word.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleLaunchReview = () => {
    gameAudio.playSound("click" as any);
    const reviewWords = allAvailableWords.filter(w => reviewIds.includes(w.id));
    if (reviewWords.length === 0) return;
    onLaunchReviewMode(reviewWords);
  };

  const handleWordSelect = (word: VocabularyWord) => {
    gameAudio.playSound("click" as any);
    setIsAdding(false);
    setSelectedWord(word);
  };

  const handleTriggerPlusButton = () => {
    gameAudio.playSound("click" as any);
    if (stats.isGuest) {
      if (onTriggerAuth) {
        onTriggerAuth();
      }
    } else if (!isAdmin) {
      setErrMessage("Forbidden: Only registered Admin Users can inscribe new spells in the cloud.");
    } else {
      setIsAdding(true);
      setErrMessage("");
    }
  };

  const handleSaveCustomWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEnglish.trim() || !newGerman.trim()) {
      setErrMessage("English translation and German incantation are required.");
      return;
    }

    const constructedWord: VocabularyWord = {
      id: `custom_${Date.now()}`,
      english: newEnglish.trim(),
      german: newGerman.trim().toLowerCase(), // sanitize lowercase for spelling matching
      pronunciation: newPronunciation.trim() || `/${newGerman.trim().toLowerCase()}/`,
      exampleSentence: newExampleSentence.trim() || `Das ist ein ${newGerman.trim()}.`,
      exampleTranslation: newExampleTranslation.trim() || `This is a ${newEnglish.trim()}.`,
      category: newCategory.trim() || "Custom",
      difficulty: newDifficulty,
      gender: newGender === "none" ? undefined : newGender
    };

    const updatedCustoms = [...userCustomWords, constructedWord];
    const nextStats: PlayerStats = {
      ...stats,
      customWords: updatedCustoms
    };

    if (onUpdateStats) {
      onUpdateStats(nextStats);
    }

    // Reset inputs
    setNewEnglish("");
    setNewGerman("");
    setNewPronunciation("");
    setNewExampleSentence("");
    setNewExampleTranslation("");
    setNewCategory("Custom");
    setNewDifficulty("A1");
    setNewGender("none");
    setErrMessage("");
    setIsAdding(false);
    
    // Auto select newly created word card!
    setSelectedWord(constructedWord);
    gameAudio.playSound("victory" as any);
  };

  const handleDeleteCustomWord = (wordId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    gameAudio.playSound("click" as any);
    
    const updatedCustoms = userCustomWords.filter(w => w.id !== wordId);
    const nextStats: PlayerStats = {
      ...stats,
      customWords: updatedCustoms
    };

    if (onUpdateStats) {
      onUpdateStats(nextStats);
    }

    if (selectedWord?.id === wordId) {
      const fallbackList = [...updatedCustoms, ...VOCABULARY_DATABASE];
      setSelectedWord(fallbackList.length > 0 ? fallbackList[0] : null);
    }
  };

  return (
    <div id="vocab-grimoire" className={`grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 max-w-6xl mx-auto ${className}`}>
      
      {/* Grimoire Left Page: List and Filters */}
      <div className="lg:col-span-7 bg-neutral-950/80 border border-red-950/40 rounded-xl p-5 flex flex-col shadow-2xl backdrop-blur-md">
        
        {/* Grimoire Header */}
        <div className="flex items-center justify-between mb-4 border-b border-red-950/40 pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-red-500 animate-pulse" />
            <h2 className="font-sans font-semibold text-lg text-red-100 tracking-tight uppercase">
              Grimoire of Translation
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-neutral-400">
              {stats.masteredWords.length} / {allAvailableWords.length} Learned
            </span>
            <button
              id="btn-add-custom-word"
              onClick={handleTriggerPlusButton}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded border transition-all cursor-pointer ${
                stats.isGuest 
                  ? "bg-neutral-900 border-neutral-800 text-neutral-500 hover:text-neutral-300" 
                  : !isAdmin
                    ? "bg-neutral-905 border-neutral-800 text-neutral-500 cursor-not-allowed"
                    : "bg-red-950/50 border-red-900/40 text-red-300 hover:bg-red-900 hover:text-white"
              }`}
            >
              {stats.isGuest ? (
                <>
                  <Lock className="w-3 h-3 text-red-700" />
                  <span>+ Inscribe Word (Signup)</span>
                </>
              ) : !isAdmin ? (
                <>
                  <Lock className="w-3 h-3 text-red-700" />
                  <span>Inscribe Word (Admin Only)</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Inscribe Word</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Review List Launch Banner */}
        {reviewIds.length > 0 ? (
          <div className="bg-red-950/30 border border-red-900/40 rounded-lg p-3 mb-4 flex flex-col sm:flex-row items-center justify-between gap-3 animate-pulse">
            <div className="flex items-center gap-2.5">
              <Skull className="w-5 h-5 text-red-500" />
              <div>
                <p className="font-sans font-medium text-xs text-red-200">
                  {reviewIds.length} Corrupted Word{reviewIds.length > 1 ? "s" : ""} Haunting You
                </p>
                <p className="text-[10px] text-neutral-400 font-mono">
                  Your magic gun will only load failed terms for targeted training!
                </p>
              </div>
            </div>
            <button
              id="btn-grimoire-review"
              onClick={handleLaunchReview}
              className="w-full sm:w-auto px-4 py-1.5 bg-red-800 hover:bg-red-700 text-white font-mono text-xs font-semibold rounded shadow-md border border-red-600 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              Exorcise Review List
            </button>
          </div>
        ) : (
          <div className="bg-emerald-950/10 border border-emerald-950/30 rounded-lg p-3 mb-4 flex items-center gap-2.5 text-neutral-400 text-xs">
            <BadgeCheck className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-sans">No words currently haunt you! All clear.</p>
              <p className="text-[10px] font-mono text-neutral-500">
                Play the Survival and Boss levels to trigger vocabulary challenges.
              </p>
            </div>
          </div>
        )}

        {/* Active controls (Search + Categories) */}
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-neutral-500" />
            <input
              id="input-vocab-search"
              type="text"
              placeholder="Search translation..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-neutral-900 border border-red-950/60 rounded text-neutral-200 text-xs focus:outline-none focus:border-red-600 transition-colors placeholder-neutral-600"
            />
          </div>
          
          <div className="relative">
            <select
              id="select-vocab-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full sm:w-40 py-2 px-3 bg-neutral-900 border border-red-950/60 rounded text-neutral-200 text-xs focus:outline-none focus:border-red-600 cursor-pointer appearance-auto"
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* List of scrollable words */}
        <div className="flex-1 overflow-y-auto max-h-[280px] md:max-h-[380px] border border-neutral-900 rounded bg-neutral-950/90 divide-y divide-neutral-900 scrollbar-thin scrollbar-thumb-red-950">
          {filteredWords.length > 0 ? (
            filteredWords.map(word => {
              const isMastered = masteredSet.has(word.id);
              const isFailed = !!reviewMap[word.id];
              const missCount = reviewMap[word.id] || 0;
              const isCustom = word.id.startsWith("custom_");

              return (
                <div
                  key={word.id}
                  onClick={() => handleWordSelect(word)}
                  className={`flex items-center justify-between p-3 cursor-pointer text-xs transition-colors ${
                    selectedWord?.id === word.id && !isAdding
                      ? "bg-red-950/30 text-red-200 font-medium border-l-2 border-red-500" 
                      : "text-neutral-400 hover:bg-neutral-900/60 hover:text-neutral-200"
                  }`}
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm tracking-wide">{word.english}</span>
                      {isCustom && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-950/30 border border-amber-900/30 text-amber-500 font-mono text-[8px] font-bold">
                          CUSTOM RUNE
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-neutral-500 uppercase">{word.category}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isMastered && (
                      <span className="px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-900/40 text-emerald-500 font-mono text-[9px] flex items-center gap-0.5">
                        <BadgeCheck className="w-2.5 h-2.5" />
                        MASTERED
                      </span>
                    )}
                    {isFailed && (
                      <span className="px-1.5 py-0.5 rounded bg-red-950/40 border border-red-900/30 text-red-500 font-mono text-[9px] flex items-center gap-0.5">
                        <Skull className="w-2.5 h-2.5" />
                        HAUNTED ({missCount})
                      </span>
                    )}
                    
                    {isCustom && (stats.isGuest || isAdmin) ? (
                      <button
                        onClick={(e) => handleDeleteCustomWord(word.id, e)}
                        className="p-1.5 rounded text-neutral-500 hover:text-red-500 hover:bg-red-950/20 transition-all cursor-pointer"
                        title="Destroy custom word"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <ChevronRight className="w-4 h-4 opacity-55" />
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-8 text-center text-neutral-600 text-xs">
              No magical translations found matching filter settings.
            </div>
          )}
        </div>
      </div>

      {/* Grimoire Right Page: Detail Display Form or Word Inspect Panel */}
      <div className="lg:col-span-5 bg-neutral-950/80 border border-red-950/40 rounded-xl p-6 flex flex-col shadow-2xl backdrop-blur-md justify-between min-h-[350px]">
        {isAdding ? (
          /* Creating / Inscribing Custom Word Form */
          <form onSubmit={handleSaveCustomWord} className="flex flex-col h-full justify-between gap-4">
            <div>
              <div className="flex items-center justify-between border-b border-red-950/30 pb-2 mb-3">
                <span className="font-sans font-bold text-sm text-red-100 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                  Inscribe New Spell (Custom Word)
                </span>
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="p-1 rounded text-neutral-500 hover:text-neutral-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {errMessage && (
                <div className="bg-red-950/50 border border-red-900/45 text-red-400 font-mono text-[10px] p-2.5 rounded mb-3 leading-relaxed">
                  {errMessage}
                </div>
              )}

              <div className="space-y-3.5 text-xs">
                {/* 1. English Word */}
                <div>
                  <label className="block font-mono text-[10px] text-neutral-400 uppercase mb-1">
                    English Term <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Shield, Pumpkin, Witch"
                    value={newEnglish}
                    onChange={(e) => setNewEnglish(e.target.value)}
                    className="w-full py-1.5 px-3 bg-neutral-900 border border-red-900/30 rounded text-neutral-200 placeholder-neutral-600 focus:outline-none focus:border-red-600"
                  />
                </div>

                {/* 2. German Translation */}
                <div>
                  <label className="block font-mono text-[10px] text-neutral-400 uppercase mb-1">
                    German Triggering Word <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Schild, Kürbis, Hexe"
                    value={newGerman}
                    onChange={(e) => setNewGerman(e.target.value)}
                    className="w-full py-1.5 px-3 bg-neutral-900 border border-red-900/30 rounded text-neutral-200 placeholder-neutral-600 focus:outline-none focus:border-red-600"
                  />
                </div>

                {/* Gender & Difficulty Row */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[10px] text-neutral-400 uppercase mb-1">Gender</label>
                    <select
                      value={newGender}
                      onChange={(e: any) => setNewGender(e.target.value)}
                      className="w-full py-1.5 px-2 bg-neutral-900 border border-red-900/30 rounded text-neutral-300 focus:outline-none focus:border-red-600 cursor-pointer"
                    >
                      <option value="none">None / Verb</option>
                      <option value="der">der (Masculine)</option>
                      <option value="die">die (Feminine)</option>
                      <option value="das">das (Neuter)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] text-neutral-400 uppercase mb-1">Grade Level</label>
                    <select
                      value={newDifficulty}
                      onChange={(e: any) => setNewDifficulty(e.target.value)}
                      className="w-full py-1.5 px-2 bg-neutral-900 border border-red-900/30 rounded text-neutral-300 focus:outline-none focus:border-red-600 cursor-pointer"
                    >
                      <option value="A1">A1 (Beginner)</option>
                      <option value="A2">A2 (Intermediate)</option>
                      <option value="B1">B1 (Advanced)</option>
                    </select>
                  </div>
                </div>

                {/* 3. Category Select */}
                <div>
                  <label className="block font-mono text-[10px] text-neutral-400 uppercase mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full py-1.5 px-2.5 bg-neutral-900 border border-red-900/30 rounded text-neutral-300 focus:outline-none focus:border-red-600 cursor-pointer"
                  >
                    <option value="Custom">Custom (Special Arcana)</option>
                    <option value="Colors">Colors</option>
                    <option value="Numbers">Numbers</option>
                    <option value="Objects">Objects</option>
                    <option value="Food">Food</option>
                    <option value="Drinks">Drinks</option>
                    <option value="Animals">Animals</option>
                    <option value="Family">Family</option>
                    <option value="Home">Home</option>
                    <option value="School">School</option>
                    <option value="Travel">Travel</option>
                    <option value="Clothing">Clothing</option>
                    <option value="Transportation">Transportation</option>
                    <option value="Technology">Technology</option>
                    <option value="Work">Work</option>
                    <option value="Verbs">Verbs</option>
                    <option value="Adjectives">Adjectives</option>
                    <option value="Daily Life">Daily Life</option>
                  </select>
                </div>

                {/* 4. Pronunciation */}
                <div>
                  <label className="block font-mono text-[10px] text-neutral-400 uppercase mb-1">Phonetic Guide (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. /ˈʃɪlt/ or leave dry to auto-transcribe"
                    value={newPronunciation}
                    onChange={(e) => setNewPronunciation(e.target.value)}
                    className="w-full py-1.5 px-3 bg-neutral-900 border border-red-900/30 rounded text-neutral-200 placeholder-neutral-600 focus:outline-none focus:border-red-600"
                  />
                </div>

                {/* 5. Example Sentence */}
                <div>
                  <label className="block font-mono text-[10px] text-neutral-400 uppercase mb-1">Evocation Sentence (Optional)</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Mein magischer Schild leuchtet gold."
                    value={newExampleSentence}
                    onChange={(e) => setNewExampleSentence(e.target.value)}
                    className="w-full py-1.5 px-3 bg-neutral-900 border border-red-900/30 rounded text-neutral-200 placeholder-neutral-600 focus:outline-none focus:border-red-600 resize-none"
                  />
                </div>

                {/* 6. Example Sentence Translation */}
                <div>
                  <label className="block font-mono text-[10px] text-neutral-400 uppercase mb-1">English Translation (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. My magical shield glows gold."
                    value={newExampleTranslation}
                    onChange={(e) => setNewExampleTranslation(e.target.value)}
                    className="w-full py-1.5 px-3 bg-neutral-900 border border-red-900/30 rounded text-neutral-200 placeholder-neutral-600 focus:outline-none focus:border-red-600"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 pt-4 border-t border-red-950/20">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="flex-1 py-1.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-400 text-xs font-mono rounded cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-1.5 bg-red-800 hover:bg-red-700 text-white text-xs font-mono font-bold rounded border border-red-600 shadow-lg cursor-pointer transition-colors"
              >
                Inscribe Spell
              </button>
            </div>
          </form>
        ) : selectedWord ? (
          /* Inspecting word */
          <div className="flex flex-col h-full justify-between">
            <div className="space-y-4">
              {/* Category Difficulty Indicator */}
              <div className="flex items-center justify-between w-full border-b border-red-950/20 pb-2">
                <span className="font-mono text-xs text-red-600 font-bold uppercase tracking-widest">
                  {selectedWord.category}
                </span>
                <span className="px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider rounded bg-neutral-900 text-neutral-400 border border-neutral-800">
                  Grade {selectedWord.difficulty}
                </span>
              </div>

              {/* Translation Display */}
              <div className="text-center py-4 bg-red-950/10 rounded-lg border border-red-950/10">
                <p className="text-sm font-mono text-neutral-500 mb-1 uppercase tracking-tight">English Term</p>
                <p className="text-2xl font-bold tracking-tight text-white mb-3">{selectedWord.english}</p>
                
                <div className="w-12 h-0.5 bg-red-900/40 mx-auto my-2"></div>
                
                <p className="text-sm font-mono text-neutral-500 mb-1 uppercase tracking-tight">German Magical Trigger</p>
                <p className="text-2xl font-black text-emerald-400 tracking-wide">
                  {selectedWord.gender && selectedWord.gender !== "none" && (
                    <span className="text-xs text-emerald-600 mr-1.5 align-middle select-none font-mono tracking-normal uppercase">
                      {selectedWord.gender}
                    </span>
                  )}
                  {selectedWord.german}
                </p>
              </div>

              {/* Pronunciation & Phonetic transcription */}
              <div>
                <p className="font-mono text-[10px] text-neutral-500 uppercase mb-1">Ritual Pronunciation</p>
                <div className="bg-neutral-900/60 p-2.5 rounded border border-neutral-900 font-mono text-xs text-amber-200">
                  {selectedWord.pronunciation}
                </div>
              </div>

              {/* Immersive Example Sentence */}
              <div>
                <p className="font-mono text-[10px] text-neutral-500 uppercase mb-1">Gothic Evocation Example</p>
                <div className="bg-neutral-900/90 p-3 rounded border border-neutral-900 italic space-y-1.5">
                  <p className="text-xs text-red-100 font-sans tracking-wide leading-relaxed">
                    "{selectedWord.exampleSentence}"
                  </p>
                  <p className="text-[10px] text-neutral-500 font-mono">
                    ({selectedWord.exampleTranslation})
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom status */}
            <div className="pt-4 border-t border-red-950/20 text-[10px] text-neutral-500 font-mono flex items-center justify-between">
              <span>Word ID: {selectedWord.id}</span>
              <span>
                {masteredSet.has(selectedWord.id) 
                  ? "✓ Standardized Magic" 
                  : reviewMap[selectedWord.id] 
                    ? "✗ Requires Subjugation" 
                    : "• Untapped Power"
                }
              </span>
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center text-neutral-600 text-xs text-neutral-400">
            <HelpCircle className="w-12 h-12 text-neutral-800 mb-2 animate-bounce" />
            <p>Gather the codex runes.</p>
            <p className="text-[10px] font-mono mt-1">Select any vocabulary node to observe instructions.</p>
          </div>
        )}
      </div>
    </div>
  );
};
export default VocabGrimoire;
