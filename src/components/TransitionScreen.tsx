import {AlertTriangle, ArrowLeft, RefreshCw} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {useOnlineStatus} from '../hooks/usePWA';
import {PhantomLogo} from './PhantomLogo';

interface TransitionScreenProps {
  reducedMotion: boolean;
  onComplete: () => void;
  onCancel: () => void;
}

export function TransitionScreen({
  reducedMotion,
  onComplete,
  onCancel,
}: TransitionScreenProps) {
  const isOnline = useOnlineStatus();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [statusMessage, setStatusMessage] = useState('Opening workspace');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const prefersReduced =
      reducedMotion ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = canvasRef.current;
    if (!canvas || prefersReduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrame = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const count = Math.min(36, Math.floor((window.innerWidth * window.innerHeight) / 28000));
    const particles = Array.from({length: count}, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      r: 1 + Math.random() * 1.4,
      a: 0.15 + Math.random() * 0.35,
    }));

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(147, 197, 253, ${p.a})`;
        ctx.fill();
      }
      animFrame = window.requestAnimationFrame(render);
    };
    render();

    return () => {
      window.cancelAnimationFrame(animFrame);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  useEffect(() => {
    setError(null);
    const prefersReduced =
      reducedMotion ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!isOnline) {
      setStatusMessage('No internet connection');
      setError(
        'An active connection is needed for external pages. You can still open the local view or return to the Formula Sheet.'
      );
      return;
    }

    setStatusMessage('Loading workspace');
    const delay = prefersReduced ? 160 : 540;
    const timer = window.setTimeout(() => {
      onComplete();
    }, delay);

    return () => window.clearTimeout(timer);
  }, [isOnline, reducedMotion, onComplete, attempt]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#07080a] px-6 text-[#eef1f6]">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[420px] w-[420px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(59,130,246,0.14) 0%, rgba(7,8,10,0) 70%)',
        }}
      />

      <div className="relative z-10 flex max-w-sm flex-col items-center text-center">
        <div className="relative flex h-36 w-36 items-center justify-center">
          <div
            aria-hidden="true"
            className={`absolute inset-0 rounded-full border border-slate-500/25 border-t-blue-500/80 ${
              reducedMotion || error ? '' : 'animate-phantom-spin'
            }`}
          />
          <div
            aria-hidden="true"
            className={`absolute inset-3 rounded-full border border-slate-400/15 border-b-slate-300/60 ${
              reducedMotion || error ? '' : 'animate-phantom-spin-reverse'
            }`}
          />
          <PhantomLogo size={54} className="text-[#eef1f6]" />
        </div>

        <h1 className="font-display mt-8 text-2xl font-semibold tracking-[0.2em] text-[#eef1f6]">
          PHANTOM
        </h1>
        <p className="mt-3 text-sm text-[#a2adbe]" aria-live="polite">
          {statusMessage}
        </p>

        {error ? (
          <div className="mt-6 w-full rounded-2xl border border-amber-500/30 bg-[#101216] p-5 text-left">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <p className="text-sm leading-relaxed text-[#cbd5e1]">{error}</p>
            </div>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={onComplete}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Open anyway</span>
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-[#eef1f6] transition hover:bg-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-col items-center gap-5">
            {!reducedMotion && (
              <div
                aria-hidden="true"
                className="h-0.5 w-24 overflow-hidden rounded-full bg-slate-800"
              >
                <div className="h-full w-1/2 rounded-full bg-blue-500" />
              </div>
            )}
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-4 py-2 text-xs font-medium text-[#9ca5b4] transition hover:text-[#eef1f6]"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
