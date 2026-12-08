// LOGIC-007: Single throttled inactivity timer for authenticated portal sessions.

export const INACTIVITY_EVENTS = [
  'mousemove',
  'mousedown',
  'keydown',
  'scroll',
  'touchstart',
  'click',
] as const;

export interface EventTargetLike {
  addEventListener: (type: string, listener: () => void, options?: { passive?: boolean }) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export interface InactivityTimerOptions {
  timeoutMs: number;
  onTimeout: () => void;
  throttleMs?: number;
  target?: EventTargetLike | null;
  now?: () => number;
}

export interface InactivityTimerHandle {
  recordActivity: () => void;
  stop: () => void;
}

export function createInactivityTimer(options: InactivityTimerOptions): InactivityTimerHandle {
  const {
    timeoutMs,
    onTimeout,
    throttleMs = 1000,
    target = typeof window !== 'undefined' ? (window as unknown as EventTargetLike) : null,
    now = () => Date.now(),
  } = options;

  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let lastActivityAt = now();
  let stopped = false;
  let timedOut = false;

  const armTimer = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    if (stopped || timedOut) return;
    timeoutId = setTimeout(() => {
      timeoutId = null;
      if (stopped || timedOut) return;
      timedOut = true;
      onTimeout();
    }, timeoutMs);
  };

  const recordActivity = () => {
    if (stopped || timedOut) return;
    const current = now();
    if (current - lastActivityAt < throttleMs) return;
    lastActivityAt = current;
    armTimer();
  };

  if (target) {
    for (const eventName of INACTIVITY_EVENTS) {
      target.addEventListener(eventName, recordActivity, { passive: true });
    }
  }

  armTimer();

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    if (target) {
      for (const eventName of INACTIVITY_EVENTS) {
        target.removeEventListener(eventName, recordActivity);
      }
    }
  };

  return { recordActivity, stop };
}
