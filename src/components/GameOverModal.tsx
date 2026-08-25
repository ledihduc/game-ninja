import React from 'react';
import { Activity, Award, Flame, Play, RefreshCw, Trophy, Utensils } from 'lucide-react';
import { GameStats } from '../types/game';

interface GameOverModalProps {
  stats: GameStats;
  squatCount: number;
  jumpCount: number;
  punchCount: number;
  onRestart: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  stats,
  squatCount,
  jumpCount,
  punchCount,
  onRestart,
}) => {
  // Determine Ninja title
  let ninjaTitle = 'ĐẦU BẾP TẬP SỰ 🍜';
  let titleBadgeColor = 'bg-white/10 text-neutral-200 border border-white/10';
  if (stats.score > 25000 || stats.caloriesBurned > 30) {
    ninjaTitle = '⚡ HUYỀN THOẠI NINJA RAMEN ⚡';
    titleBadgeColor = 'bg-gradient-to-r from-amber-400 to-rose-500 text-black font-black shadow-[0_0_20px_rgba(251,191,36,0.4)]';
  } else if (stats.score > 12000 || stats.caloriesBurned > 15) {
    ninjaTitle = '🔥 ĐẠI SƯ PHỤC VỤ TỐC ĐỘ 🔥';
    titleBadgeColor = 'bg-rose-500 text-white font-bold shadow-[0_0_15px_rgba(244,63,94,0.4)]';
  } else if (stats.score > 5000) {
    ninjaTitle = '⚔️ NINJA NẤU MÌ CHUYÊN NGHIỆP ⚔️';
    titleBadgeColor = 'bg-sky-500 text-black font-bold shadow-[0_0_15px_rgba(56,189,248,0.4)]';
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}m ${secs}s`;
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#06070b]/85 backdrop-blur-xl p-4">
      <div className="w-full max-w-lg bg-[#0d0f17]/95 border border-white/10 rounded-3xl p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.9)] flex flex-col items-center text-center">
        {/* Trophy / Ribbon */}
        <div className="relative mb-4">
          <div className="w-20 h-20 rounded-3xl bg-amber-500/10 border border-amber-400/40 flex items-center justify-center shadow-[0_0_30px_rgba(251,191,36,0.25)]">
            <Trophy className="w-10 h-10 text-amber-400 animate-bounce" />
          </div>
          <div className="absolute -inset-2 bg-amber-400/20 blur-xl rounded-full -z-10" />
        </div>

        {/* Title */}
        <div className={`px-4 py-1 rounded-full text-xs uppercase mb-2 font-mono tracking-wider ${titleBadgeColor}`}>
          {ninjaTitle}
        </div>
        <h2 className="text-3xl font-black text-white mb-1 tracking-tight">KẾT THÚC CA LÀM VIỆC!</h2>
        <p className="text-xs text-neutral-400 mb-6">
          Một buổi tập luyện Cardio & Phản xạ bùng nổ calo tuyệt vời!
        </p>

        {/* Big Score Card */}
        <div className="w-full bg-[#05060a] rounded-2xl p-4.5 border border-white/10 mb-5 shadow-inner">
          <div className="text-xs text-neutral-400 font-mono font-semibold mb-1 tracking-wider">TỔNG ĐIỂM ĐẠT ĐƯỢC</div>
          <div className="text-4xl sm:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 font-mono tracking-tight drop-shadow-[0_2px_15px_rgba(251,191,36,0.35)]">
            {stats.score.toLocaleString()}
          </div>
          <div className="text-xs text-amber-400 font-mono font-medium mt-2 flex items-center justify-center gap-2">
            <span>Max Combo: <strong className="text-white font-bold">{stats.maxCombo}x</strong> 🔥</span>
            <span>•</span>
            <span>Thời gian: <strong className="text-white font-bold">{formatTime(stats.timeSurvived)}</strong></span>
          </div>
        </div>

        {/* Workout Reps & Calorie Grid */}
        <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-6">
          {/* Calories */}
          <div className="bg-white/[0.03] p-3.5 rounded-2xl border border-white/5 flex flex-col items-center">
            <Activity className="w-5 h-5 text-orange-400 mb-1" />
            <div className="text-lg font-black text-white font-mono">{stats.caloriesBurned}</div>
            <div className="text-[11px] text-neutral-400">kcal tiêu hao</div>
          </div>

          {/* Squats */}
          <div className="bg-white/[0.03] p-3.5 rounded-2xl border border-white/5 flex flex-col items-center">
            <div className="text-base font-black text-sky-400 mb-0.5 font-mono">🔻 {squatCount}</div>
            <div className="text-xs font-semibold text-white">Squats</div>
            <div className="text-[10px] text-neutral-400">Né bom</div>
          </div>

          {/* Jumps */}
          <div className="bg-white/[0.03] p-3.5 rounded-2xl border border-white/5 flex flex-col items-center">
            <div className="text-base font-black text-amber-400 mb-0.5 font-mono">🔺 {jumpCount}</div>
            <div className="text-xs font-semibold text-white">Bật Nhảy</div>
            <div className="text-[10px] text-neutral-400">Bắt topping</div>
          </div>

          {/* Punches */}
          <div className="bg-white/[0.03] p-3.5 rounded-2xl border border-white/5 flex flex-col items-center">
            <div className="text-base font-black text-rose-400 mb-0.5 font-mono">🥊 {punchCount}</div>
            <div className="text-xs font-semibold text-white">Cú Đấm</div>
            <div className="text-[10px] text-neutral-400">Nhào bột mì</div>
          </div>
        </div>

        {/* Restart Button */}
        <button
          id="btn-play-again"
          onClick={onRestart}
          className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 hover:from-red-500 hover:to-amber-400 text-white font-black text-base shadow-[0_0_30px_rgba(244,63,94,0.4)] flex items-center justify-center gap-2 transform active:scale-98 transition-all border border-white/20 cursor-pointer"
        >
          <RefreshCw className="w-5 h-5" />
          CHƠI TIẾP VÁN MỚI (RESTART)
        </button>
      </div>
    </div>
  );
};
