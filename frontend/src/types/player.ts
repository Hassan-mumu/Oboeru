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
  isWritingMode: boolean;
  isWritingTimerEnabled: boolean;
  hasTranslation: boolean;
  totalMots: number;
  waitingTotalMs: number;
  saveStatus: SessionSaveStatus;
  writtenDraft: string;
  waitingRemainingMs: number;
  currentEvaluation : (EvaluationResult | null);
  currentWrittenAnswer: string | null;
  evaluationSummary: SessionEvaluationSummary;
  onSkip: () => void;
  onRestart: () => void;
  onEvaluate: (result: EvaluationResult) => void
  onWrittenDraftChange: (value: string) => void;
  onSubmitWrittenAnswer: () => void;
  onOverrideWrittenAnswer: () => void;
  onContinueWrittenReview: () => void;
  onToggleWritingTimer: () => void;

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
  canUseWritingMode: boolean;
  progressPercent: number;
  isFullscreen: boolean;
  isShuffled: boolean;
  isReversed: boolean;
  isWritingMode: boolean;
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
  onToggleWritingMode: () => void;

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

export type SensRevision = "source_vers_trad" | "trad_vers_source"
export type SessionSaveStatus = "idle" | "saving" | "saved" | "error"  

export interface RevisionItemPayload {
  mot_id: string
  est_correct: boolean
  texte_saisi?: string | null
}

export interface SaveSessionPayload {
  sens_revision: SensRevision
  duree_ecoute_secondes: number
  revisions: RevisionItemPayload[]
}

export interface SessionEnregistreeResponse {
  session_id: string
  lecon_id: string
  mode: "actif" | "passif" | "ecrit" | "tmr"
  sens_revision: string
  nb_revisions: number
  nb_correctes: number
  nb_ecoutes: number
  date_debut: string
  date_fin: string
}

