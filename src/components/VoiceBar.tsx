"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Mic, Send } from "lucide-react";
import { api } from "@/lib/api";
import {
  ProposalSheet,
  ResultBanner,
  type ApplyResult,
  type Proposal,
  type VoiceUpdate,
} from "@/components/proposal";

/**
 * Dictation command bar (same pattern as the Week tab's): type or use the
 * keyboard mic → server parses into concrete changes → review sheet → apply.
 */
export function VoiceBar({
  placeholder,
  hint,
  parsePath,
  applyPath,
  extra,
  emptyMessage,
  onApplied,
}: {
  placeholder: string;
  hint: string;
  parsePath: string;
  applyPath: string;
  /** Extra JSON merged into both the parse and apply request bodies (e.g. weekStart). */
  extra?: Record<string, unknown>;
  emptyMessage: string;
  onApplied: () => void;
}) {
  const [text, setText] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const parse = useMutation({
    mutationFn: () =>
      api<{ proposal: Proposal }>(parsePath, {
        method: "POST",
        json: { text, ...extra },
      }),
    onSuccess: ({ proposal }) => {
      setError(null);
      setProposal(proposal);
    },
    onError: (e) => setError(e.message),
  });

  const apply = useMutation({
    mutationFn: (updates: VoiceUpdate[]) =>
      api<ApplyResult>(applyPath, {
        method: "POST",
        json: { updates, ...extra },
      }),
    onSuccess: (res) => {
      setProposal(null);
      setText("");
      setResult(res);
      onApplied();
    },
    onError: (e) => setError(e.message),
  });

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) parse.mutate();
        }}
        className="relative"
      >
        <Mic
          size={15}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-accent"
        />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          className="input w-full pl-9 pr-11"
        />
        <button
          type="submit"
          disabled={!text.trim() || parse.isPending}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-accent p-1.5 text-on-accent disabled:opacity-40"
        >
          <Send size={14} />
        </button>
      </form>
      <p className="mt-1 pl-1 text-[10px] text-faint">{hint}</p>
      {parse.isPending && (
        <p className="mt-1 pl-1 text-xs text-soft">Working out what you meant…</p>
      )}
      {error && (
        <p className="mt-1 rounded-2xl bg-bad-soft px-3.5 py-2 text-xs text-bad">
          {error}
        </p>
      )}
      {result && (
        <ResultBanner result={result} onDismiss={() => setResult(null)} />
      )}

      {proposal && (
        <ProposalSheet
          proposal={proposal}
          title="Here's what I heard"
          emptyMessage={emptyMessage}
          applying={apply.isPending}
          onCancel={() => setProposal(null)}
          onApply={() => apply.mutate(proposal.updates)}
        />
      )}
    </div>
  );
}
