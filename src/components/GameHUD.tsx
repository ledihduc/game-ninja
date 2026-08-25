import React from 'react';
import { Flame, Heart, Volume2, VolumeX, Zap, Timer, Award, Activity } from 'lucide-react';
import { GameStats, GameState, PlayerActionState } from '../types/game';
import { sound } from '../utils/audio';

interface GameHUDProps {
  stats: GameStats;
  gameState: GameState;
  feverTimeLeft: number;
  restTimeLeft: number;
  playerAction: PlayerActionState;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  stats,
  gameState,
  feverTimeLeft,
  restTimeLeft,
  playerAction,
  isMuted,
  onToggleMute,
}) => {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="w-full flex flex-col gap-3">
      {/* Top Main Status Bar */}
      <div className="flex items-center justify-between bg-[#0d0f17]/90 backdrop-blur-xl px-5 py-3.5 rounded-2xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
        {/* Left: Health (HP) */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: stats.maxHp }).map((_, i) => (
              <div
                key={i}
                className={`p-1.5 rounded-xl border transition-all duration-300 ${
                  i < stats.hp
                    ? 'bg-rose-950/80 border-rose-500/80 text-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.4)] scale-100'
                    : 'bg-neutral-900/60 border-neutral-800 text-neutral-600 opacity-40 scale-90'
                }`}
              >
                <Heart
                  className={`w-5 h-5 ${
                    i < stats.hp ? 'fill-rose-500 animate-pulse' : ''
                  }`}
                />
              </div>
            ))}
          </div>

          <div className="hidden sm:block h-6 w-px bg-white/10 mx-1" />

          {/* Time Survived */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-neutral-300 text-xs font-mono font-bold">
            <Timer className="w-4 h-4 text-amber-400" />
            <span>{formatTime(stats.timeSurvived)}</span>
          </div>
        </div>

        {/* Center: Score & Multiplier */}
        <div className="flex flex-col items-center">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 tracking-tight font-mono drop-shadow-[0_2px_10px_rgba(251,191,36,0.3)]">
              {stats.score.toLocaleString()}
            </span>
            <span className="text-xs font-black text-amber-400 tracking-wider font-mono">ĐIỂM</span>
          </div>

          {/* Multiplier badge */}
          <div className="flex items-center gap-2 text-xs font-bold mt-0.5">
            <span className="text-neutral-400 text-[11px]">Combo:</span>
            <span className="text-sky-400 font-mono font-black">{stats.combo}x</span>
            <span
              className={`px-2 py-0.5 rounded-md font-mono font-black text-[10px] uppercase tracking-wider ${
                stats.multiplier >= 4
                  ? 'bg-gradient-to-r from-rose-500 to-orange-500 text-white animate-bounce shadow-[0_0_12px_rgba(244,63,94,0.5)]'
                  : stats.multiplier >= 2
                  ? 'bg-amber-400 text-neutral-950 shadow-[0_0_10px_rgba(251,191,36,0.4)]'
                  : 'bg-white/5 text-neutral-400 border border-white/5'
              }`}
            >
              x{stats.multiplier} BONUS
            </span>
          </div>
        </div>

        {/* Right: Workout Calories & Mute Button */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-950/70 border border-orange-500/40 text-orange-300 text-xs font-mono font-bold shadow-[0_0_15px_rgba(249,115,22,0.15)]">
            <Activity className="w-4 h-4 text-orange-400" />
            <span>{stats.caloriesBurned} kcal</span>
          </div>

          <button
            id="btn-toggle-sound"
            onClick={onToggleMute}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 text-neutral-300 border border-white/10 hover:border-white/20 transition-all cursor-pointer"
            title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-neutral-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
          </button>
        </div>
      </div>

      {/* Second Row: Fever Gauge / Combo Progress & Workout Reps */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Fever Progress Bar */}
        <div className="md:col-span-2 bg-[#0d0f17]/85 backdrop-blur-xl px-4 py-2.5 rounded-2xl border border-white/10 flex items-center gap-3 shadow-md shadow-black/30">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 whitespace-nowrap font-mono">
            <Flame className={`w-4 h-4 ${gameState === 'FEVER' ? 'text-rose-500 animate-spin' : 'text-amber-400'}`} />
            <span>{gameState === 'FEVER' ? `FEVER: ${feverTimeLeft}s` : 'FEVER GAUGE'}</span>
          </div>

          <div className="flex-1 h-3.5 bg-black/60 rounded-full overflow-hidden p-0.5 border border-white/10 relative">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                gameState === 'FEVER'
                  ? 'bg-gradient-to-r from-orange-500 via-rose-500 to-amber-300 animate-pulse shadow-[0_0_12px_rgba(244,63,94,0.6)]'
                  : 'bg-gradient-to-r from-amber-500 to-orange-400 shadow-[0_0_8px_rgba(245,158,11,0.4)]'
              }`}
              style={{
                width:
                  gameState === 'FEVER'
                    ? `${(feverTimeLeft / 10) * 100}%`
                    : `${Math.min(100, (stats.combo / 20) * 100)}%`,
              }}
            />
          </div>
          <span className="text-[11px] font-mono text-neutral-400 font-semibold">
            {gameState === 'FEVER' ? `${feverTimeLeft}s còn lại` : `${Math.min(20, stats.combo)}/20 Combo`}
          </span>
        </div>

        {/* Workout Reps Counter (Squat / Jump / Punch) */}
        <div className="bg-[#0d0f17]/85 backdrop-blur-xl px-4 py-2.5 rounded-2xl border border-white/10 flex items-center justify-between text-xs font-semibold text-neutral-300 shadow-md shadow-black/30">
          <div className="flex items-center gap-1.5">
            <span className="text-sky-400 font-bold font-mono">Squats:</span>
            <span className="font-mono text-white font-black">{playerAction.squatCountTotal}</span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-1.5">
            <span className="text-amber-400 font-bold font-mono">Jumps:</span>
            <span className="font-mono text-white font-black">{playerAction.jumpCountTotal}</span>
          </div>
          <div className="h-4 w-px bg-white/10" />
          <div className="flex items-center gap-1.5">
            <span className="text-rose-400 font-bold font-mono">Punches:</span>
            <span className="font-mono text-white font-black">{playerAction.punchCountTotal}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
