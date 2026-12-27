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
  hasTranslation: boolean;
  totalMots: number;
  waitingTotalMs: number;
  waitingRemainingMs: number;
  onSkip: () => void;
  onRestart: () => void;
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
  progressPercent: number;
  isFullscreen: boolean;
  isShuffled: boolean;
  onTogglePlayPause: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onGoToIndex: (index: number) => void;
  onVolumeChange: (volume: number) => void;
  onSilenceChange: (seconds: number) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleShuffle: () => void;
  
}

export interface CountdownTimerProps {
  remainingMs: number;
  totalMs: number;
  isPlaying: boolean;
}