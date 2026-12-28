import { MotLecteur } from "@/src/types/lecons";

export type PlayerPhase =
  | "idle"
  | "playing_source"
  | "waiting"
  | "playing_translation"
  | "completed";

export interface PlayerStageProps {
  currentMot: MotLecteur | null;
  phase: PlayerPhase;
  isPlaying: boolean;
  isTranslationVisible: boolean;
  isReversed: boolean;
  hasTranslation: boolean;
  totalMots: number;
  waitingTotalMs: number;
  waitingRemainingMs: number;
  currentEvaluation : (EvaluationResult | null);
  evaluationSummary: SessionEvaluationSummary;
  onSkip: () => void;
  onRestart: () => void;
  onEvaluate: (result: EvaluationResult) => void
}

export interface PlayerControlsProps {
  currentIndex: number;
  totalMots: number;
  isPlaying: boolean;
  volume: number;
  isMuted: boolean;
  silenceSeconds: number;  
  canGoPrevious: boolean;
  canGoNext: boolean;
  canReverse: boolean;
  progressPercent: number;
  isFullscreen: boolean;
  isShuffled: boolean;
  isReversed: boolean;
  onTogglePlayPause: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onGoToIndex: (index: number) => void;
  onVolumeChange: (volume: number) => void;
  onSilenceChange: (seconds: number) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleShuffle: () => void;
  onToggleReverse: () => void;
  
}

export interface CountdownTimerProps {
  remainingMs: number;
  totalMs: number;
  isPlaying: boolean;
}

export type EvaluationResult = "correct" | "incorrect";

export interface SessionEvaluationSummary {
  correctCount : number
  incorrectCount : number
  evaluatedCount: number
  successRate: number | null 
}

