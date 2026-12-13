import React, { useState, useEffect, useRef } from "react";
import { 
  Heart, Trophy, Clock, Star, Zap, Skull, Shield, 
  HelpCircle, ChevronRight, CornerDownRight, RefreshCcw, RefreshCw
} from "lucide-react";
import { VocabularyWord, PlayerStats, GameLevel, MonsterState } from "../types";
import { getLevelConfig, ENVIRONMENTS } from "../data/vocabulary";
import { gameAudio, } from "../services/sound";

interface ArenaProps {
  levelNumber: number;
  stats: PlayerStats;
  onLevelComplete: (updatedStats: PlayerStats, stars: number) => void;
  onExit: () => void;
}

export const Arena: React.FC<ArenaProps> = ({
  levelNumber,
  stats,
  onLevelComplete,
  onExit
}) => {
  const config = getLevelConfig(levelNumber, stats.customWords);
  const wordsInPool: VocabularyWord[] = config.words;

  // Game Engine States
  const [gameState, setGameState] = useState<"READY" | "BATTLE" | "REVIEW" | "BOSS_PHASE" | "SUMMARY" | "GAMEOVER">("READY");
  const [health, setHealth] = useState<number>(100);
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [xpEarned, setXpEarned] = useState<number>(0);
  const [answersCount, setAnswersCount] = useState<number>(0);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState<number>(0);
  
  // Stats inside round
  const [totalShots, setTotalShots] = useState<number>(0);
  const [correctShots, setCorrectShots] = useState<number>(0);
  const [missedShots, setMissedShots] = useState<number>(0);
  const [sessionMistakes, setSessionMistakes] = useState<VocabularyWord[]>([]);
  const [sessionMastered, setSessionMastered] = useState<VocabularyWord[]>([]);

  // Current Vocabulary terms loaded
  const [currentTargetWord, setCurrentTargetWord] = useState<VocabularyWord | null>(null);
  const [incorrectWords, setIncorrectWords] = useState<VocabularyWord[]>([]);
  const [lastSelectedAnswer, setLastSelectedAnswer] = useState<VocabularyWord | null>(null);
  const [isAnswerRight, setIsAnswerRight] = useState<boolean | null>(null);

  // Timer candle/dials states
  const [timerRemaining, setTimerRemaining] = useState<number>(config.timerDuration || 15);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Monsters Canvas Physics Array
  const [monsters, setMonsters] = useState<MonsterState[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasDimensions, setCanvasDimensions] = useState({ width: 800, height: 450 });
  const requestRef = useRef<number | null>(null);

  // Particles & Visual Trailing coordinates
  const particlesRef = useRef<any[]>([]);
  const beamsRef = useRef<any[]>([]);
  const floatersRef = useRef<any[]>([]);
  const shockwavesRef = useRef<any[]>([]);
  const flashActive = useRef<boolean>(false);
  const redVignetteActive = useRef<boolean>(false);
  const thunderStrikeTimer = useRef<number>(Math.random() * 500 + 300);

  // Track cursor location inside canvas for weapons alignment
  const [mousePos, setMousePos] = useState({ x: 400, y: 0 });
  const lastTouchTimeRef = useRef<number>(0);

  // Refs to bypass stale closures in RequestAnimationFrame loop
  const gameStateRef = useRef(gameState);
  const monstersRef = useRef<MonsterState[]>([]);
  const healthRef = useRef(health);
  const currentTargetWordRef = useRef(currentTargetWord);
  const mousePosRef = useRef(mousePos);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    monstersRef.current = monsters;
  }, [monsters]);

  useEffect(() => {
    healthRef.current = health;
  }, [health]);

  useEffect(() => {
    currentTargetWordRef.current = currentTargetWord;
  }, [currentTargetWord]);

  useEffect(() => {
    mousePosRef.current = mousePos;
  }, [mousePos]);

  // Unified Game Loop manager automatically starting and stopping the loop
  useEffect(() => {
    if (gameState === "BATTLE") {
      initGameLoop();
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameState, currentQuestionIdx]);

  // Init question
  useEffect(() => {
    initQuestionRound();
    // Start ambient soundtrack
    if (config.mode === "BOSS") {
      gameAudio.playAmbient("ambient_boss" as any);
    } else {
      gameAudio.playAmbient("ambient_level" as any);
    }

    return () => {
      gameAudio.stopAmbient();
      if (timerRef.current) clearInterval(timerRef.current);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [currentQuestionIdx]);

  // Handle Resize of canvas securely with observers to avoid frame bleed
  useEffect(() => {
    const handleResize = () => {
      const container = document.getElementById("canvas-container");
      if (container && canvasRef.current) {
        const { clientWidth, clientHeight } = container;
        setCanvasDimensions({ width: clientWidth, height: clientHeight });
        canvasRef.current.width = clientWidth;
        canvasRef.current.height = clientHeight;
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [gameState]);

  // Initial prompt screen sound triggers
  const triggerStartBattle = () => {
    gameAudio.playSound("thunder" as any);
    setGameState("BATTLE");
  };

  const initQuestionRound = () => {
    if (wordsInPool.length === 0) return;

    // Pick target word
    const randTargetIdx = Math.floor(Math.random() * wordsInPool.length);
    const target = wordsInPool[randTargetIdx];
    setCurrentTargetWord(target);

    // Pick 3 incorrect options matching difficulty
    const falsePool = wordsInPool.filter(w => w.id !== target.id);
    const shuffledFalse = [...falsePool].sort(() => Math.random() - 0.5);
    const optionsSelected = shuffledFalse.slice(0, 3);
    setIncorrectWords(optionsSelected);

    // Form monsters state listings
    const finalWordsList = [target, ...optionsSelected].sort(() => Math.random() - 0.5);
    const isBoss = config.mode === "BOSS";

    const spawnedMonsters: MonsterState[] = finalWordsList.map((word, idx) => {
      // Stagger them side by side on screen
      const segmentWidth = 100 / finalWordsList.length;
      const xPercent = (idx * segmentWidth) + (segmentWidth / 2) + (Math.random() * 10 - 5);

      return {
        id: `monster-${word.id}-${Math.random()}`,
        word,
        isCorrect: word.id === target.id,
        x: xPercent,
        y: isBoss ? 45 : 20, // start deep at horizon
        scale: 0.1, // Zoom forward over time!
        speedY: (0.003 + Math.random() * 0.002) * config.speedMultiplier,
        opacity: 0,
        type: isBoss ? "boss" : (config.levelNumber >= 15 ? "demon" : (config.levelNumber >= 10 ? "knight" : indexToType(idx))),
        maxHp: isBoss ? (word.id === target.id ? 5 : 1) : 1,
        hp: isBoss ? (word.id === target.id ? 5 : 1) : 1,
        isDying: false,
        deathTimer: 0
      };
    });

    setMonsters(spawnedMonsters);
    monstersRef.current = spawnedMonsters;
    setLastSelectedAnswer(null);
    setIsAnswerRight(null);

    // Set Timer Countdown for timed levels
    setTimerRemaining(config.timerDuration || 15);
    if (timerRef.current) clearInterval(timerRef.current);
    
    if (config.mode !== "PRACTICE") {
      timerRef.current = setInterval(() => {
        setTimerRemaining(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            handleTimeExpiration();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
  };

  const indexToType = (idx: number): "ghost" | "skeleton" | "zombie" | "knight" => {
    const list: ("ghost" | "skeleton" | "zombie" | "knight")[] = ["ghost", "skeleton", "zombie", "knight"];
    return list[idx % list.length];
  };

  // Sound growl on randomly staggered ticks
  const playRandomMonsterGrowl = () => {
    if (Math.random() < 0.005) {
      gameAudio.playSound("growl" as any);
    }
  };

  // Time Out - heavy penalty
  const handleTimeExpiration = () => {
    gameAudio.playSound("growl" as any);
    redVignetteActive.current = true;
    setTimeout(() => { redVignetteActive.current = false; }, 350);

    setHealth(prev => {
      const remaining = Math.max(0, prev - 20);
      if (remaining <= 0) {
        setGameState("GAMEOVER");
        gameAudio.playSound("defeat" as any);
      }
      return remaining;
    });

    setCombo(0);
    if (currentTargetWord) {
      // Add to review terms
      setSessionMistakes(prev => [...prev, currentTargetWord]);
    }

    // Advance directly to informational review ledger card
    setIsAnswerRight(false);
    setLastSelectedAnswer(currentTargetWord);
    setGameState("REVIEW");
    if (timerRef.current) clearInterval(timerRef.current);
  };

  // Target monster clicked!
  const handleHitMonster = (monster: MonsterState, clickX: number, clickY: number) => {
    if (gameState !== "BATTLE" || monster.isDying) return;

    setTotalShots(prev => prev + 1);
    
    // Draw magic laser blast tracer beam
    const startX = canvasDimensions.width / 2;
    const startY = canvasDimensions.height - 20;
    beamsRef.current.push({
      startX, startY,
      endX: clickX, endY: clickY,
      width: 4,
      opacity: 1,
      color: monster.isCorrect ? "#10b981" : "#ef4444" // glowing teal vs crimson streak
    });

    gameAudio.playSound("shoot" as any);

    if (monster.isCorrect) {
      // CORRECT ANSWER CHOSEN
      setCorrectShots(prev => prev + 1);
      gameAudio.playSound("hit_correct" as any);
      
      // Floating indicator
      floatersRef.current.push({
        text: "CORRECT! +10 XP",
        x: clickX,
        y: clickY,
        opacity: 1,
        color: "#34d399",
        speedY: -1.5
      });

      // Sparks particle burst
      for (let i = 0; i < 40; i++) {
        particlesRef.current.push({
          x: clickX,
          y: clickY,
          vx: (Math.random() * 8 - 4),
          vy: (Math.random() * 8 - 4),
          radius: Math.random() * 4 + 1,
          opacity: 1,
          color: "rgba(16, 185, 129, 0.9)", // Green glowing soul sparks
          decay: 0.02
        });
      }

      setScore(prev => prev + 10 + combo * 2);
      setXpEarned(prev => prev + 15);
      
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      if (nextCombo > maxCombo) setMaxCombo(nextCombo);

      if (currentTargetWord) {
        setSessionMastered(prev => [...prev, currentTargetWord]);
      }

      setAnswersCount(prev => {
        const next = prev + 1;
        if (next >= config.requiredAnswers) {
          // Unlocks next Level Completes!
          triggerLevelSummary();
        } else {
          setIsAnswerRight(true);
          setLastSelectedAnswer(monster.word);
          setGameState("REVIEW");
        }
        return next;
      });

      // Monster vanishes
      monster.isDying = true;
      if (timerRef.current) clearInterval(timerRef.current);

    } else {
      // WRONG CHOSEN
      setMissedShots(prev => prev + 1);
      gameAudio.playSound("hit_wrong" as any);
      redVignetteActive.current = true;
      setTimeout(() => { redVignetteActive.current = false; }, 350);

      // Floating indicator
      floatersRef.current.push({
        text: "CURSED MATCH -5 HP",
        x: clickX,
        y: clickY,
        opacity: 1,
        color: "#f87171",
        speedY: -1.5
      });

      // Red demonic blood splatter particles
      for (let i = 0; i < 35; i++) {
        particlesRef.current.push({
          x: clickX,
          y: clickY,
          vx: (Math.random() * 6 - 3),
          vy: (Math.random() * 6 - 3),
          radius: Math.random() * 5 + 1.5,
          opacity: 1,
          color: "rgba(153, 27, 27, 0.95)",
          decay: 0.025
        });
      }

      setCombo(0);
      setHealth(prev => {
        const remaining = Math.max(0, prev - 15);
        if (remaining <= 0) {
          setGameState("GAMEOVER");
          gameAudio.playSound("defeat" as any);
        }
        return remaining;
      });

      if (currentTargetWord) {
        setSessionMistakes(prev => [...prev, currentTargetWord]);
      }

      setIsAnswerRight(false);
      setLastSelectedAnswer(monster.word);
      setGameState("REVIEW");
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const triggerLevelSummary = () => {
    setGameState("SUMMARY");
    gameAudio.playSound("victory" as any);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const handleNextRoundInReview = () => {
    gameAudio.playSound("click" as any);
    setCurrentQuestionIdx(prev => prev + 1);
    setGameState("BATTLE");
  };

  // Game Render and Animation Physics Loops
  const initGameLoop = () => {
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    
    const updateAndDraw = () => {
      if (gameStateRef.current !== "BATTLE") {
        // Just continue updating static ambient background
      }

      updateGamePhysics();
      drawGameFrame();
      
      requestRef.current = requestAnimationFrame(updateAndDraw);
    };

    requestRef.current = requestAnimationFrame(updateAndDraw);
  };

  const updateGamePhysics = () => {
    // 1. Update monsters deep zooming Approach towards player screen
    monstersRef.current.forEach(m => {
      if (m.isDying) {
        m.deathTimer += 1;
        m.opacity = Math.max(0, 1 - m.deathTimer / 15);
        m.scale = Math.max(0.01, m.scale - 0.05);
        return;
      }

      // Approach threshold zoom
      m.scale = Math.min(1.4, m.scale + m.speedY);
      m.opacity = Math.min(1.0, m.opacity + 0.05);

      // Random floating vertical sway
      m.y = Math.min(95, m.y + (Math.sin(Date.now() / 400 + m.x) * 0.08));

      // Check collision/attack if they reach z-scale threshold > 1.3
      if (m.scale >= 1.3 && !m.isDying) {
        // Monster leaps up to bite screen!!
        m.isDying = true;
        pounceAttack(m);
      }
    });

    // 2. Clear old corpses
    const liveMonsters = monstersRef.current.filter(m => !m.isDying || m.opacity > 0);
    if (liveMonsters.length !== monstersRef.current.length) {
      monstersRef.current = liveMonsters;
      setMonsters(liveMonsters);
    }

    // 3. Update particle vectors
    particlesRef.current.forEach((p, idx) => {
      p.x += p.vx;
      p.y += p.vy;
      p.opacity -= p.decay;
    });
    particlesRef.current = particlesRef.current.filter(p => p.opacity > 0);

    // 4. Update magical beams fading
    beamsRef.current.forEach(b => {
      b.opacity -= 0.09;
    });
    beamsRef.current = beamsRef.current.filter(b => b.opacity > 0);

    // 5. Floating texts scrolling up
    floatersRef.current.forEach(f => {
      f.y += f.speedY;
      f.opacity -= 0.012;
    });
    floatersRef.current = floatersRef.current.filter(f => f.opacity > 0);

    // 6. Volumetric thunder sparks logic
    thunderStrikeTimer.current -= 1;
    if (thunderStrikeTimer.current <= 0) {
      flashActive.current = true;
      gameAudio.playSound("thunder" as any);
      setTimeout(() => { flashActive.current = false; }, 250);
      thunderStrikeTimer.current = Math.random() * 800 + 400;
    }

    playRandomMonsterGrowl();
  };

  const pounceAttack = (m: MonsterState) => {
    gameAudio.playSound("growl" as any);
    redVignetteActive.current = true;
    setTimeout(() => { redVignetteActive.current = false; }, 400);

    setHealth(prev => {
      const remaining = Math.max(0, prev - 25);
      if (remaining <= 0) {
        setGameState("GAMEOVER");
        gameAudio.playSound("defeat" as any);
      }
      return remaining;
    });

    setCombo(0);
    if (currentTargetWordRef.current) {
      setSessionMistakes(prev => [...prev, currentTargetWordRef.current!]);
    }

    setIsAnswerRight(false);
    setLastSelectedAnswer(m.word);
    setGameState("REVIEW");
  };

  // Draw core gothic canvas visuals
  const drawGameFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    // 1. Draw solid dark dynamic gothic corridor background with rotting crimson highlights
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, "#020002");   // Pit black
    bgGrad.addColorStop(0.45, "#0c0104"); // Rotten burgundy
    bgGrad.addColorStop(0.85, "#1c0205"); // Sickly bloody brick red
    bgGrad.addColorStop(1, "#020001");    // Coagulated bottom abyss
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Distant gothic arched hallway lines (Simulated 3D vector tunnels in blood crimson)
    ctx.strokeStyle = "rgba(185, 28, 28, 0.18)";
    ctx.lineWidth = 1.5;
    
    // Orthogonal perspective grid lines convergent in exact center horizon
    const hx = width / 2;
    const hy = height * 0.45; // Horizon height
    
    // Draw tunnel guides
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(hx, hy);
    ctx.moveTo(width, 0); ctx.lineTo(hx, hy);
    ctx.moveTo(0, height); ctx.lineTo(hx, hy);
    ctx.moveTo(width, height); ctx.lineTo(hx, hy);
    ctx.stroke();

    // Archway circles scaling backward
    ctx.strokeStyle = "rgba(153, 27, 27, 0.12)";
    for (let d = 1; d <= 4; d++) {
      ctx.beginPath();
      const radiusX = (width * 0.15) * d;
      const radiusY = (height * 0.22) * d;
      ctx.ellipse(hx, hy, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Glowing Demonic Summoning Circle (Occult Pentagram Sigil) at Horizon convergent center
    const pulseFactor = 0.85 + Math.sin(Date.now() / 450) * 0.15; // Slow blood throb
    const sigilSize = Math.min(width, height) * 0.15 * pulseFactor;
    
    ctx.save();
    ctx.strokeStyle = "rgba(220, 38, 38, 0.45)"; // Soft pulsing blood red
    ctx.lineWidth = 1.5;
    ctx.shadowBlur = 12 * pulseFactor;
    ctx.shadowColor = "rgba(220, 38, 38, 0.7)";

    // Outer Circle
    ctx.beginPath();
    ctx.arc(hx, hy, sigilSize, 0, Math.PI * 2);
    ctx.stroke();

    // Inner Circle
    ctx.beginPath();
    ctx.arc(hx, hy, sigilSize * 0.75, 0, Math.PI * 2);
    ctx.stroke();

    // Occult Pentagram (five pointed star)
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const angle1 = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const angle2 = (((i + 1) % 5) * 4 * Math.PI) / 5 - Math.PI / 2;
      
      const sx = hx + Math.cos(angle1) * (sigilSize * 0.75);
      const sy = hy + Math.sin(angle1) * (sigilSize * 0.75);
      const ex = hx + Math.cos(angle2) * (sigilSize * 0.75);
      const ey = hy + Math.sin(angle2) * (sigilSize * 0.75);
      
      if (i === 0) {
        ctx.moveTo(sx, sy);
      }
      ctx.lineTo(ex, ey);
    }
    ctx.closePath();
    ctx.stroke();

    // Sinister glowing cross ticks
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
      const x1 = hx + Math.cos(angle) * (sigilSize * 0.75);
      const y1 = hy + Math.sin(angle) * (sigilSize * 0.75);
      const x2 = hx + Math.cos(angle) * (sigilSize);
      const y2 = hy + Math.sin(angle) * (sigilSize);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();

    // Floating hell ashes / blood embers in background
    ctx.fillStyle = "rgba(153, 27, 27, 0.35)";
    for (let i = 0; i < 15; i++) {
      const ashX = ((Math.sin(Date.now() / 800 + i * 2.5) * 0.35 + 0.5) * width + (i * 123)) % width;
      const ashY = ((Date.now() / 20 + i * 42) % height); // wrap upward
      const ashRadius = Math.max(0.5, (1.8 - (ashY / height)) * 2);
      ctx.beginPath();
      ctx.arc(ashX, height - ashY, ashRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Creepy red/yellow eyes watching from absolute black corners
    ctx.fillStyle = "#ef4444";
    const eyes = [
      { x: width * 0.08, y: height * 0.15, scale: 0.8, offset: 0 },
      { x: width * 0.92, y: height * 0.18, scale: 0.6, offset: 3 },
      { x: width * 0.12, y: height * 0.78, scale: 0.5, offset: 1.5 },
      { x: width * 0.88, y: height * 0.82, scale: 0.7, offset: 4.5 }
    ];
    eyes.forEach(eye => {
      // Slow pulsing opacity mimicking blinking
      const blink = Math.sin(Date.now() / 1500 + eye.offset);
      if (blink > -0.3) {
        ctx.save();
        ctx.globalAlpha = Math.min(1.0, Math.max(0, (blink + 0.3) * 0.65));
        ctx.shadowBlur = 6;
        ctx.shadowColor = "#ef4444";
        
        const size = 3 * eye.scale;
        // Left eye
        ctx.beginPath();
        ctx.ellipse(eye.x - 5, eye.y, size * 2.2, size, 0.1, 0, Math.PI * 2);
        ctx.fill();
        // Right eye
        ctx.beginPath();
        ctx.ellipse(eye.x + 5, eye.y, size * 2.2, size, -0.1, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
      }
    });
    ctx.globalAlpha = 1.0;

    // 2. Draw Lightning ambient flashing overlay
    if (flashActive.current) {
      ctx.fillStyle = "rgba(224, 242, 254, 0.5)"; // Bright ambient white/cyan mist
      ctx.fillRect(0, 0, width, height);
    }

    // 3. Sickening rolling crimson blood mist
    const time = Date.now() * 0.001;
    ctx.fillStyle = "rgba(153, 27, 27, 0.06)";
    for (let f = 0; f < 3; f++) {
      ctx.beginPath();
      const waveY = height * 0.84 + Math.sin(time + f * 5.2) * 12;
      ctx.moveTo(0, height);
      ctx.lineTo(0, waveY);
      ctx.bezierCurveTo(width * 0.3, waveY - 20, width * 0.6, waveY + 20, width, waveY);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();
    }

    // 4. Draw tracer beam spells firing
    beamsRef.current.forEach(b => {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width;
      ctx.globalAlpha = b.opacity;
      ctx.beginPath();
      ctx.moveTo(b.startX, b.startY);
      ctx.lineTo(b.endX, b.endY);
      ctx.stroke();
    });
    ctx.globalAlpha = 1.0;

    // 5. Render moving monsters
    monstersRef.current.forEach(m => {
      const mx = (m.x / 100) * width;
      const my = hy + (m.y / 100) * (height * 0.5) + (m.scale * 30); // scale factors drop below horizon
      const baseMonsterSize = width < 500 ? 40 : 65;
      const rSize = baseMonsterSize * m.scale;

      ctx.globalAlpha = m.opacity;

      // Draw glowing eye beacons & spooky silhouette shapes based on type
      ctx.shadowBlur = 15;
      ctx.shadowColor = "rgba(239, 68, 68, 0.45)";

      if (m.type === "boss") {
        // Draw Shadow Reaper Mega Boss
        ctx.fillStyle = "#1e1b4b"; // Indigo void
        ctx.beginPath();
        ctx.ellipse(mx, my, rSize * 1.6, rSize * 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = "#4338ca";
        ctx.lineWidth = 3;
        ctx.stroke();

        // Dread spike wings
        ctx.fillStyle = "#020617";
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - rSize * 3, my - rSize * 1.5);
        ctx.lineTo(mx - rSize * 1.2, my + rSize * 0.2);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + rSize * 3, my - rSize * 1.5);
        ctx.lineTo(mx + rSize * 1.2, my + rSize * 0.2);
        ctx.closePath();
        ctx.fill();

        // Glowing red skulls eyes
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(mx - rSize * 0.4, my - rSize * 0.5, rSize * 0.15, 0, Math.PI * 2);
        ctx.arc(mx + rSize * 0.4, my - rSize * 0.5, rSize * 0.15, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.type === "ghost") {
        // Draw floaty phantom vector
        ctx.fillStyle = "rgba(244, 244, 245, 0.18)";
        ctx.beginPath();
        ctx.moveTo(mx - rSize * 0.6, my + rSize);
        ctx.bezierCurveTo(mx - rSize * 1.2, my - rSize * 0.8, mx + rSize * 1.2, my - rSize * 0.8, mx + rSize * 0.6, my + rSize);
        ctx.quadraticCurveTo(mx + rSize * 0.3, my + rSize * 0.5, mx, my + rSize * 0.9);
        ctx.quadraticCurveTo(mx - rSize * 0.3, my + rSize * 0.5, mx - rSize * 0.6, my + rSize);
        ctx.closePath();
        ctx.fill();

        // Glowing white spooky eyes
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(mx - rSize * 0.2, my - rSize * 0.1, rSize * 0.1, 0, Math.PI * 2);
        ctx.arc(mx + rSize * 0.2, my - rSize * 0.1, rSize * 0.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.type === "skeleton") {
        // Draw crinkle bone structure
        ctx.fillStyle = "#cbd5e1";
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        // Head
        ctx.beginPath();
        ctx.arc(mx, my - rSize * 0.3, rSize * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Hollow orbits
        ctx.fillStyle = "#020617";
        ctx.beginPath();
        ctx.arc(mx - rSize * 0.12, my - rSize * 0.3, rSize * 0.08, 0, Math.PI * 2);
        ctx.arc(mx + rSize * 0.12, my - rSize * 0.3, rSize * 0.08, 0, Math.PI * 2);
        ctx.fill();

        // Spine and ribs
        ctx.strokeStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.moveTo(mx, my + rSize * 0.05); ctx.lineTo(mx, my + rSize * 0.8);
        ctx.moveTo(mx - rSize * 0.3, my + rSize * 0.25); ctx.lineTo(mx + rSize * 0.3, my + rSize * 0.25);
        ctx.moveTo(mx - rSize * 0.25, my + rSize * 0.45); ctx.lineTo(mx + rSize * 0.25, my + rSize * 0.45);
        ctx.moveTo(mx - rSize * 0.2, my + rSize * 0.65); ctx.lineTo(mx + rSize * 0.2, my + rSize * 0.65);
        ctx.stroke();
      } else {
        // Zombie / Demon Knight
        ctx.fillStyle = "#1e3a4c"; // decayed blue-grey
        ctx.beginPath();
        ctx.arc(mx, my - rSize * 0.1, rSize * 0.45, 0, Math.PI * 2);
        ctx.fill();

        // Shoulders
        ctx.beginPath();
        ctx.ellipse(mx, my + rSize * 0.5, rSize * 0.7, rSize * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();

        // Burning eye stars
        ctx.fillStyle = "#fb7185";
        ctx.beginPath();
        ctx.arc(mx - rSize * 0.15, my - rSize * 0.15, rSize * 0.08, 0, Math.PI * 2);
        ctx.arc(mx + rSize * 0.15, my - rSize * 0.15, rSize * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.shadowBlur = 0; // reset
      ctx.globalAlpha = 1.0;

      // Draw German translation tag on parchment board
      ctx.fillStyle = "rgba(10, 8, 14, 0.85)";
      ctx.strokeStyle = "rgba(153, 27, 27, 0.5)";
      ctx.lineWidth = 1.5;

      const tagW = Math.min(width * 0.23, rSize * 2.5);
      const tagH = 22 + (m.scale * 10);
      const tagX = mx - tagW / 2;
      const tagY = my + rSize * 0.75;

      // Render capsule board
      ctx.beginPath();
      ctx.roundRect(tagX, tagY, tagW, tagH, 6);
      ctx.fill();
      ctx.stroke();

      // Text word render matching A1 scale
      ctx.fillStyle = "#f3f4f6";
      const baseFontSize = width < 500 ? 8 : 10;
      const scaleFontSize = width < 500 ? 4 : 6;
      ctx.font = `bold ${baseFontSize + (m.scale * scaleFontSize)}px monospace`;
      ctx.textAlign = "center";
      
      const textWord = m.word.german;
      ctx.fillText(textWord, mx, tagY + tagH * 0.65);
    });

    // 6. Draw magic particle explosions
    particlesRef.current.forEach(p => {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.opacity;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1.0;

    // 7. Draw floating points texts
    floatersRef.current.forEach(f => {
      ctx.fillStyle = f.color;
      ctx.globalAlpha = f.opacity;
      ctx.font = "black 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1.0;

    // 8. Low Health Blood vignette overlay
    if (healthRef.current < 30 || redVignetteActive.current) {
      const vignetteGrad = ctx.createRadialGradient(width/2, height/2, width/4, width/2, height/2, width*0.7);
      const redAlpha = redVignetteActive.current ? 0.45 : (0.28 - (healthRef.current / 100) * 0.35);
      vignetteGrad.addColorStop(0, "rgba(153, 27, 27, 0)");
      vignetteGrad.addColorStop(1, `rgba(153, 27, 27, ${redAlpha})`);
      ctx.fillStyle = vignetteGrad;
      ctx.fillRect(0, 0, width, height);

      // heartbeat throb framing pulse
      if (healthRef.current < 30) {
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.1 + Math.sin(Date.now() / 150) * 0.08})`;
        ctx.lineWidth = 5;
        ctx.strokeRect(0, 0, width, height);
      }
    }

    // 9. Render Gun weapons muzzle at the bottom center line
    const gunX = width / 2;
    const gunY = height;
    ctx.beginPath();
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2.5;
    
    // Draw sci-fi glowing arcane runic pistol barrel aligned with cursor angle
    const angle = Math.atan2(mousePosRef.current.y - (height - 40), mousePosRef.current.x - gunX);
    ctx.save();
    ctx.translate(gunX, height + 10);
    ctx.rotate(angle);

    // Glow trace
    ctx.shadowBlur = 10;
    ctx.shadowColor = "#991b1b";

    // Drawing gun
    ctx.fillRect(0, -10, 50, 20);
    ctx.strokeRect(0, -10, 50, 20);

    // Glowing energy rod
    ctx.fillStyle = "#10b981";
    ctx.fillRect(10, -3, 35, 6);

    ctx.restore();
    ctx.shadowBlur = 0; // reset
  };

  const processShot = (clickX: number, clickY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Search collision boundaries of monster capsules
    let hitAny = false;
    
    // Iterate in reverse z-scale so we hit monsters that are closest first (larger scale)!
    const sortedMonsters = [...monstersRef.current].sort((a,b) => b.scale - a.scale);

    for (const m of sortedMonsters) {
      if (m.isDying) continue;

      const mx = (m.x / 100) * canvas.width;
      const my = (canvas.height * 0.45) + (m.y / 100) * (canvas.height * 0.5) + (m.scale * 30);
      const baseMonsterSize = canvas.width < 500 ? 40 : 65;
      const rSize = baseMonsterSize * m.scale;

      const tagW = Math.min(canvas.width * 0.23, rSize * 2.5);
      const tagH = 22 + (m.scale * 10);
      const tagX = mx - tagW / 2;
      const tagY = my + rSize * 0.75;

      // Click boundary box containing monster shape + tag capsule
      const minX = Math.min(mx - rSize, tagX);
      const maxX = Math.max(mx + rSize, tagX + tagW);
      const minY = my - rSize * 1.2;
      const maxY = tagY + tagH;

      if (clickX >= minX && clickX <= maxX && clickY >= minY && clickY <= maxY) {
        handleHitMonster(m, clickX, clickY);
        hitAny = true;
        break;
      }
    }

    if (!hitAny && gameStateRef.current === "BATTLE") {
      // Missed completely, tracer beam flies to backdrop
      setTotalShots(prev => prev + 1);
      setMissedShots(prev => prev + 1);
      setCombo(0);

      const startX = canvas.width / 2;
      const startY = canvas.height - 20;
      beamsRef.current.push({
        startX, startY,
        endX: clickX, endY: clickY,
        width: 1.5,
        opacity: 0.8,
        color: "#dc2626"
      });

      gameAudio.playSound("shoot" as any);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    // Avoid running double shot triggers if touch fired right before
    if (Date.now() - lastTouchTimeRef.current < 500) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    processShot(clickX, clickY);
  };

  const handleCanvasTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    lastTouchTimeRef.current = Date.now();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const touch = e.touches[0] || e.changedTouches[0];
    if (!touch) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = touch.clientX - rect.left;
    const clickY = touch.clientY - rect.top;

    // Immediately rotate the weapon toward target
    const newPos = { x: clickX, y: clickY };
    setMousePos(newPos);
    mousePosRef.current = newPos;

    processShot(clickX, clickY);
  };

  const handleCanvasTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (gameState !== "BATTLE") return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const touch = e.touches[0];
    if (!touch) return;

    const rect = canvas.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;

    const newPos = { x, y };
    setMousePos(newPos);
    mousePosRef.current = newPos;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });
  };

  // Wrap results back to higher state controller
  const handleSummaryAction = () => {
    gameAudio.playSound("click" as any);
    
    // Calculate final star award (1 to 3 stars)
    let starsAwarded = 1;
    const accuracy = totalShots > 0 ? (correctShots / totalShots) * 100 : 0;
    if (accuracy >= 90 && health >= 75) starsAwarded = 3;
    else if (accuracy >= 65 && health >= 40) starsAwarded = 2;

    const mergedStats: PlayerStats = {
      ...stats,
      // If completed level is highest achieved, advance profile state!
      level: levelNumber === stats.level ? Math.min(20, stats.level + 1) : stats.level,
      score: stats.score + score,
      xp: stats.xp + xpEarned,
      totalQuestions: stats.totalQuestions + answersCount,
      correctAnswers: stats.correctAnswers + correctShots,
      highScore: Math.max(stats.highScore, score),
      maxCombo: Math.max(stats.maxCombo, maxCombo),
      totalShots: stats.totalShots + totalShots,
      correctShots: stats.correctShots + correctShots,
      playTime: stats.playTime + 45 // assume 45s round
    };

    // Push review questions
    sessionMistakes.forEach(w => {
      if (!mergedStats.reviewWords[w.id]) {
        mergedStats.reviewWords[w.id] = 0;
      }
      mergedStats.reviewWords[w.id] += 1;
    });

    // Master correct ones
    sessionMastered.forEach(w => {
      if (!mergedStats.masteredWords.includes(w.id)) {
        mergedStats.masteredWords.push(w.id);
      }
    });

    onLevelComplete(mergedStats, starsAwarded);
  };

  const handleRestart = () => {
    setHealth(100);
    setScore(0);
    setCombo(0);
    setAnswersCount(0);
    setCurrentQuestionIdx(0);
    setGameState("READY");
    gameAudio.playSound("click" as any);
  };

  return (
    <div id="battle-arena-container" className="flex flex-col fixed inset-0 w-full h-full bg-neutral-950 font-sans border border-red-950 z-45 overflow-hidden select-none">
      
      {/* 1. TOP HUD PANEL BAR */}
      <div className="bg-neutral-900/90 border-b border-red-950/80 p-1.5 md:p-3 flex items-center justify-between gap-1 md:gap-4 z-10 backdrop-blur-md">
        
        {/* Left indicators: Health + Combo */}
        <div className="flex items-center gap-1.5 md:gap-4 shrink-0">
          <div className="flex items-center gap-1 md:gap-1.5 bg-black/40 px-1.5 md:px-3 py-1 md:py-1.5 rounded-lg border border-red-950">
            <Heart className={`w-3.5 h-3.5 fill-red-600 ${health < 30 ? "text-red-500 animate-ping" : "text-red-700"}`} />
            <div className="w-10 sm:w-20 md:w-32 h-2 bg-neutral-800 rounded-full overflow-hidden border border-neutral-950">
              <div 
                id="arena-health-bar"
                style={{ width: `${health}%` }} 
                className="h-full bg-gradient-to-r from-red-800 to-red-500 transition-all duration-300"
              />
            </div>
            <span className="font-mono text-[9px] md:text-[11px] font-black text-neutral-300 ml-0.5 md:ml-1">
              {health}HP
            </span>
          </div>

          {combo >= 2 && (
            <div id="combo-display" className="bg-emerald-950/30 border border-emerald-900/50 px-1.5 md:px-2.5 py-0.5 md:py-1 rounded-full animate-bounce flex items-center gap-0.5 md:gap-1 text-[8px] md:text-[10px] font-mono font-black text-emerald-400">
              <Zap className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 text-yellow-500 fill-current animate-pulse" />
              <span>{combo}X</span>
            </div>
          )}
        </div>

        {/* Center Task target english word */}
        <div className="text-center min-w-0 flex-1 px-1">
          <span className="block font-mono text-[7px] md:text-[9px] text-neutral-500 uppercase tracking-widest leading-none mb-0.5 md:mb-1 truncate">
            TARGET:
          </span>
          <span className="font-sans font-black text-xs sm:text-base md:text-xl text-red-100 tracking-tight glow-text duration-300 truncate block">
            {currentTargetWord?.english || "Water"}
          </span>
        </div>

        {/* Right indicators: Timer candle + Score */}
        <div className="flex items-center gap-1.5 md:gap-4 shrink-0">
          {config.mode !== "PRACTICE" && (
            <div className="flex items-center gap-1 bg-black/40 px-1.5 md:px-2.5 py-1 md:py-1.5 rounded border border-neutral-900 font-mono text-[9px] md:text-xs">
              <Clock className={`w-3.5 h-3.5 ${timerRemaining < 5 ? "text-red-500 animate-spin" : "text-neutral-500"}`} />
              <span className={timerRemaining < 5 ? "text-red-400 font-bold" : "text-neutral-300"}>
                {timerRemaining}s
              </span>
            </div>
          )}

          <div className="flex items-center gap-1 bg-black/40 px-1.5 md:px-3 py-1 md:py-1.5 rounded border border-neutral-900">
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span className="font-mono font-bold text-[9px] md:text-xs text-neutral-300">
              {score}
            </span>
          </div>
        </div>
      </div>

      {/* 2. CORE INTERACTIVE CANVAS ARENA */}
      <div 
        id="canvas-container" 
        className="flex-1 relative bg-black select-none overflow-hidden cursor-crosshair min-h-[350px]"
      >
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          onMouseMove={handleMouseMove}
          onTouchStart={handleCanvasTouchStart}
          onTouchMove={handleCanvasTouchMove}
          className="block w-full h-full touch-none"
        />

        {/* Target overlay watermark */}
        <div className="absolute top-4 left-4 font-mono text-[9px] text-neutral-700 select-none uppercase tracking-wider leading-none">
          ZONE: {config.environment} <br />
          MODE: {config.mode}
        </div>

        {/* 3. READY/INTRO POPUP OVERLAY SCREEN */}
        {gameState === "READY" && (
          <div className="absolute inset-0 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md z-20">
            <div className="max-w-md w-full bg-neutral-950 border border-red-950 p-6 rounded-xl text-center shadow-2xl space-y-5">
              <Skull className="w-12 h-12 text-red-600 mx-auto animate-pulse" />
              <div className="space-y-1">
                <h3 className="font-sans font-black text-lg text-red-100 tracking-tight uppercase">
                  Entering Level {levelNumber}: {config.environment}
                </h3>
                <p className="text-[11px] text-neutral-400 leading-normal font-sans">
                  The shadow creatures are approaching carrying corrupted translations. Select the matching German magical trigger before they leap up and drain your spiritual armor.
                </p>
              </div>

              {/* Instructions ledger card */}
              <div className="p-3 bg-red-950/20 border border-red-900/10 rounded-lg text-left text-xs space-y-2">
                <p className="font-mono text-[10px] text-red-400 uppercase font-bold tracking-wider">Instructions Ledger</p>
                <div className="flex justify-between items-center text-neutral-300">
                  <span>Match Translation:</span>
                  <span className="font-bold text-[11px] text-emerald-400">Correct match kills</span>
                </div>
                <div className="flex justify-between items-center text-neutral-300">
                  <span>Mistake penalty:</span>
                  <span className="text-red-500 font-bold">-15 HP and Enrage enemy</span>
                </div>
                {config.timerDuration !== 0 && (
                  <div className="flex justify-between items-center text-neutral-300">
                    <span>Task countdown:</span>
                    <span className="text-amber-500 font-bold">{config.timerDuration}s per wave</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-neutral-300">
                  <span>Mode Objectives:</span>
                  <span className="text-white font-bold">Defeat {config.requiredAnswers} targets</span>
                </div>
              </div>

              <div className="flex gap-3 justify-center">
                <button
                  id="btn-arena-trigger-start"
                  onClick={triggerStartBattle}
                  className="px-6 py-2.5 bg-red-800 hover:bg-red-700 text-white font-mono text-sm font-black rounded-lg shadow-lg shadow-red-900/40 border border-red-500 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                >
                  DEPART INTO COMBAT
                </button>
                <button
                  id="btn-arena-start-cancel"
                  onClick={onExit}
                  className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 font-mono text-sm rounded-lg border border-neutral-800 cursor-pointer"
                >
                  FLEE
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. LEARNING REVIEW CONTEXT CARD DRAWER */}
        {gameState === "REVIEW" && lastSelectedAnswer && currentTargetWord && (
          <div className="absolute inset-0 flex items-center justify-center p-4 bg-black/85 backdrop-blur-[2px] z-20">
            <div className="max-w-md w-full bg-neutral-950 border border-red-950 p-6 rounded-xl shadow-2xl relative animate-fade-in space-y-5">
              
              {/* Verdict outcome title */}
              <div className="text-center space-y-1">
                {isAnswerRight ? (
                  <span className="px-4 py-1.5 bg-emerald-950 border border-emerald-500 rounded text-emerald-400 font-mono text-xs font-black uppercase tracking-widest animate-pulse inline-block">
                    ✓ DIRECT EXORCISM HIT!
                  </span>
                ) : (
                  <span className="px-4 py-1.5 bg-red-950 border border-red-800 rounded text-red-500 font-mono text-xs font-black uppercase tracking-widest animate-pulse inline-block">
                    ☥ CORRUPTION ENGULFMENT!
                  </span>
                )}
                <p className="text-[10px] text-neutral-500 font-sans mt-3">
                  Let the spiritual energy restore while committing translation to memory
                </p>
              </div>

              {/* Parchment grimoire display */}
              <div className="bg-red-950/10 border border-red-900/10 rounded-lg p-4 space-y-3">
                <div className="flex justify-between items-center border-b border-red-900/20 pb-2">
                  <span className="font-mono text-[10px] text-red-500 font-bold uppercase">
                    English: {currentTargetWord.english}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-neutral-900 text-[9px] font-mono text-neutral-400 capitalize">
                    {currentTargetWord.category}
                  </span>
                </div>

                <div className="text-center py-2">
                  <p className="text-2xl font-black text-emerald-400 tracking-wide">
                    {currentTargetWord.gender && currentTargetWord.gender !== "none" && (
                      <span className="text-xs text-emerald-600 font-mono mr-1.5 uppercase">
                        {currentTargetWord.gender}
                      </span>
                    )}
                    {currentTargetWord.german}
                  </p>
                  <p className="font-mono text-xs text-amber-200 mt-1">
                    {currentTargetWord.pronunciation}
                  </p>
                </div>

                {/* Example sentence */}
                <div className="bg-neutral-900/80 p-3 rounded-lg border border-neutral-900 space-y-1">
                  <p className="text-xs text-neutral-200 font-sans leading-relaxed tracking-wide">
                    "{currentTargetWord.exampleSentence}"
                  </p>
                  <p className="text-[10px] text-neutral-500 font-sans italic">
                    ({currentTargetWord.exampleTranslation})
                  </p>
                </div>
              </div>

              {/* Trigger continuation CTA */}
              <button
                id="btn-arena-review-advance"
                onClick={handleNextRoundInReview}
                className="w-full py-3 bg-red-800 hover:bg-red-700 text-white font-mono text-sm font-black rounded-lg shadow-lg border border-red-500 hover:scale-[1.01] active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                RELEASE NEXT TRIPLE-WAVE
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 5. LEVEL COMPLETED SUMMARY CARD */}
        {gameState === "SUMMARY" && (
          <div className="absolute inset-0 flex items-center justify-center p-4 bg-black/95 backdrop-blur-md z-30">
            <div className="max-w-md w-full bg-neutral-950 border border-red-950 p-6 rounded-xl shadow-2xl space-y-6">
              <div className="text-center space-y-1">
                <Trophy className="w-12 h-12 text-amber-500 mx-auto animate-bounce" />
                <h3 className="font-sans font-black text-xl text-red-100 uppercase tracking-tight">
                  Zone Cleansed Successfully!
                </h3>
                <p className="text-xs text-neutral-400 font-sans">
                  The dark corruption of "{config.environment}" has receded. Accuracy records calculated.
                </p>
              </div>

              {/* Detailed statistical ledger */}
              <div className="bg-neutral-900/80 border border-red-950 rounded-lg p-4 space-y-3.5">
                <div className="flex items-center justify-between font-mono text-xs border-b border-neutral-800 pb-2">
                  <span className="text-neutral-500">ACCURACY VALUE:</span>
                  <span className="text-emerald-400 font-bold">
                    {totalShots > 0 ? Math.round((correctShots / totalShots) * 100) : 0}%
                  </span>
                </div>
                
                <div className="flex items-center justify-between font-mono text-xs border-b border-neutral-800 pb-2">
                  <span className="text-neutral-500">CLEANSED TARGETS:</span>
                  <span className="text-white font-bold">
                    {correctShots} Monsters
                  </span>
                </div>

                <div className="flex items-center justify-between font-mono text-xs border-b border-neutral-800 pb-2">
                  <span className="text-neutral-500">HIGHEST MULTIPLIER:</span>
                  <span className="text-amber-500 font-bold">
                    {maxCombo}x Combo
                  </span>
                </div>

                <div className="flex items-center justify-between font-mono text-xs border-b border-neutral-800 pb-2">
                  <span className="text-neutral-500">EXPERIENCE EARNED:</span>
                  <span className="text-emerald-400 font-bold">
                    +{xpEarned} XP
                  </span>
                </div>

                <div className="flex items-center justify-between font-mono text-xs pb-1">
                  <span className="text-neutral-500">STAR HONORS:</span>
                  <div className="flex items-center gap-1 bg-black/40 px-2 py-0.5 rounded border border-neutral-900">
                    {[1, 2, 3].map((starIdx) => {
                      const accuracy = totalShots > 0 ? (correctShots / totalShots) * 100 : 0;
                      let starsAwarded = 1;
                      if (accuracy >= 90 && health >= 75) starsAwarded = 3;
                      else if (accuracy >= 65 && health >= 40) starsAwarded = 2;

                      return (
                        <Star
                          key={starIdx}
                          className={`w-4 h-4 ${
                            starIdx <= starsAwarded 
                              ? "text-amber-500 fill-amber-500 drop-shadow-[0_0_4px_rgba(245,158,11,0.5)]" 
                              : "text-neutral-800"
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* List of learned words this round */}
              {sessionMastered.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-mono text-[9px] text-neutral-500 uppercase tracking-wider">Vocabulary Mastered into Soul:</p>
                  <div className="flex flex-wrap gap-1.5 max-h-16 overflow-y-auto bg-black/40 p-2 rounded border border-neutral-900 scrollbar-thin">
                    {Array.from(new Set(sessionMastered.map(w => w.german))).map(germanWord => (
                      <span key={germanWord} className="px-2 py-0.5 rounded bg-emerald-950/40 border border-emerald-900/30 text-emerald-400 font-mono text-[9px]">
                        {germanWord}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <button
                id="btn-arena-summary-close"
                onClick={handleSummaryAction}
                className="w-full py-3 bg-emerald-700 hover:bg-emerald-600 text-white font-mono text-sm font-black rounded-lg shadow-lg shadow-emerald-950 border border-emerald-500 hover:scale-[1.01] active:scale-95 transition-all cursor-pointer"
              >
                SECURE SAVES & CONTROLLER
              </button>
            </div>
          </div>
        )}

        {/* 6. GAMEOVER OVERLAY SCREEN */}
        {gameState === "GAMEOVER" && (
          <div className="absolute inset-0 flex items-center justify-center p-4 bg-black/95 backdrop-blur-md z-30">
            <div className="max-w-md w-full bg-neutral-950 border border-red-950 p-6 rounded-xl text-center shadow-2xl space-y-6">
              <Skull className="w-14 h-14 text-red-600 mx-auto animate-bounce" />
              <div className="space-y-2">
                <h3 className="font-sans font-black text-xl text-red-100 uppercase tracking-tight">
                  Your Soul Has Dissolved!
                </h3>
                <p className="text-xs text-neutral-400 font-sans">
                  The dark forces in "{config.environment}" overtook your active protections. Study the vocabulary spellbooks to restore power.
                </p>
              </div>

              <div className="flex gap-3 justify-center">
                <button
                  id="btn-arena-gameover-retry"
                  onClick={handleRestart}
                  className="px-6 py-2.5 bg-red-800 hover:bg-red-700 text-white font-mono text-sm font-black rounded-lg shadow-lg shadow-red-950 border border-red-500 hover:scale-105 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1"
                >
                  <RefreshCw className="w-4 h-4" />
                  TRY AGAIN
                </button>
                <button
                  id="btn-arena-gameover-quit"
                  onClick={onExit}
                  className="px-5 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 font-mono text-sm rounded-lg border border-neutral-800 cursor-pointer"
                >
                  ABANDON TO VILLAGE
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
export default Arena;
