import React, { useEffect, useRef } from 'react';
import { GameState, Obstacle, ParticleEffect, PlayerActionState } from '../types/game';
import { sound } from '../utils/audio';

interface NinjaCanvasProps {
  gameState: GameState;
  playerAction: PlayerActionState;
  obstacles: Obstacle[];
  onObstacleResolved: (
    obs: Obstacle,
    outcome: 'DODGE' | 'CATCH' | 'PUNCH_HIT' | 'HIT_BOMB' | 'MISS'
  ) => void;
  combo: number;
  multiplier: number;
}

export const NinjaCanvas: React.FC<NinjaCanvasProps> = ({
  gameState,
  playerAction,
  obstacles,
  onObstacleResolved,
  combo,
  multiplier,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<ParticleEffect[]>([]);
  const animFrameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(performance.now());
  const screenShakeRef = useRef<number>(0);

  // Add floating particle / text effect
  const addParticle = (
    x: number,
    y: number,
    color: string,
    text?: string,
    count: number = 8
  ) => {
    if (text) {
      particlesRef.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 1.5,
        vy: -2.5 - Math.random() * 1.5,
        color,
        size: 20,
        alpha: 1,
        life: 0,
        maxLife: 45,
        text,
      });
      return;
    }

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 4;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: 3 + Math.random() * 5,
        alpha: 1,
        life: 0,
        maxLife: 30 + Math.random() * 20,
      });
    }
  };

  // Trigger screen shake on bomb hit
  const triggerScreenShake = () => {
    screenShakeRef.current = 15;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = (now: number) => {
      const dt = Math.min(0.1, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;

      // Handle canvas resize
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      // Handle screen shake
      ctx.save();
      if (screenShakeRef.current > 0) {
        const shakeX = (Math.random() - 0.5) * screenShakeRef.current;
        const shakeY = (Math.random() - 0.5) * screenShakeRef.current;
        ctx.translate(shakeX, shakeY);
        screenShakeRef.current *= 0.88;
        if (screenShakeRef.current < 0.5) screenShakeRef.current = 0;
      }

      // 1. Draw Japanese Ramen Tavern Background
      drawBackground(ctx, width, height, now, gameState);

      // 2. Draw Hitbox Target Zone
      drawHitboxZone(ctx, width, height, playerAction);

      // 3. Draw Player Ninja Avatar
      const playerX = width * 0.22;
      drawNinjaChef(ctx, playerX, height, playerAction, now);

      // 4. Update & Draw Obstacles
      if (gameState === 'PLAYING' || gameState === 'FEVER') {
        processObstacles(ctx, width, height, dt, now);
      }

      // 5. Update & Draw Floating Particles & Popups
      updateParticles(ctx);

      ctx.restore();
      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [gameState, playerAction, obstacles, combo, multiplier]);

  // Render Japanese Ramen Kitchen / Dojo Environment
  const drawBackground = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    now: number,
    state: GameState
  ) => {
    // Gradient Wall
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    if (state === 'FEVER') {
      grad.addColorStop(0, '#3d0c0c');
      grad.addColorStop(0.5, '#6a1010');
      grad.addColorStop(1, '#2b0505');
    } else {
      grad.addColorStop(0, '#1c1f24');
      grad.addColorStop(0.6, '#2a2f38');
      grad.addColorStop(1, '#181a1f');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Tatami / Wooden Floor
    const floorY = height * 0.82;
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
    floorGrad.addColorStop(0, '#b08968');
    floorGrad.addColorStop(1, '#7f5539');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, width, height - floorY);

    // Floor Plank Lines
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < width; i += 60) {
      ctx.beginPath();
      ctx.moveTo(i, floorY);
      ctx.lineTo(i - 40, height);
      ctx.stroke();
    }

    // Japanese Noren (Ramen Shop Curtains) at Top
    const norenCount = 7;
    const norenW = width / norenCount;
    const norenH = height * 0.16;
    for (let i = 0; i < norenCount; i++) {
      const sway = Math.sin(now * 0.002 + i) * 3;
      ctx.fillStyle = i % 2 === 0 ? '#d90429' : '#ffffff';
      ctx.fillRect(i * norenW, 0, norenW - 4, norenH + sway);

      // Japanese Kanji / Emblem on curtains
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#d90429';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      const symbols = ['拉', '麺', '忍', '者', '速', '力', '炎'];
      ctx.fillText(symbols[i % symbols.length], i * norenW + norenW / 2 - 2, norenH * 0.65 + sway);
    }

    // Lanterns on sides
    drawLantern(ctx, width * 0.08, height * 0.28, now, state === 'FEVER');
    drawLantern(ctx, width * 0.92, height * 0.28, now + 1, state === 'FEVER');

    // Steam particles rising in background
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (let i = 0; i < 6; i++) {
      const sx = (width * 0.15 + (i * 120 + now * 0.04)) % width;
      const sy = floorY - ((now * 0.05 + i * 80) % (height * 0.5));
      const sRadius = 15 + ((sy / floorY) * 25);
      ctx.beginPath();
      ctx.arc(sx, sy, sRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const drawLantern = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    now: number,
    isFever: boolean
  ) => {
    ctx.save();
    const sway = Math.sin(now * 0.002 + x) * 4;
    ctx.translate(x, y);
    ctx.rotate((sway * Math.PI) / 180);

    // Hanging string
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(0, 0);
    ctx.stroke();

    // Lantern Body
    ctx.fillStyle = isFever ? '#ff4d00' : '#e63946';
    ctx.beginPath();
    ctx.roundRect(-20, 0, 40, 55, 12);
    ctx.fill();

    // Glow
    ctx.fillStyle = isFever ? 'rgba(255, 200, 0, 0.4)' : 'rgba(255, 180, 50, 0.2)';
    ctx.beginPath();
    ctx.arc(0, 27, 35, 0, Math.PI * 2);
    ctx.fill();

    // Text on lantern
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('忍', 0, 32);

    ctx.restore();
  };

  // Draw Hitbox Target Zone
  const drawHitboxZone = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    action: PlayerActionState
  ) => {
    const targetX = width * 0.22;
    const floorY = height * 0.82;

    // Glowing target beam
    const beamColor =
      action.currentAction === 'SQUAT'
        ? 'rgba(56, 189, 248, 0.25)'
        : action.currentAction === 'JUMP_REACH'
        ? 'rgba(250, 204, 21, 0.25)'
        : action.currentAction === 'PUNCH'
        ? 'rgba(244, 63, 94, 0.25)'
        : 'rgba(255, 255, 255, 0.08)';

    ctx.fillStyle = beamColor;
    ctx.fillRect(targetX - 45, height * 0.18, 90, floorY - height * 0.18);

    // Action Zone Lines
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;

    // High Zone (Jump & Reach)
    ctx.beginPath();
    ctx.moveTo(targetX - 45, height * 0.28);
    ctx.lineTo(targetX + 45, height * 0.28);
    ctx.stroke();

    // Mid Zone (Rapid Punch)
    ctx.beginPath();
    ctx.moveTo(targetX - 45, height * 0.55);
    ctx.lineTo(targetX + 45, height * 0.55);
    ctx.stroke();

    ctx.setLineDash([]);
  };

  // Draw Animated Ninja Ramen Chef
  const drawNinjaChef = (
    ctx: CanvasRenderingContext2D,
    x: number,
    height: number,
    action: PlayerActionState,
    now: number
  ) => {
    ctx.save();
    const floorY = height * 0.82;
    let chefY = floorY;
    let scaleY = 1.0;
    let scaleX = 1.0;

    // Posture adjustment based on recognized action
    if (action.isSquatting) {
      // Duck down
      scaleY = 0.55;
      scaleX = 1.25;
      chefY = floorY;
    } else if (action.isJumping) {
      // Jump in air
      const jumpOffset = (action.jumpHeight || 0.8) * height * 0.28;
      chefY = floorY - jumpOffset;
      scaleY = 1.1;
      scaleX = 0.9;
    } else {
      // Idle breathing bounce
      const idleBob = Math.sin(now * 0.006) * 4;
      chefY = floorY + idleBob;
    }

    ctx.translate(x, chefY);
    ctx.scale(scaleX, scaleY);

    // Shadow on floor if jumping
    if (action.isJumping) {
      ctx.save();
      ctx.scale(1 / scaleX, 1 / scaleY);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, floorY - chefY, 40, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ninja Body (Dark Gi with Vermilion Sash)
    ctx.fillStyle = '#1e232a';
    ctx.beginPath();
    ctx.roundRect(-26, -110, 52, 70, 8);
    ctx.fill();

    // Red Ninja Belt / Apron
    ctx.fillStyle = '#e63946';
    ctx.fillRect(-27, -65, 54, 14);

    // Legs
    ctx.fillStyle = '#14181d';
    ctx.fillRect(-22, -40, 16, 40);
    ctx.fillRect(6, -40, 16, 40);

    // Head / Mask
    ctx.fillStyle = '#2b303c';
    ctx.beginPath();
    ctx.arc(0, -135, 24, 0, Math.PI * 2);
    ctx.fill();

    // Headband (Hachimaki)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-24, -148, 48, 10);
    ctx.fillStyle = '#d90429';
    ctx.beginPath();
    ctx.arc(0, -143, 4, 0, Math.PI * 2);
    ctx.fill();

    // Eyes slit
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(-14, -138, 10, 5);
    ctx.fillRect(4, -138, 10, 5);
    ctx.fillStyle = '#000';
    ctx.fillRect(-10, -136, 4, 3);
    ctx.fillRect(8, -136, 4, 3);

    // Arms & Hands based on action
    if (action.isPunching) {
      // Rapid Punch thrust pose with speed lines!
      ctx.fillStyle = '#e63946';
      // Extended punching fist
      const punchLen = 50 + Math.sin(now * 0.05) * 15;
      ctx.fillRect(15, -90, punchLen, 18);
      ctx.fillStyle = '#fad4c0';
      ctx.beginPath();
      ctx.arc(15 + punchLen + 6, -81, 12, 0, Math.PI * 2);
      ctx.fill();

      // Punch speed trail
      ctx.strokeStyle = 'rgba(255, 230, 0, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, -85);
      ctx.lineTo(15 + punchLen + 15, -85);
      ctx.moveTo(10, -77);
      ctx.lineTo(15 + punchLen + 10, -77);
      ctx.stroke();
    } else if (action.isJumping || (action.rawMetrics && action.rawMetrics.headY < 0.25)) {
      // Wrists reach high upwards!
      ctx.fillStyle = '#1e232a';
      ctx.fillRect(-32, -155, 14, 55);
      ctx.fillRect(18, -155, 14, 55);
      ctx.fillStyle = '#fad4c0';
      ctx.beginPath();
      ctx.arc(-25, -160, 10, 0, Math.PI * 2);
      ctx.arc(25, -160, 10, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Holding Ramen Chopsticks & Ladle
      ctx.fillStyle = '#1e232a';
      ctx.fillRect(-35, -95, 14, 35);
      ctx.fillRect(21, -95, 14, 35);

      // Chopsticks
      ctx.strokeStyle = '#d4a373';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(25, -70);
      ctx.lineTo(45, -85);
      ctx.moveTo(27, -68);
      ctx.lineTo(47, -80);
      ctx.stroke();
    }

    ctx.restore();
  };

  // Process and draw Obstacles moving from right to left
  const processObstacles = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dt: number,
    now: number
  ) => {
    const hitboxXMin = 0.16;
    const hitboxXMax = 0.28;

    obstacles.forEach((obs) => {
      if (obs.hit || obs.missed) return;

      // Update position
      obs.x -= obs.speed * dt;

      // Handle Fake-Out Morphing Logic (turns into smoke bomb ~0.50 x)
      if (obs.type === 'FAKE_OUT' && !obs.isMorphed && obs.x <= 0.52) {
        obs.isMorphed = true;
        obs.actualType = 'SMOKE_BOMB';
        sound.playFakeOutWarning();
        addParticle(
          obs.x * width,
          obs.y * height,
          '#d90429',
          '⚠️ BIẾN HÌNH -> BOM! SQUAT MAU!',
          1
        );
        addParticle(obs.x * width, obs.y * height, '#fff', undefined, 12);
      }

      const pixelX = obs.x * width;
      const pixelY = obs.y * height;

      // Check collision in Hitbox Window
      if (obs.x >= hitboxXMin && obs.x <= hitboxXMax) {
        // Evaluate player action against obstacle type
        const currentTargetType = obs.actualType;

        if (currentTargetType === 'SMOKE_BOMB') {
          // Requires SQUAT to duck under
          if (playerAction.isSquatting) {
            obs.hit = true;
            sound.playDodge();
            addParticle(pixelX, pixelY, '#38bdf8', 'NÉ BOM THÀNH CÔNG! 💨');
            addParticle(pixelX, pixelY, '#7dd3fc', undefined, 8);
            onObstacleResolved(obs, 'DODGE');
          }
        } else if (
          currentTargetType === 'CHASHU_PORK' ||
          currentTargetType === 'AJITSUKE_EGG'
        ) {
          // Requires JUMP_REACH to catch
          if (playerAction.isJumping) {
            obs.hit = true;
            sound.playCatch();
            const label =
              currentTargetType === 'CHASHU_PORK'
                ? '+THỊT CHASHU! 🥩'
                : '+TRỨNG NGÂM! 🥚';
            addParticle(pixelX, pixelY, '#facc15', label);
            addParticle(pixelX, pixelY, '#fde047', undefined, 10);
            onObstacleResolved(obs, 'CATCH');
          }
        } else if (currentTargetType === 'DOUGH_BOWL') {
          // Requires PUNCH
          if (playerAction.isPunching) {
            obs.punchesReceived = (obs.punchesReceived || 0) + 1;
            sound.playPunch();
            addParticle(pixelX, pixelY, '#f43f5e', 'NHÀO BỘT! 💥');
            addParticle(pixelX, pixelY, '#fb7185', undefined, 8);

            if (
              obs.punchesReceived >= (obs.requiredPunches || 1)
            ) {
              obs.hit = true;
              onObstacleResolved(obs, 'PUNCH_HIT');
            }
          }
        }
      }

      // Check if passed hitbox without player action
      if (obs.x < hitboxXMin && !obs.hit && !obs.missed) {
        obs.missed = true;
        if (obs.actualType === 'SMOKE_BOMB') {
          // Player failed to squat -> Bomb explodes on head!
          sound.playBombExplosion();
          triggerScreenShake();
          addParticle(pixelX, pixelY, '#ef4444', 'TRÚNG BOM! -1 HP 💣💥');
          addParticle(pixelX, pixelY, '#f97316', undefined, 18);
          onObstacleResolved(obs, 'HIT_BOMB');
        } else {
          // Missed ingredient or dough
          addParticle(pixelX, pixelY, '#94a3b8', 'HỤT! 💨');
          onObstacleResolved(obs, 'MISS');
        }
      }

      // Draw obstacle sprite
      drawObstacleSprite(ctx, obs, pixelX, pixelY, now);
    });
  };

  // Draw custom high-contrast game sprites
  const drawObstacleSprite = (
    ctx: CanvasRenderingContext2D,
    obs: Obstacle,
    x: number,
    y: number,
    now: number
  ) => {
    ctx.save();
    ctx.translate(x, y);

    const bob = Math.sin(now * 0.008 + obs.x * 10) * 4;
    ctx.translate(0, bob);

    if (obs.actualType === 'SMOKE_BOMB') {
      // 💣 Smoke Bomb with burning fuse & skull/ninja insignia
      ctx.fillStyle = '#1f242d';
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Fuse & Sparks
      ctx.strokeStyle = '#d4a373';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(8, -36, 14, -38);
      ctx.stroke();

      // Spark Flame
      ctx.fillStyle = '#ffaa00';
      ctx.beginPath();
      ctx.arc(14, -38, 6 + Math.sin(now * 0.03) * 3, 0, Math.PI * 2);
      ctx.fill();

      // Icon on bomb
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💣', 0, 6);

      // Warning text above
      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('SQUAT NÉ!', 0, -38);
    } else if (obs.actualType === 'CHASHU_PORK') {
      // 🥩 Chashu Pork Braised Slice
      ctx.fillStyle = '#8b4513';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Marbling layers
      ctx.fillStyle = '#d4a373';
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#faedcd';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glow
      ctx.fillStyle = 'rgba(250, 204, 21, 0.3)';
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('JUMP NHẢY!', 0, -22);
    } else if (obs.actualType === 'AJITSUKE_EGG') {
      // 🥚 Ajitsuke Tamago (Marinated Ramen Half-Egg)
      ctx.fillStyle = '#9c6644';
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Egg White
      ctx.fillStyle = '#fdf0d5';
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Custardy Soft Yolk
      ctx.fillStyle = '#fb8500';
      ctx.beginPath();
      ctx.arc(0, 2, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('JUMP NHẢY!', 0, -30);
    } else if (obs.actualType === 'DOUGH_BOWL') {
      // 🥣 Dough Bowl (Nhào Bột)
      ctx.fillStyle = '#4a5568';
      ctx.beginPath();
      ctx.arc(0, 8, 28, 0, Math.PI);
      ctx.fill();

      // Dough Mound
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(0, 4, 22, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Punch indicator
      ctx.fillStyle = '#f43f5e';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🥊 ĐẤM LIÊN TỤC', 0, -18);
    }

    ctx.restore();
  };

  // Update & Draw dynamic particles and floating scores
  const updateParticles = (ctx: CanvasRenderingContext2D) => {
    particlesRef.current = particlesRef.current.filter((p) => {
      p.life++;
      p.x += p.vx;
      p.y += p.vy;
      p.alpha = 1 - p.life / p.maxLife;

      if (p.life >= p.maxLife) return false;

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);

      if (p.text) {
        ctx.font = 'bold 18px sans-serif';
        ctx.fillStyle = p.color;
        ctx.textAlign = 'center';
        ctx.shadowColor = '#000';
        ctx.shadowBlur = 6;
        ctx.fillText(p.text, p.x, p.y);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      return true;
    });
  };

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block rounded-2xl overflow-hidden shadow-2xl border border-neutral-800"
    />
  );
};
