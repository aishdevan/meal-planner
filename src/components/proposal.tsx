"use client";

import { Sparkles } from "lucide-react";

/** One proposed change, opaque beyond the display fields.
 *  The server echoes the full update objects back through apply. */
export type VoiceUpdate = Record<string, unknown> & {
  interpreted_as: string;
  badge?: string | null;
};
export type Proposal = { updates: VoiceUpdate[]; note: string | null };
export type ApplyResult = { applied: string[]; skipped: string[] };

/** Green summary of what was applied / skipped, with a dismiss link. */
export function ResultBanner({
  result,
  onDismiss,
}: {
  result: ApplyResult;
  onDismiss: () => void;
}) {
  return (
    <div className="mt-2 rounded-2xl bg-good-soft px-3.5 py-2.5 text-xs text-good">
      {result.applied.map((a) => (
        <div key={a}>✓ {a}</div>
      ))}
      {result.skipped.map((s) => (
        <div key={s} className="text-bad">
          ✕ {s}
        </div>
      ))}
      <button onClick={onDismiss} className="mt-1 underline">
        dismiss
      </button>
    </div>
  );
}

/** Bottom-sheet review of proposed changes, shared by the dictation and photo bars. */
export function ProposalSheet({
  proposal,
  title,
  emptyMessage,
  applying,
  onCancel,
  onApply,
  preview,
}: {
  proposal: Proposal;
  title: string;
  emptyMessage: string;
  applying: boolean;
  onCancel: () => void;
  onApply: () => void;
  /** Optional thumbnail (data URL) of a scanned photo, shown above the list. */
  preview?: string | null;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50"
      onClick={onCancel}
    >
      <div
        className="sheet max-h-[80vh] w-full max-w-lg overflow-y-auto p-5 pb-[calc(env(safe-area-inset-bottom)+20px)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-bold tracking-tight">{title}</h3>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="Scanned photo"
            className="mt-2 max-h-40 w-full rounded-2xl object-cover"
          />
        )}
        {proposal.note && (
          <p className="mt-1.5 rounded-2xl bg-accent-soft px-3.5 py-2.5 text-xs text-accent-deep">
            {proposal.note}
          </p>
        )}
        {proposal.updates.length === 0 ? (
          <p className="mt-3 text-sm text-soft">{emptyMessage}</p>
        ) : (
          <div className="mt-3 space-y-2">
            {proposal.updates.map((u, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-line bg-surface/60 px-3.5 py-2.5"
              >
                <div className="text-sm font-medium">{u.interpreted_as}</div>
                {u.badge && (
                  <span className="chip mt-1 bg-accent-soft text-[10px] font-semibold text-accent-deep">
                    <Sparkles size={10} /> {u.badge}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 flex gap-3">
          <button onClick={onCancel} className="btn-secondary flex-1 py-3">
            Cancel
          </button>
          <button
            onClick={onApply}
            disabled={proposal.updates.length === 0 || applying}
            className="btn-primary flex-1 py-3 disabled:opacity-50"
          >
            {applying
              ? "Applying…"
              : `Apply ${proposal.updates.length} change${proposal.updates.length === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </div>
  );
}
