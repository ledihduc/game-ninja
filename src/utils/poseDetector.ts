/**
 * MediaPipe Pose Detector and Action Recognition Engine
 * Implements real-time recognition for:
 * 1. SQUAT (Ngồi xổm) - Hip & Shoulder drop threshold
 * 2. JUMP_REACH (Bật nhảy) - Vertical upward impulse + Wrists above head
 * 3. RAPID PUNCH (Đấm liên tục) - Wrist-Shoulder extension velocity & cadence
 */

import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { CalibrationData, PlayerActionState } from '../types/game';

// MediaPipe Landmark Indices
export const POSE_LANDMARKS = {
  NOSE: 0,
  LEFT_EYE: 2,
  RIGHT_EYE: 5,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
};

export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export class PoseEngine {
  private landmarker: PoseLandmarker | null = null;
  private isModelLoading = false;
  private loadError: string | null = null;

  // Smoothing filters (Exponential Moving Average)
  private smoothedHipY = 0.5;
  private smoothedShoulderY = 0.3;
  private smoothedLeftWrist = { x: 0.3, y: 0.5, z: 0 };
  private smoothedRightWrist = { x: 0.7, y: 0.5, z: 0 };

  // Previous frame tracking for velocity calculation
  private lastLeftWristDist = 0;
  private lastRightWristDist = 0;
  private lastHipY = 0.5;
  private lastTimestamp = performance.now();

  // Punch cooldown and trigger states
  private leftPunchArmed = true;
  private rightPunchArmed = true;
  private punchCountTotal = 0;
  private squatCountTotal = 0;
  private jumpCountTotal = 0;
  private wasSquatting = false;
  private wasJumping = false;

  // Adaptive Baseline Calibration
  private calibration: CalibrationData = {
    isCalibrated: false,
    baselineHipY: 0.65,
    baselineShoulderY: 0.35,
    baselineNoseY: 0.25,
    baselineShoulderWidth: 0.3,
    bodyHeight: 0.5,
  };

  // Calibration buffer
  private calibrationSamples: Array<{
    hipY: number;
    shoulderY: number;
    noseY: number;
    shoulderWidth: number;
  }> = [];

  public async init(): Promise<boolean> {
    if (this.landmarker) return true;
    if (this.isModelLoading) return false;

    this.isModelLoading = true;
    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      );

      this.landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      this.isModelLoading = false;
      return true;
    } catch (err: unknown) {
      console.warn('Failed to load GPU PoseLandmarker, trying CPU fallback...', err);
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        this.landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
        this.isModelLoading = false;
        return true;
      } catch (cpuErr: unknown) {
        console.error('Fatal error loading PoseLandmarker:', cpuErr);
        this.loadError = (cpuErr as Error)?.message || 'Failed to load pose model';
        this.isModelLoading = false;
        return false;
      }
    }
  }

  public detect(videoElement: HTMLVideoElement, timestamp: number): Landmark[] | null {
    if (!this.landmarker) return null;
    try {
      const result = this.landmarker.detectForVideo(videoElement, timestamp);
      if (result && result.landmarks && result.landmarks.length > 0) {
        return result.landmarks[0] as Landmark[];
      }
    } catch (e) {
      // Frame skip or timestamp jitter
    }
    return null;
  }

  public addCalibrationSample(landmarks: Landmark[]) {
    const lSh = landmarks[POSE_LANDMARKS.LEFT_SHOULDER];
    const rSh = landmarks[POSE_LANDMARKS.RIGHT_SHOULDER];
    const lHip = landmarks[POSE_LANDMARKS.LEFT_HIP];
    const rHip = landmarks[POSE_LANDMARKS.RIGHT_HIP];
    const nose = landmarks[POSE_LANDMARKS.NOSE];

    if (!lSh || !rSh || !lHip || !rHip || !nose) return;

    const shoulderY = (lSh.y + rSh.y) / 2;
    const hipY = (lHip.y + rHip.y) / 2;
    const shoulderWidth = Math.hypot(lSh.x - rSh.x, lSh.y - rSh.y);

    this.calibrationSamples.push({
      hipY,
      shoulderY,
      noseY: nose.y,
      shoulderWidth,
    });

    if (this.calibrationSamples.length > 30) {
      // Calculate averages from samples
      const avgHipY =
        this.calibrationSamples.reduce((s, a) => s + a.hipY, 0) /
        this.calibrationSamples.length;
      const avgShoulderY =
        this.calibrationSamples.reduce((s, a) => s + a.shoulderY, 0) /
        this.calibrationSamples.length;
      const avgNoseY =
        this.calibrationSamples.reduce((s, a) => s + a.noseY, 0) /
        this.calibrationSamples.length;
      const avgWidth =
        this.calibrationSamples.reduce((s, a) => s + a.shoulderWidth, 0) /
        this.calibrationSamples.length;

      this.calibration = {
        isCalibrated: true,
        baselineHipY: avgHipY,
        baselineShoulderY: avgShoulderY,
        baselineNoseY: avgNoseY,
        baselineShoulderWidth: avgWidth,
        bodyHeight: Math.max(0.3, avgHipY - avgNoseY),
      };
    }
  }

  public getCalibration(): CalibrationData {
    return this.calibration;
  }

  public resetCalibration() {
    this.calibrationSamples = [];
    this.calibration.isCalibrated = false;
  }

  public processAction(
    landmarks: Landmark[] | null,
    now: number = performance.now()
  ): PlayerActionState {
    const dt = Math.max(0.016, (now - this.lastTimestamp) / 1000);
    this.lastTimestamp = now;

    const defaultState: PlayerActionState = {
      currentAction: 'NONE',
      isSquatting: false,
      squatDepth: 0,
      isJumping: false,
      jumpHeight: 0,
      isPunching: false,
      punchSide: 'NONE',
      punchCountTotal: this.punchCountTotal,
      squatCountTotal: this.squatCountTotal,
      jumpCountTotal: this.jumpCountTotal,
      confidence: 0,
      rawMetrics: {
        hipY: this.smoothedHipY,
        shoulderY: this.smoothedShoulderY,
        headY: 0.2,
        leftWristSpeed: 0,
        rightWristSpeed: 0,
        leftArmExtension: 0,
        rightArmExtension: 0,
        baselineHipY: this.calibration.baselineHipY,
        baselineShoulderY: this.calibration.baselineShoulderY,
      },
    };

    if (!landmarks || landmarks.length < 25) {
      return defaultState;
    }

    const lSh = landmarks[POSE_LANDMARKS.LEFT_SHOULDER];
    const rSh = landmarks[POSE_LANDMARKS.RIGHT_SHOULDER];
    const lHip = landmarks[POSE_LANDMARKS.LEFT_HIP];
    const rHip = landmarks[POSE_LANDMARKS.RIGHT_HIP];
    const lWrist = landmarks[POSE_LANDMARKS.LEFT_WRIST];
    const rWrist = landmarks[POSE_LANDMARKS.RIGHT_WRIST];
    const nose = landmarks[POSE_LANDMARKS.NOSE];

    // Compute Centers
    const rawShoulderY = (lSh.y + rSh.y) / 2;
    const rawHipY = (lHip.y + rHip.y) / 2;

    // EMA smoothing (alpha = 0.35)
    const alpha = 0.35;
    this.smoothedShoulderY =
      alpha * rawShoulderY + (1 - alpha) * this.smoothedShoulderY;
    this.smoothedHipY = alpha * rawHipY + (1 - alpha) * this.smoothedHipY;

    this.smoothedLeftWrist = {
      x: alpha * lWrist.x + (1 - alpha) * this.smoothedLeftWrist.x,
      y: alpha * lWrist.y + (1 - alpha) * this.smoothedLeftWrist.y,
      z: alpha * lWrist.z + (1 - alpha) * this.smoothedLeftWrist.z,
    };
    this.smoothedRightWrist = {
      x: alpha * rWrist.x + (1 - alpha) * this.smoothedRightWrist.x,
      y: alpha * rWrist.y + (1 - alpha) * this.smoothedRightWrist.y,
      z: alpha * rWrist.z + (1 - alpha) * this.smoothedRightWrist.z,
    };

    const baselineHip = this.calibration.baselineHipY;
    const baselineShoulder = this.calibration.baselineShoulderY;
    const bodyHeight = this.calibration.bodyHeight || 0.45;

    // ==========================================
    // 1. SQUAT DETECTION (Ngồi xổm né bom)
    // ==========================================
    // In canvas Y coordinates: larger Y means LOWER physical position (going down)
    const hipDrop = this.smoothedHipY - baselineHip;
    const shoulderDrop = this.smoothedShoulderY - baselineShoulder;
    const squatThreshold = bodyHeight * 0.14; // Drop by ~14% of torso height

    // Depth ratio between 0 and 1
    const squatDepth = Math.max(
      0,
      Math.min(1, Math.max(hipDrop, shoulderDrop) / (squatThreshold * 1.5))
    );
    const isSquatting =
      hipDrop >= squatThreshold || shoulderDrop >= squatThreshold;

    if (isSquatting && !this.wasSquatting) {
      this.squatCountTotal++;
    }
    this.wasSquatting = isSquatting;

    // ==========================================
    // 2. JUMP & REACH DETECTION (Bật nhảy vươn tay bắt thịt/trứng)
    // ==========================================
    // Detection criterion:
    // A. Wrists raised above head/shoulder line (Y_wrist < nose.y or lSh.y - 0.1)
    // B. AND/OR Hip upward impulse (Y decrease velocity)
    const bothWristsHigh =
      lWrist.y < nose.y + 0.05 && rWrist.y < nose.y + 0.05;
    const hipUpwardImpulse =
      (this.lastHipY - this.smoothedHipY) / dt > 0.4 ||
      this.smoothedHipY < baselineHip - bodyHeight * 0.08;

    const isJumping = bothWristsHigh || (hipUpwardImpulse && (lWrist.y < lSh.y || rWrist.y < rSh.y));
    const jumpHeight = Math.max(
      0,
      Math.min(1, (baselineHip - this.smoothedHipY) / (bodyHeight * 0.25) + (bothWristsHigh ? 0.5 : 0))
    );

    if (isJumping && !this.wasJumping && !isSquatting) {
      this.jumpCountTotal++;
    }
    this.wasJumping = isJumping;

    // ==========================================
    // 3. RAPID PUNCH DETECTION (Đấm liên tục nhào bột)
    // ==========================================
    // Extension of left/right arm = 2D distance (wrist to shoulder)
    const lArmDist = Math.hypot(lWrist.x - lSh.x, lWrist.y - lSh.y);
    const rArmDist = Math.hypot(rWrist.x - rSh.x, rWrist.y - rSh.y);

    const lWristSpeed = Math.abs(lArmDist - this.lastLeftWristDist) / dt;
    const rWristSpeed = Math.abs(rArmDist - this.lastRightWristDist) / dt;

    // Punch threshold: rapid arm extension > 1.1x shoulder width with speed > 0.8
    const extensionThreshold = this.calibration.baselineShoulderWidth * 0.95;
    const punchSpeedThreshold = 0.55;

    let punchSide: 'LEFT' | 'RIGHT' | 'BOTH' | 'NONE' = 'NONE';
    let isPunching = false;

    // Left arm thrust
    if (
      lArmDist > extensionThreshold &&
      lWristSpeed > punchSpeedThreshold &&
      this.leftPunchArmed
    ) {
      isPunching = true;
      punchSide = 'LEFT';
      this.leftPunchArmed = false;
      this.punchCountTotal++;
    } else if (lArmDist < extensionThreshold * 0.75) {
      this.leftPunchArmed = true; // Rearm punch on retraction
    }

    // Right arm thrust
    if (
      rArmDist > extensionThreshold &&
      rWristSpeed > punchSpeedThreshold &&
      this.rightPunchArmed
    ) {
      isPunching = true;
      punchSide = punchSide === 'LEFT' ? 'BOTH' : 'RIGHT';
      this.rightPunchArmed = false;
      this.punchCountTotal++;
    } else if (rArmDist < extensionThreshold * 0.75) {
      this.rightPunchArmed = true; // Rearm punch on retraction
    }

    // Save history for next frame
    this.lastLeftWristDist = lArmDist;
    this.lastRightWristDist = rArmDist;
    this.lastHipY = this.smoothedHipY;

    // Determine primary action
    let currentAction: 'SQUAT' | 'JUMP_REACH' | 'PUNCH' | 'NONE' = 'NONE';
    if (isSquatting) {
      currentAction = 'SQUAT';
    } else if (isJumping) {
      currentAction = 'JUMP_REACH';
    } else if (isPunching) {
      currentAction = 'PUNCH';
    }

    return {
      currentAction,
      isSquatting,
      squatDepth,
      isJumping,
      jumpHeight,
      isPunching,
      punchSide,
      punchCountTotal: this.punchCountTotal,
      squatCountTotal: this.squatCountTotal,
      jumpCountTotal: this.jumpCountTotal,
      confidence: 0.9,
      rawMetrics: {
        hipY: this.smoothedHipY,
        shoulderY: this.smoothedShoulderY,
        headY: nose.y,
        leftWristSpeed: lWristSpeed,
        rightWristSpeed: rWristSpeed,
        leftArmExtension: lArmDist,
        rightArmExtension: rArmDist,
        baselineHipY: baselineHip,
        baselineShoulderY: baselineShoulder,
      },
    };
  }

  // Keyboard Simulation Helper for quick manual testing without webcam
  public triggerManualAction(
    action: 'SQUAT' | 'JUMP_REACH' | 'PUNCH'
  ): PlayerActionState {
    if (action === 'SQUAT') {
      this.squatCountTotal++;
      return {
        currentAction: 'SQUAT',
        isSquatting: true,
        squatDepth: 0.9,
        isJumping: false,
        jumpHeight: 0,
        isPunching: false,
        punchSide: 'NONE',
        punchCountTotal: this.punchCountTotal,
        squatCountTotal: this.squatCountTotal,
        jumpCountTotal: this.jumpCountTotal,
        confidence: 1.0,
        rawMetrics: {
          hipY: 0.8,
          shoulderY: 0.5,
          headY: 0.4,
          leftWristSpeed: 0,
          rightWristSpeed: 0,
          leftArmExtension: 0.2,
          rightArmExtension: 0.2,
          baselineHipY: 0.6,
          baselineShoulderY: 0.35,
        },
      };
    } else if (action === 'JUMP_REACH') {
      this.jumpCountTotal++;
      return {
        currentAction: 'JUMP_REACH',
        isSquatting: false,
        squatDepth: 0,
        isJumping: true,
        jumpHeight: 0.9,
        isPunching: false,
        punchSide: 'NONE',
        punchCountTotal: this.punchCountTotal,
        squatCountTotal: this.squatCountTotal,
        jumpCountTotal: this.jumpCountTotal,
        confidence: 1.0,
        rawMetrics: {
          hipY: 0.4,
          shoulderY: 0.2,
          headY: 0.1,
          leftWristSpeed: 0,
          rightWristSpeed: 0,
          leftArmExtension: 0.2,
          rightArmExtension: 0.2,
          baselineHipY: 0.6,
          baselineShoulderY: 0.35,
        },
      };
    } else {
      this.punchCountTotal++;
      return {
        currentAction: 'PUNCH',
        isSquatting: false,
        squatDepth: 0,
        isJumping: false,
        jumpHeight: 0,
        isPunching: true,
        punchSide: 'BOTH',
        punchCountTotal: this.punchCountTotal,
        squatCountTotal: this.squatCountTotal,
        jumpCountTotal: this.jumpCountTotal,
        confidence: 1.0,
        rawMetrics: {
          hipY: 0.6,
          shoulderY: 0.35,
          headY: 0.25,
          leftWristSpeed: 1.2,
          rightWristSpeed: 1.2,
          leftArmExtension: 0.45,
          rightArmExtension: 0.45,
          baselineHipY: 0.6,
          baselineShoulderY: 0.35,
        },
      };
    }
  }
}

export const poseEngine = new PoseEngine();
