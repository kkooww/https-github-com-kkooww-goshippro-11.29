import { FeedbackReviewState } from "@/backend";

export type DiffKind = "same" | "del" | "add";

export interface DiffSegment {
  kind: DiffKind;
  text: string;
}

/** Above this many table cells the diff falls back to common prefix and suffix. */
const MAX_CELLS = 3_000_000;

function push(out: DiffSegment[], kind: DiffKind, char: string) {
  const last = out[out.length - 1];
  if (last && last.kind === kind) last.text += char;
  else out.push({ kind, text: char });
}

function coarseDiff(a: string[], b: string[]): DiffSegment[] {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const out: DiffSegment[] = [];
  const add = (kind: DiffKind, chars: string[]) => {
    if (chars.length > 0) out.push({ kind, text: chars.join("") });
  };
  add("same", a.slice(0, start));
  add("del", a.slice(start, endA));
  add("add", b.slice(start, endB));
  add("same", a.slice(endA));
  return out;
}

/** Character level diff between the suggestion original and the final text. */
export function diffText(original: string, edited: string): DiffSegment[] {
  const a = Array.from(original);
  const b = Array.from(edited);
  if (a.length === 0 && b.length === 0) return [];
  if ((a.length + 1) * (b.length + 1) > MAX_CELLS) return coarseDiff(a, b);

  const width = b.length + 1;
  const table = new Uint16Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i * width + j] =
        a[i] === b[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }

  const out: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push(out, "same", a[i]);
      i++;
      j++;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      push(out, "del", a[i]);
      i++;
    } else {
      push(out, "add", b[j]);
      j++;
    }
  }
  while (i < a.length) push(out, "del", a[i++]);
  while (j < b.length) push(out, "add", b[j++]);
  return out;
}

export const FEEDBACK_STATE_LABEL: Record<FeedbackReviewState, string> = {
  [FeedbackReviewState.pending]: "待审核",
  [FeedbackReviewState.adopted]: "已采纳优化",
  [FeedbackReviewState.ignored]: "已忽略",
};

export const FEEDBACK_STATE_ORDER: FeedbackReviewState[] = [
  FeedbackReviewState.pending,
  FeedbackReviewState.adopted,
  FeedbackReviewState.ignored,
];
