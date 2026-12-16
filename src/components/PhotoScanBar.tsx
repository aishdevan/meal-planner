"use client";

import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { api } from "@/lib/api";
import {
  ProposalSheet,
  ResultBanner,
  type ApplyResult,
  type Proposal,
  type VoiceUpdate,
} from "@/components/proposal";

/** Downscale a captured photo to keep the upload small and the vision call fast. */
async function toScaledJpeg(file: File, maxEdge = 1280): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't process that photo.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.72);
}

/**
 * "Scan a shelf" bar: take/choose a photo of the pantry or fridge → Claude
 * reads what's in stock → same review sheet → marks those items `have`.
 */
export function PhotoScanBar({ onApplied }: { onApplied: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const scan = useMutation({
    mutationFn: async (file: File) => {
      const image = await toScaledJpeg(file);
      setPreview(image);
      return api<{ proposal: Proposal }>("/api/pantry/photo", {
        method: "POST",
        json: { image },
      });
    },
    onSuccess: ({ proposal }) => {
      setError(null);
      setProposal(proposal);
    },
    onError: (e) => setError(e.message),
  });

  const apply = useMutation({
    mutationFn: (updates: VoiceUpdate[]) =>
      api<ApplyResult>("/api/pantry/command/apply", {
        method: "POST",
        json: { updates },
      }),
    onSuccess: (res) => {
      setProposal(null);
      setPreview(null);
      setResult(res);
      onApplied();
    },
    onError: (e) => setError(e.message),
  });

  const dismissSheet = () => {
    setProposal(null);
    setPreview(null);
  };

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // allow re-picking the same file
          if (file) {
            setResult(null);
            setError(null);
            scan.mutate(file);
          }
        }}
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={scan.isPending}
        className="btn-secondary flex w-full items-center justify-center gap-2 py-2.5 disabled:opacity-50"
      >
        <Camera size={16} className="text-accent" />
        {scan.isPending ? "Reading the photo…" : "Scan a shelf or fridge"}
      </button>
      <p className="mt-1 pl-1 text-[10px] text-faint">
        Snap your pantry, fridge, or counter — I&apos;ll mark what I can see as
        in stock. (A photo can&apos;t tell what&apos;s missing, so it never marks
        anything low or out.)
      </p>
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
          title="Here's what I spotted"
          emptyMessage="I couldn't make out any pantry items in that photo — try a clearer, well-lit shot of the shelf."
          applying={apply.isPending}
          onCancel={dismissSheet}
          onApply={() => apply.mutate(proposal.updates)}
          preview={preview}
        />
      )}
    </div>
  );
}
