import React from 'react';
import { Flame, Sparkles } from 'lucide-react';

interface FeverOverlayProps {
  timeLeft: number;
}

export const FeverOverlay: React.FC<FeverOverlayProps> = ({ timeLeft }) => {
  return (
    <div className="absolute inset-0 pointer-events-none z-30 flex flex-col items-center justify-between p-6">
      {/* Red/Gold Flaming Border Glow */}
      <div className="absolute inset-0 border-4 border-rose-500/80 shadow-[inset_0_0_80px_rgba(244,63,94,0.45)] animate-pulse rounded-3xl" />

      {/* Top Banner */}
      <div className="flex items-center gap-3.5 px-7 py-3 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 text-white shadow-[0_0_35px_rgba(244,63,94,0.5)] border border-amber-300/60 animate-bounce">
        <Flame className="w-6 h-6 text-yellow-300 animate-spin" />
        <div className="text-center">
          <h2 className="text-lg sm:text-xl font-black tracking-widest uppercase text-yellow-200 font-mono drop-shadow-md">
            🔥 FEVER TIME - GIỜ KHÁCH ĐÔNG! 🔥
          </h2>
          <p className="text-xs font-bold text-white/95 tracking-wide">
            ĐẤM LIÊN TỤC (RAPID PUNCHES) ĐỂ NHÀO BỘT PHỤC VỤ HÀNG LOẠT! x5 ĐIỂM!
          </p>
        </div>
        <Sparkles className="w-6 h-6 text-yellow-300" />
      </div>

      {/* Big Countdown Timer */}
      <div className="flex flex-col items-center justify-center w-20 h-20 rounded-2xl bg-[#0d0f17]/90 border border-amber-400/60 backdrop-blur-xl shadow-[0_0_30px_rgba(251,191,36,0.35)]">
        <span className="text-3xl font-black text-amber-300 font-mono tracking-tight">
          {timeLeft}s
        </span>
      </div>
    </div>
  );
};
