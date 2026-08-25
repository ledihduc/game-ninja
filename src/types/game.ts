export type GameState = 
  | 'MENU' 
  | 'CALIBRATING' 
  | 'PLAYING' 
  | 'FEVER' 
  | 'REST' 
  | 'GAME_OVER';

export type ActionType = 'SQUAT' | 'JUMP_REACH' | 'PUNCH' | 'NONE';

export type ObstacleType = 
  | 'SMOKE_BOMB'     // Né bằng SQUAT
  | 'CHASHU_PORK'    // Bắt bằng JUMP_REACH (thịt)
  | 'AJITSUKE_EGG'   // Bắt bằng JUMP_REACH (trứng)
  | 'DOUGH_BOWL'     // Xử lý bằng PUNCH (bát bột)
  | 'FAKE_OUT';      // Nhìn như trứng/thịt nhưng biến hình thành Bom

export interface Obstacle {
  id: string;
  type: ObstacleType;
  actualType: 'SMOKE_BOMB' | 'CHASHU_PORK' | 'AJITSUKE_EGG' | 'DOUGH_BOWL';
  x: number; // 0 to 1 (from right 1.1 to left -0.1)
  y: number; // vertical lane height (0.2 high, 0.5 mid, 0.8 low)
  speed: number;
  width: number;
  height: number;
  isMorphed?: boolean;
  morphProgress?: number;
  hit: boolean;
  missed: boolean;
  requiredPunches?: number; // for DOUGH_BOWL in fever
  punchesReceived?: number;
}

export interface PlayerActionState {
  currentAction: ActionType;
  isSquatting: boolean;
  squatDepth: number; // 0 to 1
  isJumping: boolean;
  jumpHeight: number; // 0 to 1
  isPunching: boolean;
  punchSide: 'LEFT' | 'RIGHT' | 'BOTH' | 'NONE';
  punchCountTotal: number;
  squatCountTotal: number;
  jumpCountTotal: number;
  confidence: number;
  rawMetrics: {
    hipY: number;
    shoulderY: number;
    headY: number;
    leftWristSpeed: number;
    rightWristSpeed: number;
    leftArmExtension: number;
    rightArmExtension: number;
    baselineHipY: number;
    baselineShoulderY: number;
  };
}

export interface CalibrationData {
  isCalibrated: boolean;
  baselineHipY: number;
  baselineShoulderY: number;
  baselineNoseY: number;
  baselineShoulderWidth: number;
  bodyHeight: number;
}

export interface GameStats {
  score: number;
  combo: number;
  maxCombo: number;
  multiplier: number;
  hp: number;
  maxHp: number;
  feverGauge: number; // 0 to 100
  timeSurvived: number; // in seconds
  caloriesBurned: number;
  bowlsServed: number;
  bombsDodged: number;
  ingredientsCaught: number;
  doughKneaded: number;
}

export interface ParticleEffect {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  text?: string;
}
