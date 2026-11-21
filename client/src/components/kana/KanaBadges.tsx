import { Badge } from "@/components/ui/badge";
import {
  formatDirectionLabel,
  formatModeLabel,
  formatScriptLabel,
} from "@/lib/kanaMeta";
import type {
  HistoryScriptFilter,
  KanaScript,
  KanjiQuestionType,
  QuizDirection,
  QuizMode,
  ScriptFilter,
} from "@/types/api";

export function ScriptBadge({
  script,
}: {
  script: HistoryScriptFilter | ScriptFilter | KanaScript;
}) {
  if (script === "hiragana") {
    return (
      <Badge
        variant="secondary"
        className="border border-primary/20 bg-primary/10 text-primary"
      >
        {formatScriptLabel(script)}
      </Badge>
    );
  }
  if (script === "katakana") {
    return (
      <Badge
        variant="secondary"
        className="border border-[#C84B31]/25 bg-[#C84B31]/10 text-[#C84B31] dark:text-[#E56B55]"
      >
        {formatScriptLabel(script)}
      </Badge>
    );
  }
  if (script === "kanji") {
    return (
      <Badge
        variant="secondary"
        className="border border-amber-600/25 bg-amber-500/15 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/20 dark:text-amber-300"
      >
        {formatScriptLabel(script)}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-foreground">
      {formatScriptLabel(script)}
    </Badge>
  );
}

export function ModeBadge({ mode }: { mode: QuizMode }) {
  return (
    <Badge variant="outline" className="font-normal">
      {formatModeLabel(mode)}
    </Badge>
  );
}

export function DirectionBadge({
  direction,
}: {
  direction: QuizDirection | KanjiQuestionType;
}) {
  return (
    <Badge variant="outline" className="font-normal text-muted-foreground">
      {formatDirectionLabel(direction)}
    </Badge>
  );
}

export function ScoreBadge({ score }: { score: number }) {
  if (score >= 80) {
    return (
      <Badge className="bg-emerald-600/15 text-emerald-700 hover:bg-emerald-600/20 dark:bg-emerald-500/20 dark:text-emerald-300">
        {score}%
      </Badge>
    );
  }
  if (score >= 60) {
    return (
      <Badge className="bg-amber-500/15 text-amber-700 hover:bg-amber-500/20 dark:bg-amber-500/20 dark:text-amber-300">
        {score}%
      </Badge>
    );
  }
  return (
    <Badge className="bg-rose-600/15 text-rose-700 hover:bg-rose-600/20 dark:bg-rose-500/20 dark:text-rose-300">
      {score}%
    </Badge>
  );
}

export function N5PassBadge({
  score,
  compact = false,
}: {
  score: number;
  compact?: boolean;
}) {
  if (score >= 80) {
    return (
      <Badge className="border border-emerald-500/30 bg-emerald-600/15 text-emerald-700 hover:bg-emerald-600/20 dark:bg-emerald-500/20 dark:text-emerald-300">
        Lulus N5
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300"
    >
      {compact ? "Belum ≥80%" : "Target ≥ 80%"}
    </Badge>
  );
}
