import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, CheckCircle2, RefreshCw, Zap } from 'lucide-react';
import { CalibrationData, GameState, PlayerActionState } from '../types/game';
import { Landmark, POSE_LANDMARKS, poseEngine } from '../utils/poseDetector';

interface PoseCameraOverlayProps {
  gameState: GameState;
  onActionDetected: (action: PlayerActionState) => void;
  onCalibrationComplete: (cal: CalibrationData) => void;
  onRequestCalibrate: () => void;
}

export const PoseCameraOverlay: React.FC<PoseCameraOverlayProps> = ({
  gameState,
  onActionDetected,
  onCalibrationComplete,
  onRequestCalibrate,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibratingCountdown, setCalibratingCountdown] = useState<number | null>(null);
  const [currentPoseAction, setCurrentPoseAction] = useState<PlayerActionState | null>(null);

  // Initialize camera and pose engine
  useEffect(() => {
    let stream: MediaStream | null = null;
    let animId = 0;
    let isMounted = true;

    async function setupCameraAndPose() {
      try {
        await poseEngine.init();

        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: 'user',
          },
          audio: false,
        });

        if (videoRef.current && isMounted) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraActive(true);
          setCameraError(null);
        }
      } catch (err: unknown) {
        console.warn('Webcam not available or permission denied:', err);
        if (isMounted) {
          setCameraActive(false);
          setCameraError(
            'Không tìm thấy Webcam hoặc chưa cấp quyền. Bạn vẫn có thể dùng Bàn Phím để chơi!'
          );
        }
      }
    }

    setupCameraAndPose();

    return () => {
      isMounted = false;
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      cancelAnimationFrame(animId);
    };
  }, []);

  // Main Detection Loop
  useEffect(() => {
    let animId = 0;

    const loop = () => {
      if (
        videoRef.current &&
        canvasRef.current &&
        videoRef.current.readyState >= 2
      ) {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        if (ctx) {
          // Keep canvas size in sync
          if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth || 640;
            canvas.height = video.videoHeight || 480;
          }

          ctx.clearRect(0, 0, canvas.width, canvas.height);

          // Detect pose landmarks
          const landmarks = poseEngine.detect(video, performance.now());

          if (landmarks) {
            // Handle calibration
            if (gameState === 'CALIBRATING') {
              poseEngine.addCalibrationSample(landmarks);
              const cal = poseEngine.getCalibration();
              if (cal.isCalibrated) {
                onCalibrationComplete(cal);
              }
            }

            // Classify current player action
            const actionState = poseEngine.processAction(landmarks);
            setCurrentPoseAction(actionState);
            onActionDetected(actionState);

            // Draw glowing Skeleton overlay (mirrored coordinate space)
            drawSkeletonOverlay(ctx, canvas.width, canvas.height, landmarks, actionState);
          }
        }
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [gameState, onActionDetected, onCalibrationComplete]);

  // Draw Skeleton on Top of Mirrored Video
  const drawSkeletonOverlay = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    landmarks: Landmark[],
    action: PlayerActionState
  ) => {
    ctx.save();
    // Mirror coordinates because video is mirrored
    ctx.translate(width, 0);
    ctx.scale(-1, 1);

    // Color based on active gesture
    const boneColor =
      action.currentAction === 'SQUAT'
        ? '#38bdf8' // Cyan for Squat
        : action.currentAction === 'JUMP_REACH'
        ? '#facc15' // Yellow for Jump
        : action.currentAction === 'PUNCH'
        ? '#f43f5e' // Rose for Punch
        : '#10b981'; // Emerald for Normal

    ctx.strokeStyle = boneColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Helper to draw connection between two landmarks
    const connect = (idx1: number, idx2: number) => {
      const p1 = landmarks[idx1];
      const p2 = landmarks[idx2];
      if (!p1 || !p2) return;
      ctx.beginPath();
      ctx.moveTo(p1.x * width, p1.y * height);
      ctx.lineTo(p2.x * width, p2.y * height);
      ctx.stroke();
    };

    // Torso box
    connect(POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.RIGHT_SHOULDER);
    connect(POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_HIP);
    connect(POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_HIP);
    connect(POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.RIGHT_HIP);

    // Left Arm
    connect(POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_ELBOW);
    connect(POSE_LANDMARKS.LEFT_ELBOW, POSE_LANDMARKS.LEFT_WRIST);

    // Right Arm
    connect(POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_ELBOW);
    connect(POSE_LANDMARKS.RIGHT_ELBOW, POSE_LANDMARKS.RIGHT_WRIST);

    // Legs
    connect(POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.LEFT_KNEE);
    connect(POSE_LANDMARKS.LEFT_KNEE, POSE_LANDMARKS.LEFT_ANKLE);
    connect(POSE_LANDMARKS.RIGHT_HIP, POSE_LANDMARKS.RIGHT_KNEE);
    connect(POSE_LANDMARKS.RIGHT_KNEE, POSE_LANDMARKS.RIGHT_ANKLE);

    // Draw Joint Dots
    landmarks.forEach((p, idx) => {
      if (
        [
          POSE_LANDMARKS.NOSE,
          POSE_LANDMARKS.LEFT_WRIST,
          POSE_LANDMARKS.RIGHT_WRIST,
          POSE_LANDMARKS.LEFT_SHOULDER,
          POSE_LANDMARKS.RIGHT_SHOULDER,
          POSE_LANDMARKS.LEFT_HIP,
          POSE_LANDMARKS.RIGHT_HIP,
        ].includes(idx)
      ) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x * width, p.y * height, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = boneColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x * width, p.y * height, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // Draw Baseline Guide Line if in calibration
    if (gameState === 'CALIBRATING') {
      const cal = poseEngine.getCalibration();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, cal.baselineHipY * height);
      ctx.lineTo(width, cal.baselineHipY * height);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  };

  return (
    <div className="relative w-full aspect-[4/3] max-w-sm rounded-3xl overflow-hidden bg-[#0d0f17]/90 border border-white/10 shadow-[0_12px_36px_rgba(0,0,0,0.6)] flex flex-col">
      {/* Top Header Tag */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/80 backdrop-blur-md border border-white/10 text-xs font-mono font-bold text-neutral-200 shadow-md">
        <div
          className={`w-2 h-2 rounded-full ${
            cameraActive ? 'bg-emerald-400 animate-ping' : 'bg-red-500'
          }`}
        />
        <span className="text-[11px] tracking-wide">
          {cameraActive ? 'CAMERA AI POSE TRACKING' : 'PHÍM GIẢ LẬP SẴN SÀNG'}
        </span>
      </div>

      {/* Calibration Button */}
      <button
        id="btn-recalibrate"
        onClick={() => {
          poseEngine.resetCalibration();
          onRequestCalibrate();
        }}
        className="absolute top-3 right-3 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 backdrop-blur-md border border-amber-400/30 text-xs font-mono font-bold text-amber-300 transition-all cursor-pointer shadow-sm hover:shadow-[0_0_15px_rgba(251,191,36,0.2)]"
        title="Hiệu chỉnh lại chiều cao cơ thể"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Calibrate
      </button>

      {/* Video & Canvas container */}
      <div className="relative flex-1 w-full h-full bg-[#050609] flex items-center justify-center">
        <video
          ref={videoRef}
          className="w-full h-full object-cover -scale-x-100 opacity-85"
          playsInline
          muted
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />

        {/* Fallback overlay if no camera */}
        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-[#0d0f17]/95 z-10 backdrop-blur-sm">
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-2">
              <CameraOff className="w-8 h-8 text-amber-400" />
            </div>
            <p className="text-sm font-bold text-white mb-1">
              Chưa bật Webcam
            </p>
            <p className="text-xs text-neutral-400 mb-3 max-w-xs leading-relaxed">
              {cameraError || 'Hãy cấp quyền truy cập Camera để chơi bằng cử chỉ toàn thân.'}
            </p>
            <div className="p-3 rounded-2xl bg-black/40 border border-white/5 text-left text-xs text-neutral-300 space-y-1.5 w-full max-w-xs font-mono">
              <p className="font-bold text-amber-300 mb-1 flex items-center gap-1.5">
                <span>🎮</span> Phím bấm giả lập:
              </p>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-neutral-400">🔻 S / Phím Xuống:</span>
                <span className="font-bold text-sky-400">SQUAT né bom</span>
              </div>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-neutral-400">🔺 W / Space:</span>
                <span className="font-bold text-amber-400">JUMP bắt topping</span>
              </div>
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-neutral-400">🥊 J / K / F:</span>
                <span className="font-bold text-rose-400">PUNCH nhào bột</span>
              </div>
            </div>
          </div>
        )}

        {/* Calibration Wizard Overlay */}
        {gameState === 'CALIBRATING' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#06070b]/80 backdrop-blur-md p-4 text-center">
            <div className="w-16 h-16 rounded-full border-4 border-amber-400 border-t-transparent animate-spin mb-3.5 flex items-center justify-center shadow-[0_0_20px_rgba(251,191,36,0.3)]">
              <Zap className="w-7 h-7 text-amber-400" />
            </div>
            <h4 className="text-base font-black text-amber-300 mb-1 font-mono tracking-tight">
              ĐANG HIỆU CHỈNH TƯ THẾ...
            </h4>
            <p className="text-xs text-neutral-200 max-w-xs leading-relaxed">
              Hãy đứng thẳng tự nhiên trước camera trong 3 giây để hệ thống nhận diện chiều cao và tỉ lệ cơ thể bạn!
            </p>
          </div>
        )}
      </div>

      {/* Bottom Live Pose Feedback Strip */}
      <div className="p-3 bg-[#0d0f17] border-t border-white/10 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="text-neutral-400 text-[11px]">Động tác:</span>
          <span
            className={`px-2.5 py-0.5 rounded-lg font-mono font-black uppercase text-[10px] tracking-wider transition-all ${
              currentPoseAction?.currentAction === 'SQUAT'
                ? 'bg-sky-400 text-neutral-950 shadow-[0_0_10px_rgba(56,189,248,0.5)]'
                : currentPoseAction?.currentAction === 'JUMP_REACH'
                ? 'bg-amber-400 text-neutral-950 shadow-[0_0_10px_rgba(251,191,36,0.5)]'
                : currentPoseAction?.currentAction === 'PUNCH'
                ? 'bg-rose-500 text-white shadow-[0_0_10px_rgba(244,63,94,0.5)]'
                : 'bg-white/5 text-neutral-400 border border-white/5'
            }`}
          >
            {currentPoseAction?.currentAction === 'SQUAT'
              ? 'SQUAT (Ngồi Xổm)'
              : currentPoseAction?.currentAction === 'JUMP_REACH'
              ? 'JUMP (Bật Nhảy)'
              : currentPoseAction?.currentAction === 'PUNCH'
              ? 'PUNCH (Đấm Nhào Bột)'
              : 'ĐỨNG THẲNG'}
          </span>
        </div>

        {/* Squat / Jump depth indicator */}
        <div className="flex items-center gap-3 text-neutral-400 font-mono text-[11px]">
          <span>Squat: <strong className="text-sky-400 font-bold">{Math.round((currentPoseAction?.squatDepth || 0) * 100)}%</strong></span>
          <span>Jump: <strong className="text-amber-400 font-bold">{Math.round((currentPoseAction?.jumpHeight || 0) * 100)}%</strong></span>
        </div>
      </div>
    </div>
  );
};
