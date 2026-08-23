import { useNavigate } from 'react-router-dom';
import { useRef, useEffect, useState } from 'react';
import TestLayout from '@/components/TestLayout';

type Target = {
  id: number;
  x: number;
  y: number;
  radius: number;
};

type Particle = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
};

const stats = [
  { label: 'Accuracy', value: '--' },
  { label: 'Reaction', value: '--' },
  { label: 'Precision', value: '--' },
];

export default function AimTest() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [targets, setTargets] = useState<Target[]>([]);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [hitCount, setHitCount] = useState(0);
  const [missCount, setMissCount] = useState(0);
  const [totalClicks, setTotalClicks] = useState(0);
  const [flashAlpha, setFlashAlpha] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const animationRef = useRef<number | undefined>();
  const drawTimeoutRef = useRef<number | undefined>();
  const spawnIntervalRef = useRef<number | undefined>();
  const timerIntervalRef = useRef<number | undefined>();
  const isRunningRef = useRef(false);

  // Sync isRunning to ref for use in intervals
  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  // Draw the canvas content - NO COMBO DRAWING
  const drawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dark background
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Miss flash overlay
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 0, 50, ${flashAlpha * 0.6})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Grid lines (subtle crosshair)
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.08)';
    ctx.lineWidth = 1;

    const step = 40;
    for (let x = step; x < canvas.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }

    for (let y = step; y < canvas.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Center crosshair (subtle)
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const crosshairSize = 20;
    const gap = 8;

    ctx.strokeStyle = 'rgba(168, 85, 247, 0.15)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(cx, cy - gap);
    ctx.lineTo(cx, cy - gap - crosshairSize);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy + gap);
    ctx.lineTo(cx, cy + gap + crosshairSize);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - gap, cy);
    ctx.lineTo(cx - gap - crosshairSize, cy);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + gap, cy);
    ctx.lineTo(cx + gap + crosshairSize, cy);
    ctx.stroke();

    ctx.fillStyle = 'rgba(168, 85, 247, 0.2)';
    ctx.beginPath();
    ctx.arc(cx, cy, 2, 0, Math.PI * 2);
    ctx.fill();

    // Draw particles
    particles.forEach((particle) => {
      const lifeRatio = Math.max(particle.life / particle.maxLife, 0);
      ctx.globalAlpha = lifeRatio;
      
      ctx.shadowColor = particle.color;
      ctx.shadowBlur = 15;
      
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, Math.max(particle.radius * lifeRatio, 0.5), 0, Math.PI * 2);
      ctx.fillStyle = particle.color;
      ctx.fill();
      
      ctx.shadowBlur = 0;
    });
    ctx.globalAlpha = 1;

    // Draw targets
    targets.forEach((target) => {
      const gradient = ctx.createRadialGradient(
        target.x - target.radius * 0.3,
        target.y - target.radius * 0.3,
        0,
        target.x,
        target.y,
        target.radius
      );
      gradient.addColorStop(0, '#c084fc');
      gradient.addColorStop(0.5, '#a855f7');
      gradient.addColorStop(1, '#7c3aed');

      ctx.shadowColor = 'rgba(168, 85, 247, 0.5)';
      ctx.shadowBlur = 15;

      ctx.beginPath();
      ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const highlightGradient = ctx.createRadialGradient(
        target.x - target.radius * 0.3,
        target.y - target.radius * 0.4,
        0,
        target.x - target.radius * 0.3,
        target.y - target.radius * 0.4,
        target.radius * 0.5
      );
      highlightGradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
      highlightGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.beginPath();
      ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
      ctx.fillStyle = highlightGradient;
      ctx.fill();
    });
  };

  // Animation loop for particles
  const animateParticles = () => {
    setParticles(prev => {
      const updated = prev
        .map(p => ({
          ...p,
          x: p.x + p.vx,
          y: p.y + p.vy,
          vy: p.vy + 0.08,
          life: p.life - 0.015,
        }))
        .filter(p => p.life > 0);
      
      if (updated.length > 0 && isRunningRef.current) {
        animationRef.current = requestAnimationFrame(animateParticles);
      } else {
        animationRef.current = undefined;
      }
      
      return updated;
    });
  };

  // Flash animation
  const triggerFlash = () => {
    setFlashAlpha(1);
    let alpha = 1;
    const flashInterval = setInterval(() => {
      alpha -= 0.05;
      setFlashAlpha(alpha);
      if (alpha <= 0) {
        clearInterval(flashInterval);
        setFlashAlpha(0);
      }
    }, 16);
  };

  // Handle resize
  const resizeCanvas = () => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const rect = container.getBoundingClientRect();
    const width = rect.width;
    const height = 400;

    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    setCanvasSize({ width, height });
    drawCanvas();
  };

  // Spawn a single target - uses ref for isRunning
  const spawnTarget = (currentTargets: Target[]) => {
    const canvas = canvasRef.current;
    if (!canvas || !isRunningRef.current) return null;

    const width = canvas.width;
    const height = canvas.height;
    const padding = 40;
    const maxAttempts = 50;
    let attempts = 0;
    const radius = Math.floor(Math.random() * 16) + 20;

    while (attempts < maxAttempts) {
      attempts++;
      const x = Math.random() * (width - padding * 2) + padding;
      const y = Math.random() * (height - padding * 2) + padding;

      let overlaps = false;
      for (const existing of currentTargets) {
        const dx = existing.x - x;
        const dy = existing.y - y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const minDistance = existing.radius + radius + 10;

        if (distance < minDistance) {
          overlaps = true;
          break;
        }
      }

      if (!overlaps) {
        return {
          id: Date.now() + Math.random(),
          x,
          y,
          radius,
        };
      }
    }
    return null;
  };

  // Start the test
  const startTest = () => {
    if (isRunning) return;
    
    setIsRunning(true);
    setTimeLeft(30);
    setHitCount(0);
    setMissCount(0);
    setTotalClicks(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setTargets([]);
    setParticles([]);
    setFlashAlpha(0);

    // Spawn initial targets using functional update
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        setTargets(prev => {
          const newTarget = spawnTarget(prev);
          if (newTarget) {
            console.log(`🎯 Initial target ${i+1} spawned at (${Math.round(newTarget.x)}, ${Math.round(newTarget.y)})`);
            return [...prev, newTarget];
          }
          return prev;
        });
      }, i * 100);
    }

    // Start spawn interval (every 500ms)
    if (spawnIntervalRef.current !== undefined) {
      clearInterval(spawnIntervalRef.current);
    }
    spawnIntervalRef.current = setInterval(() => {
      setTargets(prev => {
        if (prev.length < 10) {
          const newTarget = spawnTarget(prev);
          if (newTarget) {
            console.log(`🎯 Spawned target at (${Math.round(newTarget.x)}, ${Math.round(newTarget.y)})`);
            return [...prev, newTarget];
          }
        }
        return prev;
      });
    }, 500) as unknown as number;

    // Start timer
    if (timerIntervalRef.current !== undefined) {
      clearInterval(timerIntervalRef.current);
    }
    timerIntervalRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          endTest();
          return 0;
        }
        return prev - 1;
      });
    }, 1000) as unknown as number;
  };

  // End the test
  const endTest = () => {
    setIsRunning(false);
    
    if (spawnIntervalRef.current !== undefined) {
      clearInterval(spawnIntervalRef.current);
      spawnIntervalRef.current = undefined;
    }
    
    if (timerIntervalRef.current !== undefined) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = undefined;
    }
    
    if (animationRef.current !== undefined) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = undefined;
    }

    // Calculate final score - total hits
    const finalScore = hitCount;
    setScore(finalScore);
    
    const accuracy = Math.round((hitCount / Math.max(totalClicks, 1)) * 100);
    console.log(`🏁 Test complete! Score: ${finalScore}`);
    console.log(`   Hits: ${hitCount}, Misses: ${missCount}, Total: ${totalClicks}, Accuracy: ${accuracy}%`);
    console.log(`   Max Combo: ${maxCombo}x`);
  };

  // Create explosion particles
  const createExplosion = (x: number, y: number, count: number = 50) => {
    const colors = ['#c084fc', '#a855f7', '#ffffff', '#e879f9', '#8b5cf6'];
    const newParticles: Particle[] = [];
    
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 8 + 3;
      const color = colors[Math.floor(Math.random() * colors.length)];
      
      newParticles.push({
        id: Date.now() + i + Math.random(),
        x: x + (Math.random() - 0.5) * 5,
        y: y + (Math.random() - 0.5) * 5,
        vx: Math.cos(angle) * speed * (Math.random() * 0.6 + 0.4),
        vy: Math.sin(angle) * speed * (Math.random() * 0.6 + 0.4) - 2,
        radius: Math.random() * 4 + 2,
        color: color,
        life: 1,
        maxLife: 1,
      });
    }
    
    setParticles(prev => [...prev, ...newParticles]);
    
    if (!animationRef.current && newParticles.length > 0 && isRunningRef.current) {
      animationRef.current = requestAnimationFrame(animateParticles);
    }
  };

  // Handle canvas click
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isRunning) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const mouseX = (e.clientX - rect.left) * scaleX;
    const mouseY = (e.clientY - rect.top) * scaleY;

    setTotalClicks(prev => prev + 1);

    let hit = false;
    for (let i = targets.length - 1; i >= 0; i--) {
      const target = targets[i];
      const dx = target.x - mouseX;
      const dy = target.y - mouseY;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance <= target.radius) {
        hit = true;
        setHitCount(prev => prev + 1);
        
        // Increment combo
        const newCombo = combo + 1;
        setCombo(newCombo);
        if (newCombo > maxCombo) {
          setMaxCombo(newCombo);
        }
        console.log(`🎯 HIT! Target ${target.id} - Combo: ${newCombo}x`);

        createExplosion(target.x, target.y, 50);
        setTargets(prev => prev.filter(t => t.id !== target.id));

        break;
      }
    }

    if (!hit) {
      // Reset combo on miss
      setCombo(0);
      setMissCount(prev => prev + 1);
      console.log(`❌ MISS at (${Math.round(mouseX)}, ${Math.round(mouseY)}) - Combo reset!`);
      triggerFlash();
    }
  };

  // Initial setup and resize listener
  useEffect(() => {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, []);

  // Redraw when canvas size changes, targets change, or particles change
  useEffect(() => {
    if (canvasSize.width > 0) {
      if (drawTimeoutRef.current !== undefined) {
        cancelAnimationFrame(drawTimeoutRef.current);
      }
      drawTimeoutRef.current = requestAnimationFrame(() => {
        drawCanvas();
        drawTimeoutRef.current = undefined;
      });
    }
  }, [canvasSize, targets, particles, flashAlpha]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (spawnIntervalRef.current !== undefined) {
        clearInterval(spawnIntervalRef.current);
      }
      if (timerIntervalRef.current !== undefined) {
        clearInterval(timerIntervalRef.current);
      }
      if (animationRef.current !== undefined) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  // Format time as MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <TestLayout step={1} onContinue={() => navigate('/play/movement')}>
      <div className="flex w-full max-w-xl flex-col items-center">
        <p className="mb-6 text-center text-sm text-text-secondary sm:text-base">
          Track and hit the targets as they appear.
        </p>

        <p
          className="mb-4 font-heading text-3xl font-bold tracking-widest text-white"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formatTime(timeLeft)}
        </p>

        <div className="mb-6 flex gap-3">
          <button
            type="button"
            onClick={startTest}
            disabled={isRunning}
            className={`rounded-xl px-6 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-[0.98] ${
              isRunning
                ? 'border border-border text-text-secondary cursor-not-allowed opacity-50'
                : 'border border-primary text-primary hover:bg-primary/10 hover:shadow-primary-glow'
            }`}
          >
            {isRunning ? 'Running...' : 'Start Test'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              setTargets([]);
              setParticles([]);
              setFlashAlpha(0);
              setTimeLeft(30);
              setHitCount(0);
              setMissCount(0);
              setTotalClicks(0);
              setScore(0);
              setCombo(0);
              setMaxCombo(0);
              if (spawnIntervalRef.current !== undefined) {
                clearInterval(spawnIntervalRef.current);
                spawnIntervalRef.current = undefined;
              }
              if (timerIntervalRef.current !== undefined) {
                clearInterval(timerIntervalRef.current);
                timerIntervalRef.current = undefined;
              }
              if (animationRef.current !== undefined) {
                cancelAnimationFrame(animationRef.current);
                animationRef.current = undefined;
              }
            }}
            className="rounded-xl border border-border px-6 py-2.5 text-sm font-semibold text-text-secondary transition-all duration-200 hover:bg-border/20 active:scale-[0.98]"
          >
            Reset
          </button>
        </div>

        {/* Canvas Container with Combo on LEFT and RIGHT sides */}
        <div className="relative flex w-full items-center gap-4">
          {/* LEFT Combo - outside canvas */}
          <div className="w-20 flex-shrink-0 text-center">
            {isRunning && combo > 0 && (
              <div className="animate-pulse">
                <p className="font-heading text-sm font-bold text-yellow-400">COMBO</p>
                <p className="font-heading text-2xl font-extrabold text-yellow-400">
                  {combo}x
                </p>
              </div>
            )}
          </div>

          {/* Canvas */}
          <div
            ref={containerRef}
            className="relative flex-1 rounded-2xl border border-primary bg-surface overflow-hidden"
            style={{ height: '400px' }}
          >
            <canvas
              ref={canvasRef}
              className="absolute inset-0 h-full w-full cursor-crosshair"
              onClick={handleCanvasClick}
            />
          </div>

          {/* RIGHT Combo - outside canvas */}
          <div className="w-20 flex-shrink-0 text-center">
            {isRunning && combo > 0 && (
              <div className="animate-pulse">
                <p className="font-heading text-sm font-bold text-yellow-400">COMBO</p>
                <p className="font-heading text-2xl font-extrabold text-yellow-400">
                  {combo}x
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Stats Row */}
        <div className="mt-6 grid w-full max-w-md grid-cols-3 gap-3">
          <div className="rounded-xl border border-border bg-surface px-3 py-3 text-center">
            <p className="text-xs text-text-secondary">Hits</p>
            <p className="mt-1 font-heading text-lg font-semibold text-green-400">
              {hitCount}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface px-3 py-3 text-center">
            <p className="text-xs text-text-secondary">Misses</p>
            <p className="mt-1 font-heading text-lg font-semibold text-red-400">
              {missCount}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface px-3 py-3 text-center">
            <p className="text-xs text-text-secondary">Accuracy</p>
            <p className="mt-1 font-heading text-lg font-semibold text-white">
              {totalClicks === 0 ? '--' : `${Math.round((hitCount / totalClicks) * 100)}%`}
            </p>
          </div>
        </div>

        {/* Score and Combo display when test ends */}
        {!isRunning && timeLeft === 0 && (
          <div className="mt-4 flex gap-4">
            <div className="rounded-xl border border-primary bg-primary/10 px-6 py-3 text-center">
              <p className="text-sm text-text-secondary">Final Score</p>
              <p className="font-heading text-2xl font-bold text-primary-glow">{score}</p>
            </div>
            {maxCombo > 0 && (
              <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/10 px-6 py-3 text-center">
                <p className="text-sm text-text-secondary">Max Combo</p>
                <p className="font-heading text-2xl font-bold text-yellow-400">{maxCombo}x</p>
              </div>
            )}
          </div>
        )}
      </div>
    </TestLayout>
  );
}