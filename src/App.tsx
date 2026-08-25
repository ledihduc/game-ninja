/**
 * Ninja Phục Vụ Ramen - Exergaming AI
 * Main Game Application & State Orchestrator
 */

import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Activity,
  Award,
  BookOpen,
  Camera,
  Flame,
  Gamepad2,
  Heart,
  Info,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  CalibrationData,
  GameState,
  GameStats,
  Obstacle,
  ObstacleType,
  PlayerActionState,
} from './types/game';
import { sound } from './utils/audio';
import { calculateCalories } from './utils/calorieCalculator';
import { poseEngine } from './utils/poseDetector';
import { CodeArchitectureViewer } from './components/CodeArchitectureViewer';
import { FeverOverlay } from './components/FeverOverlay';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { NinjaCanvas } from './components/NinjaCanvas';
import { PoseCameraOverlay } from './components/PoseCameraOverlay';
import { RestZoneOverlay } from './components/RestZoneOverlay';

export default function App() {
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [isMuted, setIsMuted] = useState(false);
  const [isArchViewerOpen, setIsArchViewerOpen] = useState(false);

  // Game Statistics
  const [stats, setStats] = useState<GameStats>({
    score: 0,
    combo: 0,
    maxCombo: 0,
    multiplier: 1,
    hp: 3,
    maxHp: 3,
    feverGauge: 0,
    timeSurvived: 0,
    caloriesBurned: 0,
    bowlsServed: 0,
    bombsDodged: 0,
    ingredientsCaught: 0,
    doughKneaded: 0,
  });

  // Action State from AI or Keys
  const [playerAction, setPlayerAction] = useState<PlayerActionState>({
    currentAction: 'NONE',
    isSquatting: false,
    squatDepth: 0,
    isJumping: false,
    jumpHeight: 0,
    isPunching: false,
    punchSide: 'NONE',
    punchCountTotal: 0,
    squatCountTotal: 0,
    jumpCountTotal: 0,
    confidence: 1,
    rawMetrics: {
      hipY: 0.6,
      shoulderY: 0.35,
      headY: 0.25,
      leftWristSpeed: 0,
      rightWristSpeed: 0,
      leftArmExtension: 0,
      rightArmExtension: 0,
      baselineHipY: 0.6,
      baselineShoulderY: 0.35,
    },
  });

  // Obstacle Queue
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);

  // Timers
  const [feverTimeLeft, setFeverTimeLeft] = useState<number>(10);
  const [restTimeLeft, setRestTimeLeft] = useState<number>(8);
  const lastSpawnTimeRef = useRef<number>(performance.now());
  const nextRestCheckpointRef = useRef<number>(60); // 60s rest trigger

  // Start game flow
  const handleStartGame = () => {
    sound.playTaiko(1.2);
    setStats({
      score: 0,
      combo: 0,
      maxCombo: 0,
      multiplier: 1,
      hp: 3,
      maxHp: 3,
      feverGauge: 0,
      timeSurvived: 0,
      caloriesBurned: 0,
      bowlsServed: 0,
      bombsDodged: 0,
      ingredientsCaught: 0,
      doughKneaded: 0,
    });
    setObstacles([]);
    nextRestCheckpointRef.current = 60;

    // Trigger calibration phase first for 3 seconds
    setGameState('CALIBRATING');
    setTimeout(() => {
      setGameState('PLAYING');
      sound.playTaiko(1.5);
    }, 3000);
  };

  // Keyboard Simulation Listeners (for quick testing / fallback)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();

      if (key === 's' || key === 'arrowdown') {
        // Squat
        const action = poseEngine.triggerManualAction('SQUAT');
        setPlayerAction(action);
      } else if (key === 'w' || key === ' ' || key === 'arrowup') {
        // Jump
        const action = poseEngine.triggerManualAction('JUMP_REACH');
        setPlayerAction(action);
      } else if (key === 'j' || key === 'k' || key === 'f') {
        // Punch
        const action = poseEngine.triggerManualAction('PUNCH');
        setPlayerAction(action);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 's' || key === 'arrowdown') {
        setPlayerAction((prev) => ({
          ...prev,
          isSquatting: false,
          currentAction: 'NONE',
        }));
      } else if (key === 'w' || key === ' ' || key === 'arrowup') {
        setPlayerAction((prev) => ({
          ...prev,
          isJumping: false,
          currentAction: 'NONE',
        }));
      } else if (key === 'j' || key === 'k' || key === 'f') {
        setPlayerAction((prev) => ({
          ...prev,
          isPunching: false,
          currentAction: 'NONE',
        }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Main Survival Timer & Rest Pacing Engine
  useEffect(() => {
    if (gameState !== 'PLAYING' && gameState !== 'FEVER') return;

    const timer = setInterval(() => {
      setStats((prev) => {
        const nextTime = prev.timeSurvived + 1;
        const cals = calculateCalories(
          playerAction.squatCountTotal,
          playerAction.jumpCountTotal,
          playerAction.punchCountTotal,
          nextTime
        );

        // Check if time to trigger "Đợi nước sôi" Rest Zone (every 60s)
        if (
          gameState === 'PLAYING' &&
          nextTime >= nextRestCheckpointRef.current &&
          nextTime % 60 === 0
        ) {
          setGameState('REST');
          setRestTimeLeft(8);
          nextRestCheckpointRef.current += 60;
        }

        return {
          ...prev,
          timeSurvived: nextTime,
          caloriesBurned: cals,
        };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState, playerAction]);

  // Fever Countdown Timer
  useEffect(() => {
    if (gameState !== 'FEVER') return;

    const feverTimer = setInterval(() => {
      setFeverTimeLeft((prev) => {
        if (prev <= 1) {
          setGameState('PLAYING');
          return 10;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(feverTimer);
  }, [gameState]);

  // Rest Zone Countdown Timer
  useEffect(() => {
    if (gameState !== 'REST') return;

    const restTimer = setInterval(() => {
      setRestTimeLeft((prev) => {
        if (prev <= 1) {
          setGameState('PLAYING');
          sound.playTaiko(1.3);
          return 8;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(restTimer);
  }, [gameState]);

  // Obstacle Spawner Loop with Progressive Difficulty Scaling
  useEffect(() => {
    if (gameState !== 'PLAYING' && gameState !== 'FEVER') return;

    let animId = 0;

    const spawnLoop = (now: number) => {
      const timeSurvived = stats.timeSurvived;

      // Base parameters
      const speedMultiplier = 1.0 + Math.min(1.4, timeSurvived / 85.0);
      const baseSpeed = (gameState === 'FEVER' ? 0.48 : 0.36) * speedMultiplier;

      // Dynamic Spawn Interval
      const spawnDelay =
        gameState === 'FEVER'
          ? 380 // Rapid bowls during Fever
          : Math.max(850, 2300 - timeSurvived * 14);

      if (now - lastSpawnTimeRef.current >= spawnDelay) {
        lastSpawnTimeRef.current = now;

        // Obstacle Selection
        let type: ObstacleType = 'SMOKE_BOMB';
        let actualType: 'SMOKE_BOMB' | 'CHASHU_PORK' | 'AJITSUKE_EGG' | 'DOUGH_BOWL' =
          'SMOKE_BOMB';
        let laneY = 0.32; // Default head level for bomb

        if (gameState === 'FEVER') {
          // Fever mode: rain of dough bowls & golden ingredients
          type = 'DOUGH_BOWL';
          actualType = 'DOUGH_BOWL';
          laneY = 0.45 + (Math.random() - 0.5) * 0.2;
        } else {
          // Normal mode weighted selection
          const rand = Math.random();

          // Fake-out probability increases after 40 seconds
          const allowFakeOut = timeSurvived > 40 && Math.random() < 0.25;

          if (allowFakeOut) {
            type = 'FAKE_OUT';
            actualType = Math.random() > 0.5 ? 'AJITSUKE_EGG' : 'CHASHU_PORK';
            laneY = 0.32;
          } else if (rand < 0.38) {
            // Smoke bomb (SQUAT)
            type = 'SMOKE_BOMB';
            actualType = 'SMOKE_BOMB';
            laneY = 0.32;
          } else if (rand < 0.72) {
            // Meat or Egg (JUMP & REACH)
            const isMeat = Math.random() > 0.5;
            type = isMeat ? 'CHASHU_PORK' : 'AJITSUKE_EGG';
            actualType = type;
            laneY = 0.24;
          } else {
            // Dough bowl (PUNCH)
            type = 'DOUGH_BOWL';
            actualType = 'DOUGH_BOWL';
            laneY = 0.55;
          }
        }

        const newObs: Obstacle = {
          id: Math.random().toString(36).substring(7),
          type,
          actualType,
          x: 1.1,
          y: laneY,
          speed: baseSpeed,
          width: 0.1,
          height: 0.1,
          hit: false,
          missed: false,
          requiredPunches: gameState === 'FEVER' ? 1 : 2,
          punchesReceived: 0,
        };

        setObstacles((prev) => [...prev.slice(-15), newObs]);
      }

      animId = requestAnimationFrame(spawnLoop);
    };

    animId = requestAnimationFrame(spawnLoop);
    return () => cancelAnimationFrame(animId);
  }, [gameState, stats.timeSurvived]);

  // Handle Resolution of Obstacle from NinjaCanvas
  const handleObstacleResolved = (
    obs: Obstacle,
    outcome: 'DODGE' | 'CATCH' | 'PUNCH_HIT' | 'HIT_BOMB' | 'MISS'
  ) => {
    if (outcome === 'HIT_BOMB') {
      // Took damage!
      setStats((prev) => {
        const nextHp = prev.hp - 1;
        if (nextHp <= 0) {
          setGameState('GAME_OVER');
        }
        return {
          ...prev,
          hp: Math.max(0, nextHp),
          combo: 0,
          multiplier: 1,
        };
      });
    } else if (outcome === 'DODGE' || outcome === 'CATCH' || outcome === 'PUNCH_HIT') {
      // Successful action!
      setStats((prev) => {
        const newCombo = prev.combo + 1;
        const newMaxCombo = Math.max(prev.maxCombo, newCombo);

        // Multiplier tiers: 1x, 2x (5+), 3x (10+), 4x (15+), 5x (20+)
        let mult = 1;
        if (newCombo >= 20 || gameState === 'FEVER') mult = 5;
        else if (newCombo >= 15) mult = 4;
        else if (newCombo >= 10) mult = 3;
        else if (newCombo >= 5) mult = 2;

        const baseScore = outcome === 'DODGE' ? 150 : outcome === 'CATCH' ? 200 : 250;
        const addedScore = baseScore * mult;

        sound.playComboUp(newCombo);

        // Trigger Fever Mode if reached 20 combo
        if (newCombo >= 20 && gameState !== 'FEVER') {
          setGameState('FEVER');
          setFeverTimeLeft(10);
          sound.playFeverGong();
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
          });
        }

        return {
          ...prev,
          score: prev.score + addedScore,
          combo: newCombo,
          maxCombo: newMaxCombo,
          multiplier: mult,
          bowlsServed: prev.bowlsServed + (outcome === 'CATCH' || outcome === 'PUNCH_HIT' ? 1 : 0),
          bombsDodged: prev.bombsDodged + (outcome === 'DODGE' ? 1 : 0),
          ingredientsCaught: prev.ingredientsCaught + (outcome === 'CATCH' ? 1 : 0),
          doughKneaded: prev.doughKneaded + (outcome === 'PUNCH_HIT' ? 1 : 0),
        };
      });
    } else if (outcome === 'MISS') {
      // Missed ingredient or dough (combo breaks, no damage)
      setStats((prev) => ({
        ...prev,
        combo: 0,
        multiplier: 1,
      }));
    }
  };

  return (
    <div className="min-h-screen bg-[#06070b] bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(225,29,72,0.14),rgba(0,0,0,0))] text-neutral-100 flex flex-col font-sans select-none overflow-x-hidden">
      {/* Top Navbar */}
      <header className="w-full bg-[#0d0f17]/85 backdrop-blur-xl border-b border-white/10 px-4 sm:px-8 py-3.5 flex items-center justify-between z-20 sticky top-0 shadow-lg shadow-black/40">
        <div className="flex items-center gap-3.5">
          <div className="relative">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-red-600 via-rose-500 to-amber-400 flex items-center justify-center text-2xl shadow-lg shadow-rose-600/40 border border-white/20">
              🍜
            </div>
            <span className="absolute -bottom-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-black"></span>
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2">
                NINJA PHỤC VỤ RAMEN
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-[10px] font-mono font-bold tracking-wide shadow-[0_0_10px_rgba(251,191,36,0.15)]">
                AI EXERGAMING • MEDIAPIPE
              </span>
            </div>
            <p className="text-xs text-neutral-400 font-medium">
              Endless Cardio & Reflex Workout với Camera AI Pose Tracking thời gian thực
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            id="btn-view-architecture"
            onClick={() => setIsArchViewerOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 active:bg-white/15 text-xs font-bold text-amber-300 border border-amber-400/20 hover:border-amber-400/40 transition-all shadow-sm shadow-amber-500/5 hover:shadow-[0_0_15px_rgba(251,191,36,0.15)]"
          >
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span className="hidden md:inline">Kiến Trúc & Code AI</span>
          </button>

          {gameState !== 'MENU' && gameState !== 'GAME_OVER' && (
            <button
              id="btn-reset-game"
              onClick={handleStartGame}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-neutral-300 border border-white/10 hover:border-white/20 transition-all active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Chơi Lại</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Game Stage */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5 flex flex-col gap-4">
        {/* HUD Bar */}
        {gameState !== 'MENU' && (
          <GameHUD
            stats={stats}
            gameState={gameState}
            feverTimeLeft={feverTimeLeft}
            restTimeLeft={restTimeLeft}
            playerAction={playerAction}
            isMuted={isMuted}
            onToggleMute={() => {
              const muted = sound.toggleMute();
              setIsMuted(muted);
            }}
          />
        )}

        {/* Center Grid: Game Canvas + AI Camera Feed */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[460px]">
          {/* Main 2.5D Ninja Stage Canvas */}
          <div className="lg:col-span-8 relative min-h-[380px] sm:min-h-[440px] flex rounded-3xl overflow-hidden shadow-[0_12px_45px_rgba(0,0,0,0.8)] bg-[#0a0c14] border border-white/10">
            {/* Canvas Runner Engine */}
            <NinjaCanvas
              gameState={gameState}
              playerAction={playerAction}
              obstacles={obstacles}
              onObstacleResolved={handleObstacleResolved}
              combo={stats.combo}
              multiplier={stats.multiplier}
            />

            {/* Menu Landing Screen Overlay */}
            {gameState === 'MENU' && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#06070b]/85 backdrop-blur-md p-6 text-center">
                <div className="relative mb-3">
                  <div className="text-5xl animate-bounce">🥷🍜</div>
                  <div className="absolute -inset-2 bg-gradient-to-r from-red-600/30 to-amber-500/30 blur-xl rounded-full -z-10" />
                </div>
                <h2 className="text-3xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-rose-400 to-orange-400 mb-2 tracking-tight">
                  NINJA PHỤC VỤ RAMEN
                </h2>
                <p className="text-xs sm:text-sm text-neutral-300 max-w-md mb-6 leading-relaxed">
                  Đứng trước Camera và vận động toàn thân! Nhảy bắt thịt, ngồi xổm né bom và đấm liên tục để nhào bột ramen!
                </p>

                {/* 3 Main Action Cards */}
                <div className="grid grid-cols-3 gap-3 w-full max-w-lg mb-7 text-xs">
                  <div className="p-3.5 rounded-2xl bg-[#081b2d]/70 border border-sky-500/30 text-center shadow-lg shadow-sky-950/40 hover:border-sky-400/60 transition-colors">
                    <div className="text-2xl mb-1.5">🔻</div>
                    <div className="font-mono font-bold text-sky-300 text-xs sm:text-sm">SQUAT</div>
                    <div className="text-[11px] text-neutral-400 mt-0.5">Né bom khói</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#2a1705]/70 border border-amber-500/30 text-center shadow-lg shadow-amber-950/40 hover:border-amber-400/60 transition-colors">
                    <div className="text-2xl mb-1.5">🔺</div>
                    <div className="font-mono font-bold text-amber-300 text-xs sm:text-sm">BẬT NHẢY</div>
                    <div className="text-[11px] text-neutral-400 mt-0.5">Bắt topping</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#2d0914]/70 border border-rose-500/30 text-center shadow-lg shadow-rose-950/40 hover:border-rose-400/60 transition-colors">
                    <div className="text-2xl mb-1.5">🥊</div>
                    <div className="font-mono font-bold text-rose-300 text-xs sm:text-sm">ĐẤM NHANH</div>
                    <div className="text-[11px] text-neutral-400 mt-0.5">Nhào bột mì</div>
                  </div>
                </div>

                {/* Start Workout Button */}
                <button
                  id="btn-start-game"
                  onClick={handleStartGame}
                  className="px-8 py-4 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 hover:from-red-500 hover:via-rose-500 hover:to-amber-400 text-white font-black text-base shadow-[0_0_30px_rgba(244,63,94,0.4)] hover:shadow-[0_0_40px_rgba(244,63,94,0.6)] flex items-center gap-2.5 transform active:scale-95 transition-all border border-white/20 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-white text-white" />
                  BẮT ĐẦU TẬP LUYỆN (START GAME)
                </button>
              </div>
            )}

            {/* Fever Time Overlay */}
            {gameState === 'FEVER' && <FeverOverlay timeLeft={feverTimeLeft} />}

            {/* Rest Zone Overlay ("Đợi nước sôi") */}
            {gameState === 'REST' && <RestZoneOverlay timeLeft={restTimeLeft} />}

            {/* Game Over Modal */}
            {gameState === 'GAME_OVER' && (
              <GameOverModal
                stats={stats}
                squatCount={playerAction.squatCountTotal}
                jumpCount={playerAction.jumpCountTotal}
                punchCount={playerAction.punchCountTotal}
                onRestart={handleStartGame}
              />
            )}
          </div>

          {/* Right Column: AI Pose Tracking Webcam & Gesture Metrics */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {/* Real-time Pose Camera */}
            <PoseCameraOverlay
              gameState={gameState}
              onActionDetected={(action) => setPlayerAction(action)}
              onCalibrationComplete={(cal) => {
                setGameState('PLAYING');
                sound.playCatch();
              }}
              onRequestCalibrate={() => setGameState('CALIBRATING')}
            />

            {/* Gesture & Training Guide Panel */}
            <div className="flex-1 bg-[#0d0f17]/85 backdrop-blur-xl rounded-2xl p-4 sm:p-5 border border-white/10 flex flex-col justify-between text-xs space-y-3.5 shadow-xl shadow-black/40">
              <div>
                <h4 className="font-bold text-amber-300 flex items-center gap-2 mb-3 text-xs sm:text-sm">
                  <Gamepad2 className="w-4 h-4 text-amber-400" />
                  Hướng Dẫn Nhận Diện Cử Chỉ AI
                </h4>
                <div className="space-y-2.5 text-neutral-300">
                  <div className="flex items-start gap-2.5 p-2 rounded-xl bg-white/[0.03] border border-white/5">
                    <span className="px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-300 font-mono font-bold text-[10px] tracking-wide">
                      SQUAT
                    </span>
                    <span className="leading-snug text-neutral-300">Hạ thấp Hông & Vai để cúi người né quả bom bay ngang đầu.</span>
                  </div>
                  <div className="flex items-start gap-2.5 p-2 rounded-xl bg-white/[0.03] border border-white/5">
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 font-mono font-bold text-[10px] tracking-wide">
                      JUMP
                    </span>
                    <span className="leading-snug text-neutral-300">Bật nhảy và vươn 2 tay qua đầu để chộp lấy Thịt Chashu & Trứng.</span>
                  </div>
                  <div className="flex items-start gap-2.5 p-2 rounded-xl bg-white/[0.03] border border-white/5">
                    <span className="px-2 py-0.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-300 font-mono font-bold text-[10px] tracking-wide">
                      PUNCH
                    </span>
                    <span className="leading-snug text-neutral-300">Tung nắm đấm nhanh liên tục về phía trước để nhào bột ramen.</span>
                  </div>
                </div>
              </div>

              {/* Fake-out & Fever Tips */}
              <div className="p-3 rounded-xl bg-black/40 border border-white/5 text-[11px] text-neutral-400 space-y-1.5">
                <p className="font-bold text-rose-400 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-rose-400" />
                  Mẹo Sống Sót:
                </p>
                <p className="leading-relaxed">
                  • Cảnh giác <strong>Vật thể Biến hình</strong>: Trứng vàng có thể đột ngột biến thành Bom khi gần tới!
                </p>
                <p className="leading-relaxed">
                  • Đạt <strong>20 Combo</strong> để mở <strong>Fever Time</strong> đấm x5 điểm!
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Code & Logic Architecture Documentation Modal */}
      <CodeArchitectureViewer
        isOpen={isArchViewerOpen}
        onClose={() => setIsArchViewerOpen(false)}
      />
    </div>
  );
}
