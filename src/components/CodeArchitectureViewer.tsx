import React, { useState } from 'react';
import { BookOpen, Check, Code, Cpu, Layers, Play, Sparkles, X } from 'lucide-react';

interface CodeArchitectureViewerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CodeArchitectureViewer: React.FC<CodeArchitectureViewerProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'STATEMACHINE' | 'POSE_ALGO' | 'GAMELOOP'>('STATEMACHINE');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const stateMachineCode = `// ==========================================================
// 1. STATE MACHINE QUẢN LÝ TRẠNG THÁI GAME (Ninja Phục Vụ Ramen)
// ==========================================================
export type GameState = 
  | 'MENU'         // Màn hình chính, hướng dẫn tư thế & khởi động camera
  | 'CALIBRATING'  // Hiệu chỉnh 3s: lấy baseline chiều cao cơ thể người chơi
  | 'PLAYING'      // Vòng lặp chính: spawn vật thể (Bom, Thịt, Trứng, Bát bột)
  | 'FEVER'        // Giờ Khách Đông (10s): đấm nhào bột liên tục x5 điểm
  | 'REST'         // Quãng nghỉ 8s sau mỗi 60s ("Đợi nước sôi" hồi phục nhịp tim)
  | 'GAME_OVER';   // Hết máu (HP = 0) -> Tổng kết calo, reps và xếp hạng

// Chuyển đổi trạng thái (State Transition Rules):
// [MENU] -> click "Bắt đầu" -> [CALIBRATING] (Lấy mốc cơ thể 3s)
// [CALIBRATING] -> Hoàn tất -> [PLAYING]
// [PLAYING] -> Combo >= 20 -> [FEVER] (Thời gian 10s -> Hết giờ về lại [PLAYING])
// [PLAYING] -> TimeSurvived % 60 === 0 -> [REST] (8s -> Quay lại [PLAYING])
// [PLAYING / FEVER] -> HP <= 0 -> [GAME_OVER]`;

  const poseAlgoCode = `// ==========================================================
// 2. GIẢI THUẬT NHẬN DIỆN POSE TRACKING (MediaPipe Tasks Vision)
// ==========================================================
import { PoseLandmarker } from '@mediapipe/tasks-vision';

// Landmarks quan trọng:
// 0: Mũi (Nose), 11-12: Vai (Shoulders), 15-16: Cổ tay (Wrists), 23-24: Hông (Hips)

// A. HÀNH ĐỘNG 1: SQUAT (Ngồi xổm né bom)
// Công thức: Khi tọa độ Y của Hông & Vai tụt thấp hơn baseline >= 14% chiều cao thân
function detectSquat(landmarks, baseline, bodyHeight) {
  const currentHipY = (landmarks[23].y + landmarks[24].y) / 2;
  const currentShoulderY = (landmarks[11].y + landmarks[12].y) / 2;
  
  const hipDrop = currentHipY - baseline.hipY; // Trong Canvas, Y tăng dần khi đi xuống
  const squatThreshold = bodyHeight * 0.14;     // Ngưỡng: 14% chiều cao
  
  const isSquatting = hipDrop >= squatThreshold;
  const squatDepth = Math.min(1.0, hipDrop / (squatThreshold * 1.5));
  return { isSquatting, squatDepth };
}

// B. HÀNH ĐỘNG 2: BẬT NHẢY (Jump & Reach - Bắt thịt/trứng)
// Công thức: 2 Cổ tay vươn cao qua đầu (Y_wrist < Y_nose) HOẶC Vận tốc bứt phá Hông lên cao
function detectJumpReach(landmarks, lastHipY, dt, baseline, bodyHeight) {
  const lWrist = landmarks[15], rWrist = landmarks[16], nose = landmarks[0];
  const currentHipY = (landmarks[23].y + landmarks[24].y) / 2;
  
  const bothWristsHigh = (lWrist.y < nose.y + 0.05) && (rWrist.y < nose.y + 0.05);
  const hipUpwardVelocity = (lastHipY - currentHipY) / dt; // Vận tốc nhảy bứt phá
  
  const isJumping = bothWristsHigh || (hipUpwardVelocity > 0.4);
  return { isJumping };
}

// C. HÀNH ĐỘNG 3: ĐẤM LIÊN TỤC (Rapid Punches - Nhào bột)
// Công thức: Khoảng cách Cổ tay - Vai vươn ra (Arm Extension) + Vận tốc đột biến (> 0.55)
function detectRapidPunches(landmarks, lastDistances, dt, shoulderWidth) {
  const lArmDist = Math.hypot(landmarks[15].x - landmarks[11].x, landmarks[15].y - landmarks[11].y);
  const rArmDist = Math.hypot(landmarks[16].x - landmarks[12].x, landmarks[16].y - landmarks[12].y);
  
  const lSpeed = Math.abs(lArmDist - lastDistances.l) / dt;
  const rSpeed = Math.abs(rArmDist - lastDistances.r) / dt;
  
  const extThreshold = shoulderWidth * 0.95; // Duỗi tay > 95% độ rộng vai
  const isLeftPunch = (lArmDist > extThreshold) && (lSpeed > 0.55);
  const isRightPunch = (rArmDist > extThreshold) && (rSpeed > 0.55);
  
  return { isPunching: isLeftPunch || isRightPunch };
}`;

  const gameLoopCode = `// ==========================================================
// 3. GAME LOOP & LOGIC TĂNG ĐỘ KHÓ VÔ TẬN (Endless Progression)
// ==========================================================

function updateGameLoop(deltaTime, timeSurvived) {
  // 1. Công thức tăng tốc độ vật thể theo thời gian sống sót:
  // Base Speed: 0.35 màn hình/s -> Tăng dần tới 0.85 màn hình/s
  const speedMultiplier = 1.0 + Math.min(1.5, timeSurvived / 80.0);
  const currentSpeed = 0.35 * speedMultiplier;
  
  // 2. Công thức giảm delay spawn (tăng tần suất xuất hiện):
  // Ban đầu 2.4 giây/vật thể -> Giảm dần về 0.85 giây/vật thể
  const spawnInterval = Math.max(0.85, 2.4 - (timeSurvived * 0.015));
  
  // 3. Logic Biến hình bất ngờ (Fake-out Morphing):
  // Khi sống sót > 40s, 25% vật thể xuất hiện là "Fake-out" (nhìn như Trứng nhưng biến thành Bom khi gần tới)
  if (obstacle.type === 'FAKE_OUT' && obstacle.x <= 0.52 && !obstacle.isMorphed) {
    obstacle.isMorphed = true;
    obstacle.actualType = 'SMOKE_BOMB'; // Buộc người chơi phải chuyển từ Nhảy sang Squat!
    playFakeOutWarningSound();
  }
  
  // 4. Hitbox Collision & Action Verification:
  if (obstacle.x >= 0.16 && obstacle.x <= 0.28) {
    if (obstacle.actualType === 'SMOKE_BOMB') {
      if (player.isSquatting) handleDodgeSuccess(obstacle);
    } else if (obstacle.actualType === 'CHASHU_PORK') {
      if (player.isJumping) handleCatchSuccess(obstacle);
    } else if (obstacle.actualType === 'DOUGH_BOWL') {
      if (player.isPunching) handlePunchKnead(obstacle);
    }
  }
}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06070b]/85 backdrop-blur-xl p-4 sm:p-6">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#0d0f17]/95 border border-white/10 rounded-3xl shadow-[0_25px_60px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#08090f] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-400/30 shadow-[0_0_15px_rgba(251,191,36,0.2)]">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white font-mono flex items-center gap-2">
                Kiến Trúc Game Engine & AI Pose Tracking
              </h3>
              <p className="text-xs text-neutral-400">
                Tài liệu kỹ thuật & code thực tế theo đúng yêu cầu đề bài
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 text-neutral-400 hover:text-white border border-white/10 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-6 py-3 bg-[#0d0f17] border-b border-white/10 flex gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('STATEMACHINE')}
            className={`px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'STATEMACHINE'
                ? 'bg-amber-400 text-neutral-950 shadow-[0_0_15px_rgba(251,191,36,0.35)]'
                : 'bg-white/5 text-neutral-300 hover:bg-white/10 border border-white/5'
            }`}
          >
            <Layers className="w-4 h-4" />
            1. State Machine (Quản Lý Trạng Thái)
          </button>

          <button
            onClick={() => setActiveTab('POSE_ALGO')}
            className={`px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'POSE_ALGO'
                ? 'bg-amber-400 text-neutral-950 shadow-[0_0_15px_rgba(251,191,36,0.35)]'
                : 'bg-white/5 text-neutral-300 hover:bg-white/10 border border-white/5'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            2. Pose Tracking & Thresholds
          </button>

          <button
            onClick={() => setActiveTab('GAMELOOP')}
            className={`px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'GAMELOOP'
                ? 'bg-amber-400 text-neutral-950 shadow-[0_0_15px_rgba(251,191,36,0.35)]'
                : 'bg-white/5 text-neutral-300 hover:bg-white/10 border border-white/5'
            }`}
          >
            <Play className="w-4 h-4" />
            3. Game Loop & Scale Độ Khó
          </button>
        </div>

        {/* Code View Body */}
        <div className="flex-1 p-6 overflow-y-auto font-mono text-xs bg-[#05060a] text-neutral-200">
          <div className="relative">
            <button
              onClick={() => {
                const code =
                  activeTab === 'STATEMACHINE'
                    ? stateMachineCode
                    : activeTab === 'POSE_ALGO'
                    ? poseAlgoCode
                    : gameLoopCode;
                copyToClipboard(code);
              }}
              className="absolute top-3 right-3 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-amber-300 text-[11px] font-sans flex items-center gap-1.5 transition-all z-10 cursor-pointer shadow-sm"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Code className="w-3.5 h-3.5" />}
              {copied ? 'Đã sao chép!' : 'Copy Code'}
            </button>

            <pre className="p-5 rounded-2xl bg-[#090b12] border border-white/10 leading-relaxed overflow-x-auto whitespace-pre text-neutral-300 shadow-inner">
              {activeTab === 'STATEMACHINE' && stateMachineCode}
              {activeTab === 'POSE_ALGO' && poseAlgoCode}
              {activeTab === 'GAMELOOP' && gameLoopCode}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
