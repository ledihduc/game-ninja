import React, { useEffect, useState } from 'react';
import { Coffee, HeartPulse, Wind } from 'lucide-react';
import { sound } from '../utils/audio';

interface RestZoneOverlayProps {
  timeLeft: number;
}

export const RestZoneOverlay: React.FC<RestZoneOverlayProps> = ({ timeLeft }) => {
  const [breathPhase, setBreathPhase] = useState<'INHALE' | 'EXHALE'>('INHALE');

  useEffect(() => {
    sound.playWaterBoil();
    const interval = setInterval(() => {
      setBreathPhase((prev) => (prev === 'INHALE' ? 'EXHALE' : 'INHALE'));
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#06070b]/85 backdrop-blur-xl p-6 text-center text-white">
      {/* Calm Water & Steam Icon */}
      <div className="relative mb-5">
        <div className="w-24 h-24 rounded-3xl bg-[#081b2d]/80 border border-sky-400/40 flex items-center justify-center shadow-[0_0_30px_rgba(56,189,248,0.25)]">
          <Coffee className="w-10 h-10 text-sky-300 animate-bounce" />
        </div>
        {/* Steam Ring */}
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex gap-1.5">
          <div className="w-1.5 h-6 bg-sky-200/70 rounded-full animate-pulse" />
          <div className="w-1.5 h-9 bg-sky-200/80 rounded-full animate-pulse delay-100" />
          <div className="w-1.5 h-6 bg-sky-200/70 rounded-full animate-pulse delay-200" />
        </div>
      </div>

      <h2 className="text-2xl sm:text-3xl font-black text-amber-300 mb-2 font-mono tracking-tight">
        ⏳ ĐỢI NƯỚC SÔI... NGHỈ HỒI SỨC!
      </h2>
      <p className="text-sm text-neutral-300 max-w-md mb-6 leading-relaxed">
        Nồi nước dùng đang sôi sùng sục! Hãy hít thở sâu, điều hòa nhịp tim và chuẩn bị cho đợt khách tiếp theo.
      </p>

      {/* Deep Breathing Guide Circle */}
      <div className="flex flex-col items-center gap-2.5 mb-6">
        <div
          className={`w-28 h-28 rounded-full border-4 flex items-center justify-center transition-all duration-[4000ms] ease-in-out shadow-lg ${
            breathPhase === 'INHALE'
              ? 'scale-125 border-emerald-400 bg-emerald-950/40 text-emerald-300 shadow-[0_0_25px_rgba(52,211,153,0.35)]'
              : 'scale-90 border-sky-400 bg-sky-950/40 text-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.25)]'
          }`}
        >
          <div className="text-center">
            <Wind className="w-6 h-6 mx-auto mb-1 opacity-90" />
            <span className="text-xs font-mono font-black uppercase tracking-wider">
              {breathPhase === 'INHALE' ? 'HÍT VÀO' : 'THỞ RA'}
            </span>
          </div>
        </div>
        <span className="text-xs text-neutral-400 flex items-center gap-1.5">
          <HeartPulse className="w-4 h-4 text-rose-400 animate-pulse" />
          Điều hòa nhịp tim & cơ bắp
        </span>
      </div>

      {/* Countdown Badge */}
      <div className="px-5 py-2 rounded-2xl bg-white/5 border border-white/10 text-xs font-mono font-bold text-amber-300 shadow-md">
        Trở lại chiến đấu sau <strong className="text-amber-400 text-sm font-black">{timeLeft}s</strong>
      </div>
    </div>
  );
};
