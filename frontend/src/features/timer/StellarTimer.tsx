import type { CSSProperties } from "react";
import type { TimerMode } from "./deriveStage";
import { deriveStage, formatRemaining, progressOf, STAGES } from "./deriveStage";
import "./stellar-timer.css";

const RADIUS = 92;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type StageStyle = CSSProperties & Record<
  "--stage-ring" | "--stage-halo" | "--stage-core-size" | "--stage-glow",
  string
>;

type StellarTimerProps = {
  elapsedSeconds: number;
  totalSeconds: number;
  mode: TimerMode;
};

export default function StellarTimer({ elapsedSeconds, totalSeconds, mode }: StellarTimerProps) {
  const progress = progressOf(elapsedSeconds, totalSeconds);
  const stage = STAGES[deriveStage(progress, mode)];
  const remaining = formatRemaining(elapsedSeconds, totalSeconds);
  const stageStyle: StageStyle = {
    "--stage-ring": stage.ringColor,
    "--stage-halo": stage.haloColor,
    "--stage-core-size": `${stage.coreDiameter}px`,
    "--stage-glow": `${stage.glowRadius}px`,
  };

  return (
    <div
      className="stellar-timer"
      role="timer"
      aria-label={`${stage.label}, ${remaining} restantes`}
      style={stageStyle}
    >
      <div className="stellar-timer__star">
        <div className="stellar-timer__halo" aria-hidden="true" />
        <svg className="stellar-timer__ring" viewBox="0 0 200 200" aria-hidden="true">
          <circle className="stellar-timer__track" cx="100" cy="100" r={RADIUS} />
          <circle
            className="stellar-timer__arc"
            cx="100"
            cy="100"
            r={RADIUS}
            transform="rotate(-90 100 100)"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
          />
        </svg>
        <div className="stellar-timer__core" aria-hidden="true" />
      </div>
      <span className="stellar-timer__remaining">{remaining}</span>
      <span className="stellar-timer__stage">{stage.label}</span>
    </div>
  );
}
