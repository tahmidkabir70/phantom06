import {AlertTriangle, ArrowLeft, Hand, RotateCcw} from 'lucide-react';
import {useRef, useState} from 'react';
import {DEFAULT_GESTURE_CONFIG, GestureConfig} from '../types';

interface GestureSettingsViewProps {
  gestures: GestureConfig;
  onUpdate: (patch: Partial<GestureConfig>) => void;
  onReset: () => void;
  onBack: () => void;
}

export function GestureSettingsView({
  gestures,
  onUpdate,
  onReset,
  onBack,
}: GestureSettingsViewProps) {
  const [demoLog, setDemoLog] = useState<string>(
    'Double-tap inside this pad or drag two fingers downward to test gesture recognition.'
  );
  const [demoFlash, setDemoFlash] = useState<'none' | 'double' | 'swipe'>('none');

  // Tracking refs for real touch / pointer gesture demonstration
  const lastTapRef = useRef<{time: number; x: number; y: number} | null>(null);
  const twoFingerStartYRef = useRef<number | null>(null);
  const pointerStartRef = useRef<Map<number, {y: number; startY: number}>>(new Map());
  const gestureTriggeredRef = useRef(false);

  const triggerFeedback = (kind: 'double' | 'swipe', message: string) => {
    setDemoFlash(kind);
    setDemoLog(message);
    window.setTimeout(() => setDemoFlash('none'), 900);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      gestureTriggeredRef.current = false;
      const avgY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      twoFingerStartYRef.current = avgY;
      pointerStartRef.current.clear();
      pointerStartRef.current.set(e.touches[0].identifier, {
        y: e.touches[0].clientY,
        startY: e.touches[0].clientY,
      });
      pointerStartRef.current.set(e.touches[1].identifier, {
        y: e.touches[1].clientY,
        startY: e.touches[1].clientY,
      });
      return;
    }

    if (e.touches.length === 1) {
      twoFingerStartYRef.current = null;
      const touch = e.touches[0];
      const now = Date.now();
      const prev = lastTapRef.current;

      if (
        prev &&
        now - prev.time <= gestures.doubleTapTimeoutMs &&
        Math.hypot(touch.clientX - prev.x, touch.clientY - prev.y) < 36
      ) {
        lastTapRef.current = null;
        if (gestures.doubleTapEnabled) {
          triggerFeedback('double', 'Double Tap detected — would navigate directly to Formula Sheet.');
        } else {
          setDemoLog('Double Tap detected, but the shortcut is currently disabled.');
        }
      } else {
        lastTapRef.current = {time: now, x: touch.clientX, y: touch.clientY};
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 2 || twoFingerStartYRef.current === null || gestureTriggeredRef.current) {
      return;
    }
    const t0 = e.touches[0];
    const t1 = e.touches[1];
    const s0 = pointerStartRef.current.get(t0.identifier);
    const s1 = pointerStartRef.current.get(t1.identifier);
    if (!s0 || !s1) return;

    const d0 = t0.clientY - s0.startY;
    const d1 = t1.clientY - s1.startY;
    const avgDelta = (d0 + d1) / 2;

    if (d0 > 20 && d1 > 20 && avgDelta >= gestures.swipeMinDistancePx) {
      gestureTriggeredRef.current = true;
      twoFingerStartYRef.current = null;
      if (gestures.twoFingerSwipeEnabled) {
        triggerFeedback(
          'swipe',
          `Two-Finger Swipe detected (${Math.round(avgDelta)} px) — would navigate to Formula Sheet.`
        );
      } else {
        setDemoLog('Two-Finger Swipe detected, but the shortcut is currently disabled.');
      }
    }
  };

  const handleTouchEnd = () => {
    twoFingerStartYRef.current = null;
    pointerStartRef.current.clear();
    gestureTriggeredRef.current = false;
  };

  const handleDoubleClick = () => {
    if (gestures.doubleTapEnabled) {
      triggerFeedback(
        'double',
        'Double Tap detected — Android WebView would return to Formula Sheet immediately.'
      );
    } else {
      setDemoLog('Double Tap detected, but the shortcut is currently disabled.');
    }
  };

  const simulateTwoFingerSwipe = () => {
    if (gestures.twoFingerSwipeEnabled) {
      triggerFeedback(
        'swipe',
        `Simulated Two-Finger Downward Swipe (${gestures.swipeMinDistancePx}px+) — returns to Formula Sheet.`
      );
    } else {
      setDemoLog('Enable Two-Finger Swipe to Return to activate this gesture.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-sm text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back</span>
      </button>

      <header className="mt-3 border-b border-[var(--border-hairline)] pb-6">
        <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
          Gesture Settings
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          Optional native Android navigation shortcuts processed inside PHANTOM’s Kotlin
          touch-event coordinator above the Instagram WebView. Both gestures remain optional and
          are navigation conveniences, not security or privacy guarantees.
        </p>
      </header>

      {/* Instagram Interaction Conflict Warning */}
      <div className="mt-6 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div className="space-y-1.5 text-sm leading-relaxed">
            <h2 className="font-display font-semibold text-[var(--text-primary)]">
              Instagram double-tap conflict notice
            </h2>
            <p className="text-[var(--text-secondary)]">
              Instagram uses double-tap on posts to trigger the Like action. When Double Tap to
              Return is enabled, both actions compete for the same touch surface and cannot reliably
              work simultaneously. Toggle Double Tap off below whenever you prefer normal Instagram
              double-tap liking, and rely on Two-Finger Swipe Down instead.
            </p>
          </div>
        </div>
      </div>

      {/* Toggles & Thresholds */}
      <section className="mt-6 divide-y divide-[var(--border-hairline)] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="flex items-start justify-between gap-4 p-5">
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Double Tap to Return
            </h3>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Two rapid taps anywhere on the Instagram WebView return directly to the Formula Sheet
              with no confirmation dialog and preserved scroll position.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={gestures.doubleTapEnabled}
            aria-label="Toggle Double Tap to Return"
            onClick={() => onUpdate({doubleTapEnabled: !gestures.doubleTapEnabled})}
            className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
              gestures.doubleTapEnabled ? 'bg-[var(--accent)]' : 'bg-[var(--bg-surface-alt)] ring-1 ring-[var(--border-strong)]'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                gestures.doubleTapEnabled ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="double-tap-window" className="text-[var(--text-secondary)]">
              Double-tap timing window
            </label>
            <span className="font-mono-data font-medium text-[var(--text-primary)]">
              {gestures.doubleTapTimeoutMs} ms
            </span>
          </div>
          <input
            id="double-tap-window"
            type="range"
            min={180}
            max={420}
            step={20}
            value={gestures.doubleTapTimeoutMs}
            onChange={(e) => onUpdate({doubleTapTimeoutMs: Number(e.target.value)})}
            className="mt-3 w-full accent-blue-500"
          />
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Shorter windows reduce accidental triggers during fast scrolling or repeated tapping.
          </p>
        </div>

        <div className="flex items-start justify-between gap-4 p-5">
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Two-Finger Swipe to Return
            </h3>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Place two fingers on the upper portion of the WebView and swipe both downward in the
              same direction to return immediately.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={gestures.twoFingerSwipeEnabled}
            aria-label="Toggle Two-Finger Swipe to Return"
            onClick={() => onUpdate({twoFingerSwipeEnabled: !gestures.twoFingerSwipeEnabled})}
            className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
              gestures.twoFingerSwipeEnabled ? 'bg-[var(--accent)]' : 'bg-[var(--bg-surface-alt)] ring-1 ring-[var(--border-strong)]'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                gestures.twoFingerSwipeEnabled ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="swipe-distance" className="text-[var(--text-secondary)]">
              Minimum downward swipe distance
            </label>
            <span className="font-mono-data font-medium text-[var(--text-primary)]">
              {gestures.swipeMinDistancePx} px
            </span>
          </div>
          <input
            id="swipe-distance"
            type="range"
            min={90}
            max={260}
            step={10}
            value={gestures.swipeMinDistancePx}
            onChange={(e) => onUpdate({swipeMinDistancePx: Number(e.target.value)})}
            className="mt-3 w-full accent-blue-500"
          />
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Both touch pointers must move downward together; opposite motion or single-finger
            scrolling is ignored.
          </p>
        </div>
      </section>

      {/* Interactive Gesture Demo Pad */}
      <section className="mt-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Hand className="h-4 w-4 text-[var(--accent-text)]" />
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Interactive Gesture Demonstration
            </h2>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset defaults</span>
          </button>
        </div>

        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          onDoubleClick={handleDoubleClick}
          role="region"
          aria-label="Interactive gesture test pad"
          className={`mt-4 flex min-h-[190px] select-none flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition-colors ${
            demoFlash === 'double'
              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
              : demoFlash === 'swipe'
              ? 'border-emerald-400 bg-emerald-500/10'
              : 'border-[var(--border-strong)] bg-[var(--bg-surface-alt)]'
          }`}
        >
          <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
            {demoFlash === 'double'
              ? 'Double Tap Recognized'
              : demoFlash === 'swipe'
              ? 'Two-Finger Swipe Recognized'
              : 'Touch / Double-Click Test Surface'}
          </p>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]" aria-live="polite">
            {demoLog}
          </p>
          <button
            type="button"
            onClick={simulateTwoFingerSwipe}
            className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)]"
          >
            Test two-finger swipe (desktop)
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
          Defaults: Double Tap ({DEFAULT_GESTURE_CONFIG.doubleTapEnabled ? 'Enabled' : 'Disabled'}) ·
          Two-Finger Swipe ({DEFAULT_GESTURE_CONFIG.twoFingerSwipeEnabled ? 'Enabled' : 'Disabled'}).
          Settings persist in localStorage on web and SharedPreferences in the Android app.
        </p>
      </section>
    </div>
  );
}
