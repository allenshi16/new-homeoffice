export type Phase = 'focus' | 'break';
export type Status = 'idle' | 'running' | 'paused';

export interface TimerSnapshot {
  status: Status;
  phase: Phase;
  remainingMs: number;
  totalMs: number;
  cycles: number;
}

interface Persisted {
  status: Status;
  phase: Phase;
  endsAt: number | null;
  remainingMs: number;
  cycles: number;
  focusMs: number;
  breakMs: number;
  autoContinue: boolean;
}

export interface TimerOptions {
  focusMs: number;
  breakMs: number;
  autoContinue: boolean;
  storageKey: string;
  onTick: (s: TimerSnapshot) => void;
  onPhaseEnd: (ended: Phase, next: Phase) => void;
}

const TICK_MS = 250;

/**
 * Countdown is derived from an absolute end timestamp, never accumulated from
 * interval ticks: browsers throttle background tabs to ~1/min, so a decrementing
 * counter drifts by minutes while a timestamp stays correct.
 */
export class Timer {
  private opts: TimerOptions;
  private status: Status = 'idle';
  private phase: Phase = 'focus';
  private endsAt: number | null = null;
  private remainingMs: number;
  private cycles = 0;
  private tickHandle: number | null = null;
  private fireHandle: number | null = null;

  constructor(opts: TimerOptions) {
    this.opts = opts;
    this.remainingMs = opts.focusMs;
    this.restore();
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pagehide', this.persist);
  }

  private duration(phase: Phase = this.phase): number {
    return phase === 'focus' ? this.opts.focusMs : this.opts.breakMs;
  }

  getTiming(): { focusMs: number; breakMs: number; autoContinue: boolean } {
    const { focusMs, breakMs, autoContinue } = this.opts;
    return { focusMs, breakMs, autoContinue };
  }

  snapshot(): TimerSnapshot {
    return {
      status: this.status,
      phase: this.phase,
      remainingMs: this.remaining(),
      totalMs: this.duration(),
      cycles: this.cycles,
    };
  }

  private remaining(): number {
    if (this.status === 'running' && this.endsAt !== null) {
      return Math.max(0, this.endsAt - Date.now());
    }
    return Math.max(0, this.remainingMs);
  }

  start(): void {
    if (this.status === 'running') return;
    const ms = this.status === 'paused' ? this.remainingMs : this.duration();
    this.remainingMs = ms;
    this.endsAt = Date.now() + ms;
    this.status = 'running';
    this.schedule();
    this.persist();
    this.emit();
  }

  pause(): void {
    if (this.status !== 'running') return;
    this.remainingMs = this.remaining();
    this.endsAt = null;
    this.status = 'paused';
    this.clearTimers();
    this.persist();
    this.emit();
  }

  reset(): void {
    this.clearTimers();
    this.status = 'idle';
    this.phase = 'focus';
    this.endsAt = null;
    this.remainingMs = this.opts.focusMs;
    this.cycles = 0;
    this.persist();
    this.emit();
  }

  /** Jump to the end of the current phase without waiting it out. */
  skip(): void {
    if (this.status === 'idle') return;
    this.transition();
  }

  setDurations(focusMs: number, breakMs: number, autoContinue: boolean): void {
    this.opts.focusMs = focusMs;
    this.opts.breakMs = breakMs;
    this.opts.autoContinue = autoContinue;
    this.clearTimers();
    this.status = 'idle';
    this.phase = 'focus';
    this.endsAt = null;
    this.remainingMs = focusMs;
    this.persist();
    this.emit();
  }

  private schedule(): void {
    this.clearTimers();
    this.tickHandle = window.setInterval(() => {
      if (this.remaining() <= 0) this.advance();
      else this.emit();
    }, TICK_MS);
    // Separate timeout so the transition fires as close to the deadline as the
    // browser allows, rather than waiting for the next throttled tick.
    this.fireHandle = window.setTimeout(() => this.advance(), this.remaining() + 20);
  }

  private clearTimers(): void {
    if (this.tickHandle !== null) window.clearInterval(this.tickHandle);
    if (this.fireHandle !== null) window.clearTimeout(this.fireHandle);
    this.tickHandle = null;
    this.fireHandle = null;
  }

  private advance(): void {
    if (this.status !== 'running') return;
    this.transition();
  }

  private transition(): void {
    this.clearTimers();
    const ended = this.phase;
    const next: Phase = ended === 'focus' ? 'break' : 'focus';
    if (ended === 'focus') this.cycles += 1;
    this.phase = next;
    this.remainingMs = this.duration(next);
    this.opts.onPhaseEnd(ended, next);

    if (this.opts.autoContinue) {
      this.endsAt = Date.now() + this.remainingMs;
      this.status = 'running';
      this.schedule();
    } else {
      this.endsAt = null;
      this.status = 'idle';
    }
    this.persist();
    this.emit();
  }

  private onVisibility = (): void => {
    if (document.visibilityState !== 'visible') return;
    if (this.status !== 'running') {
      this.emit();
      return;
    }
    if (this.remaining() <= 0) this.advance();
    else this.schedule();
    this.emit();
  };

  private emit(): void {
    this.opts.onTick(this.snapshot());
  }

  private persist = (): void => {
    const data: Persisted = {
      status: this.status,
      phase: this.phase,
      endsAt: this.endsAt,
      remainingMs: this.remainingMs,
      cycles: this.cycles,
      focusMs: this.opts.focusMs,
      breakMs: this.opts.breakMs,
      autoContinue: this.opts.autoContinue,
    };
    try {
      localStorage.setItem(this.opts.storageKey, JSON.stringify(data));
    } catch {
      /* storage unavailable (private mode / blocked) — timer still works in-memory */
    }
  };

  private restore(): void {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(this.opts.storageKey);
    } catch {
      return;
    }
    if (!raw) return;

    let data: Persisted;
    try {
      data = JSON.parse(raw) as Persisted;
    } catch {
      return;
    }
    if (typeof data?.remainingMs !== 'number' || typeof data?.focusMs !== 'number') return;

    this.opts.focusMs = data.focusMs;
    this.opts.breakMs = data.breakMs;
    this.opts.autoContinue = data.autoContinue;
    this.phase = data.phase === 'break' ? 'break' : 'focus';
    this.cycles = data.cycles || 0;

    if (data.status === 'running' && typeof data.endsAt === 'number') {
      if (data.endsAt > Date.now()) {
        this.endsAt = data.endsAt;
        this.status = 'running';
        this.schedule();
        return;
      }
      // Deadline passed while the page was closed: land on the next phase, idle.
      if (this.phase === 'focus') this.cycles += 1;
      this.phase = this.phase === 'focus' ? 'break' : 'focus';
      this.status = 'idle';
      this.remainingMs = this.duration();
      return;
    }

    this.status = data.status === 'paused' ? 'paused' : 'idle';
    this.remainingMs = this.status === 'paused' ? data.remainingMs : this.duration();
  }

  destroy(): void {
    this.clearTimers();
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pagehide', this.persist);
  }
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}