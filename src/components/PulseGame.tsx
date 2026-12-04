"use client";

import { sfx } from "@/lib/audio";
import { haptic } from "@/lib/haptics";
import { sdk } from "@farcaster/miniapp-sdk";
import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "idle" | "playing" | "over";
type HitGrade = "perfect" | "good" | "ok";

type Floater = {
  id: number;
  label: string;
  tone: "lime" | "gold" | "sky" | "coral";
};

const STORAGE_KEY = "pulse-high-score-v2";
const FULL = 360;
const START_LIVES = 3;

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function randomZone(width: number) {
  const start = Math.random() * (FULL - width);
  return { start, width };
}

function gradeHit(needle: number, zone: { start: number; width: number }) {
  const center = zone.start + zone.width / 2;
  const dist = Math.abs(needle - center);
  const half = zone.width / 2;
  if (dist > half) return null;

  const perfectHalf = half * 0.28;
  const goodHalf = half * 0.62;
  if (dist <= perfectHalf) return "perfect" as const;
  if (dist <= goodHalf) return "good" as const;
  return "ok" as const;
}

function pointsFor(grade: HitGrade, combo: number) {
  const base = grade === "perfect" ? 100 : grade === "good" ? 60 : 30;
  const mult = 1 + Math.floor(combo / 3) * 0.25;
  return Math.round(base * mult);
}

export default function PulseGame() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [lives, setLives] = useState(START_LIVES);
  const [angle, setAngle] = useState(0);
  const [zone, setZone] = useState({ start: 48, width: 64 });
  const [direction, setDirection] = useState<1 | -1>(1);
  const [username, setUsername] = useState<string | null>(null);
  const [flash, setFlash] = useState<"lime" | "gold" | "coral" | null>(null);
  const [bump, setBump] = useState(0);
  const [shake, setShake] = useState(false);
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [lastGrade, setLastGrade] = useState<HitGrade | null>(null);

  const phaseRef = useRef<Phase>("idle");
  const angleRef = useRef(0);
  const zoneRef = useRef(zone);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const livesRef = useRef(START_LIVES);
  const dirRef = useRef<1 | -1>(1);
  const speedRef = useRef(155);
  const hitsRef = useRef(0);
  const floaterId = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    zoneRef.current = zone;
  }, [zone]);
  useEffect(() => {
    scoreRef.current = score;
  }, [score]);
  useEffect(() => {
    comboRef.current = combo;
  }, [combo]);
  useEffect(() => {
    livesRef.current = lives;
  }, [lives]);
  useEffect(() => {
    dirRef.current = direction;
  }, [direction]);

  useEffect(() => {
    const stored = Number(localStorage.getItem(STORAGE_KEY) || 0);
    if (!Number.isNaN(stored)) setHighScore(stored);

    let cancelled = false;
    (async () => {
      try {
        const context = await sdk.context;
        if (!cancelled && context?.user?.username) {
          setUsername(context.user.username);
        }
      } catch {
        // Outside Mini App hosts.
      }
      try {
        await sdk.actions.ready();
      } catch {
        // Browser preview.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const pushFloater = useCallback(
    (label: string, tone: Floater["tone"]) => {
      const id = ++floaterId.current;
      setFloaters((prev) => [...prev.slice(-3), { id, label, tone }]);
      window.setTimeout(() => {
        setFloaters((prev) => prev.filter((f) => f.id !== id));
      }, 700);
    },
    [],
  );

  const stopLoop = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const endGame = useCallback(() => {
    stopLoop();
    sfx.over();
    void haptic("error");
    setPhase("over");
    setHighScore((prev) => {
      const next = Math.max(prev, scoreRef.current);
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }, [stopLoop]);

  const tick = useCallback((ts: number) => {
    if (phaseRef.current !== "playing") return;
    if (lastTsRef.current == null) lastTsRef.current = ts;
    const dt = (ts - lastTsRef.current) / 1000;
    lastTsRef.current = ts;

    let next = angleRef.current + speedRef.current * dt * dirRef.current;
    if (next >= FULL) next -= FULL;
    if (next < 0) next += FULL;
    angleRef.current = next;
    setAngle(next);
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const spawnRound = useCallback((hitCount: number) => {
    const width = clamp(64 - hitCount * 1.8, 20, 64);
    const nextZone = randomZone(width);
    setZone(nextZone);

    // Reverse direction every few hits for spice.
    if (hitCount > 0 && hitCount % 4 === 0) {
      const nextDir = (dirRef.current === 1 ? -1 : 1) as 1 | -1;
      dirRef.current = nextDir;
      setDirection(nextDir);
      pushFloater("REVERSE", "sky");
    }

    speedRef.current = clamp(155 + hitCount * 9, 155, 390);

    // Place needle safely outside the new zone.
    const gap = 28 + Math.random() * 40;
    angleRef.current =
      (nextZone.start + nextZone.width + gap * dirRef.current + FULL) % FULL;
    setAngle(angleRef.current);
  }, [pushFloater]);

  const startGame = useCallback(() => {
    stopLoop();
    sfx.start();
    void haptic("medium");

    angleRef.current = 0;
    speedRef.current = 155;
    scoreRef.current = 0;
    comboRef.current = 0;
    livesRef.current = START_LIVES;
    hitsRef.current = 0;
    dirRef.current = 1;

    setAngle(0);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setLives(START_LIVES);
    setDirection(1);
    setLastGrade(null);
    setFlash(null);
    setPhase("playing");
    spawnRound(0);

    lastTsRef.current = null;
    rafRef.current = requestAnimationFrame(tick);
  }, [spawnRound, stopLoop, tick]);

  const registerMiss = useCallback(() => {
    sfx.miss();
    void haptic("heavy");
    setShake(true);
    window.setTimeout(() => setShake(false), 280);
    setFlash("coral");
    window.setTimeout(() => setFlash(null), 280);
    pushFloater("MISS", "coral");
    setLastGrade(null);
    comboRef.current = 0;
    setCombo(0);

    const nextLives = livesRef.current - 1;
    livesRef.current = nextLives;
    setLives(nextLives);

    if (nextLives <= 0) {
      endGame();
      return;
    }

    hitsRef.current += 1;
    spawnRound(hitsRef.current);
  }, [endGame, pushFloater, spawnRound]);

  const handleTap = useCallback(() => {
    if (phaseRef.current === "idle" || phaseRef.current === "over") {
      startGame();
      return;
    }
    if (phaseRef.current !== "playing") return;

    const grade = gradeHit(angleRef.current, zoneRef.current);
    if (!grade) {
      registerMiss();
      return;
    }

    const nextCombo = comboRef.current + 1;
    comboRef.current = nextCombo;
    setCombo(nextCombo);
    setBestCombo((b) => Math.max(b, nextCombo));

    const gained = pointsFor(grade, nextCombo);
    const nextScore = scoreRef.current + gained;
    scoreRef.current = nextScore;
    setScore(nextScore);
    setBump((n) => n + 1);
    setLastGrade(grade);

    if (grade === "perfect") {
      sfx.perfect();
      void haptic("success");
      setFlash("gold");
      pushFloater(`PERFECT +${gained}`, "gold");
    } else if (grade === "good") {
      sfx.good();
      void haptic("medium");
      setFlash("lime");
      pushFloater(`GOOD +${gained}`, "lime");
    } else {
      sfx.tap();
      void haptic("light");
      setFlash("lime");
      pushFloater(`+${gained}`, "lime");
    }
    window.setTimeout(() => setFlash(null), 280);

    hitsRef.current += 1;
    spawnRound(hitsRef.current);
  }, [pushFloater, registerMiss, spawnRound, startGame]);

  const shareScore = useCallback(async () => {
    const text =
      score === 0
        ? "Just loaded Pulse — timing game on Farcaster. Come beat my score."
        : `Scored ${score} in Pulse (best combo x${bestCombo}). Beat me.`;

    try {
      await sdk.actions.composeCast({
        text,
        embeds: [window.location.origin],
      });
    } catch {
      try {
        if (navigator.share) await navigator.share({ title: "Pulse", text });
        else await navigator.clipboard.writeText(text);
      } catch {
        // User cancelled share.
      }
    }
  }, [bestCombo, score]);

  useEffect(() => () => stopLoop(), [stopLoop]);

  const radius = 118;
  const stroke = 16;
  const center = 150;
  const needleLen = radius - 6;
  const perfectWidth = zone.width * 0.28;
  const perfectStart = zone.start + (zone.width - perfectWidth) / 2;

  const zonePath = describeArc(
    center,
    center,
    radius,
    zone.start,
    zone.start + zone.width,
  );
  const perfectPath = describeArc(
    center,
    center,
    radius,
    perfectStart,
    perfectStart + perfectWidth,
  );

  const needleRad = ((angle - 90) * Math.PI) / 180;
  const needleX = center + needleLen * Math.cos(needleRad);
  const needleY = center + needleLen * Math.sin(needleRad);
  const multiplier = 1 + Math.floor(combo / 3) * 0.25;

  return (
    <main className="relative flex min-h-dvh flex-col px-5 pb-8 pt-[max(1.1rem,env(safe-area-inset-top))]">
      <div
        aria-hidden
        className="breathe pointer-events-none absolute left-1/2 top-20 h-72 w-72 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,var(--glow),transparent_70%)]"
      />

      <header className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <p className="font-[family-name:var(--font-display)] text-4xl font-extrabold tracking-tight text-mist">
            Pulse
          </p>
          <p className="mt-1 max-w-[15rem] text-sm leading-snug text-fog">
            Hit the lime arc. Gold center = perfect. Build combos.
          </p>
        </div>
        <div className="space-y-2 text-right">
          <div className="rounded-2xl bg-ink-soft/80 px-3 py-2 backdrop-blur-sm">
            <p className="text-[0.65rem] uppercase tracking-[0.14em] text-fog">
              Best
            </p>
            <p className="font-[family-name:var(--font-display)] text-xl font-bold text-lime">
              {highScore}
            </p>
          </div>
          <div className="flex justify-end gap-1.5" aria-label={`${lives} lives`}>
            {Array.from({ length: START_LIVES }).map((_, i) => (
              <span
                key={i}
                className={`inline-block h-2.5 w-2.5 rounded-full transition ${
                  i < lives
                    ? "bg-coral shadow-[0_0_10px_rgba(255,104,72,0.55)] heart-pop"
                    : "bg-mist/15"
                }`}
              />
            ))}
          </div>
        </div>
      </header>

      <section className="relative z-10 flex flex-1 flex-col items-center justify-center">
        <div className="mb-3 flex min-h-8 items-center gap-3 text-sm">
          {phase === "playing" && (
            <>
              <span className="rounded-full bg-ink-soft/80 px-3 py-1 text-fog backdrop-blur-sm">
                Combo{" "}
                <span className="font-semibold text-mist">x{combo}</span>
              </span>
              <span className="rounded-full bg-ink-soft/80 px-3 py-1 text-fog backdrop-blur-sm">
                Mult{" "}
                <span className="font-semibold text-gold">
                  x{multiplier.toFixed(2).replace(/\.00$/, "")}
                </span>
              </span>
              <span className="rounded-full bg-ink-soft/80 px-3 py-1 text-fog backdrop-blur-sm">
                {direction === 1 ? "CW" : "CCW"}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            handleTap();
          }}
          className={`relative touch-manipulation select-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-lime/70 ${
            shake ? "shake" : ""
          }`}
          aria-label={phase === "playing" ? "Tap now" : "Start Pulse"}
        >
          <svg
            width="300"
            height="300"
            viewBox="0 0 300 300"
            className="drop-shadow-[0_22px_45px_rgba(0,0,0,0.4)]"
          >
            <defs>
              <linearGradient id="zoneGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#c8ff4d" />
                <stop offset="100%" stopColor="#8fd12a" />
              </linearGradient>
            </defs>
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#183028"
              strokeWidth={stroke}
            />
            <circle
              cx={center}
              cy={center}
              r={radius + 18}
              fill="none"
              stroke="#1c342a"
              strokeWidth={1.5}
              opacity={0.7}
            />
            <path
              d={zonePath}
              fill="none"
              stroke="url(#zoneGlow)"
              strokeWidth={stroke}
              strokeLinecap="round"
              opacity={0.95}
            />
            <path
              d={zonePath}
              fill="none"
              stroke="#c8ff4d"
              strokeWidth={stroke + 12}
              strokeLinecap="round"
              opacity={0.14}
            />
            <path
              d={perfectPath}
              fill="none"
              stroke="#ffd56a"
              strokeWidth={stroke - 2}
              strokeLinecap="round"
              opacity={0.95}
            />
            <line
              x1={center}
              y1={center}
              x2={needleX}
              y2={needleY}
              stroke="#e4f6ec"
              strokeWidth={4.5}
              strokeLinecap="round"
            />
            <circle
              cx={needleX}
              cy={needleY}
              r={5}
              fill={lastGrade === "perfect" ? "#ffd56a" : "#e4f6ec"}
            />
            <circle cx={center} cy={center} r={11} fill="#e4f6ec" />
            <circle cx={center} cy={center} r={5} fill="#07110e" />
          </svg>

          {flash && (
            <span
              className={`ring-pulse pointer-events-none absolute inset-7 rounded-full ${
                flash === "gold"
                  ? "bg-gold/35"
                  : flash === "coral"
                    ? "bg-coral/30"
                    : "bg-lime/30"
              }`}
            />
          )}

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <p
              key={bump}
              className={`font-[family-name:var(--font-display)] text-6xl font-extrabold tracking-tight text-mist ${
                bump > 0 ? "score-bump" : ""
              }`}
            >
              {score}
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.18em] text-fog">
              {phase === "playing"
                ? lastGrade ?? "tap"
                : phase === "over"
                  ? "final"
                  : "ready"}
            </p>
          </div>

          {floaters.map((f) => (
            <span
              key={f.id}
              className={`float-out pointer-events-none absolute left-1/2 top-[18%] whitespace-nowrap font-[family-name:var(--font-display)] text-sm font-bold ${
                f.tone === "gold"
                  ? "text-gold"
                  : f.tone === "sky"
                    ? "text-sky"
                    : f.tone === "coral"
                      ? "text-coral"
                      : "text-lime"
              }`}
            >
              {f.label}
            </span>
          ))}
        </button>

        <div className="mt-7 min-h-28 w-full max-w-sm text-center">
          {phase === "idle" && (
            <div className="pop-in space-y-4">
              {username ? (
                <p className="text-sm text-fog">
                  Hey{" "}
                  <span className="font-semibold text-mist">@{username}</span> —
                  three lives. Go for perfects.
                </p>
              ) : (
                <p className="text-sm text-fog">
                  Three lives. Gold = perfect. Combos multiply your score.
                </p>
              )}
              <button
                type="button"
                onClick={startGame}
                className="w-full rounded-2xl bg-lime px-6 py-4 font-[family-name:var(--font-display)] text-lg font-bold text-ink transition hover:brightness-105 active:scale-[0.98]"
              >
                Play
              </button>
            </div>
          )}

          {phase === "playing" && (
            <p className="pop-in text-sm text-fog">
              Tap the whole dial — aim for the gold center.
            </p>
          )}

          {phase === "over" && (
            <div className="pop-in space-y-4">
              <div>
                <p className="font-[family-name:var(--font-display)] text-2xl font-bold text-coral">
                  Game over
                </p>
                <p className="mt-1 text-sm text-fog">
                  Score{" "}
                  <span className="font-semibold text-mist">{score}</span>
                  {" · "}
                  best combo{" "}
                  <span className="font-semibold text-mist">x{bestCombo}</span>
                  {score >= highScore && score > 0 ? " · new best" : ""}
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={startGame}
                  className="flex-1 rounded-2xl bg-lime px-5 py-3.5 font-[family-name:var(--font-display)] font-bold text-ink transition hover:brightness-105 active:scale-[0.98]"
                >
                  Again
                </button>
                <button
                  type="button"
                  onClick={shareScore}
                  className="flex-1 rounded-2xl border border-mist/15 bg-ink-soft/80 px-5 py-3.5 font-[family-name:var(--font-display)] font-bold text-mist transition hover:border-lime/40 active:scale-[0.98]"
                >
                  Share
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    "M",
    start.x,
    start.y,
    "A",
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
  ].join(" ");
}
