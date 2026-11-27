"use client";

import React, { useState } from "react";
import { X, Plus, ShieldCheck } from "lucide-react";
import { Agreement } from "@/types";

interface NewAgreementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (agreement: Omit<Agreement, "id" | "vaultId" | "createdAt" | "txHash" | "verificationMethod">) => void;
}

export function NewAgreementModal({
  isOpen,
  onClose,
  onCreate,
}: NewAgreementModalProps) {
  const [title, setTitle] = useState("");
  const [counterpartyName, setCounterpartyName] = useState("");
  const [counterpartyAddress, setCounterpartyAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [milestoneDescription, setMilestoneDescription] = useState("");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !amount || Number(amount) <= 0) return;

    onCreate({
      title,
      counterpartyName: counterpartyName || "Unassigned Vendor",
      counterpartyAddress:
        counterpartyAddress ||
        `C${Math.random().toString(36).substring(2, 6).toUpperCase()}...${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      amount: parseFloat(amount),
      status: "Locked",
      milestoneDescription:
        milestoneDescription || "Milestone deliverable verification criteria.",
    });

    setTitle("");
    setCounterpartyName("");
    setCounterpartyAddress("");
    setAmount("");
    setMilestoneDescription("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-xl border border-white/[0.08] bg-[#0A0A0A] p-6 shadow-2xl spotlight-card">
        <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
          <div>
            <h3 className="text-base font-medium tracking-tight text-[#EDEDED]">
              Create Settlement Agreement
            </h3>
            <p className="mt-0.5 text-xs text-[#888888]">
              Deploy an automated milestone vault with cryptographically bound payout terms.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-neutral-400 hover:bg-white/[0.05] hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1.5">
              Agreement Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Frontend Architecture Delivery"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-white/[0.08] bg-[#111111] px-3 py-2 text-sm text-[#EDEDED] placeholder:text-neutral-600 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Counterparty Name
              </label>
              <input
                type="text"
                placeholder="e.g. Apex Engineering"
                value={counterpartyName}
                onChange={(e) => setCounterpartyName(e.target.value)}
                className="w-full rounded-lg border border-white/[0.08] bg-[#111111] px-3 py-2 text-sm text-[#EDEDED] placeholder:text-neutral-600 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Counterparty Address
              </label>
              <input
                type="text"
                placeholder="e.g. CD28...884A"
                value={counterpartyAddress}
                onChange={(e) => setCounterpartyAddress(e.target.value)}
                className="w-full rounded-lg border border-white/[0.08] bg-[#111111] px-3 py-2 text-sm font-mono text-[#EDEDED] placeholder:text-neutral-600 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1.5">
              Amount (USD)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2 text-sm font-mono text-neutral-500">
                $
              </span>
              <input
                type="number"
                step="any"
                min="1"
                required
                placeholder="5000.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-white/[0.08] bg-[#111111] pl-7 pr-3 py-2 text-sm font-mono text-[#EDEDED] tabular-nums placeholder:text-neutral-600 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1.5">
              Milestone Deliverable Description
            </label>
            <textarea
              rows={3}
              placeholder="Specify requirements, proof criteria, or acceptance benchmarks necessary to trigger fund release."
              value={milestoneDescription}
              onChange={(e) => setMilestoneDescription(e.target.value)}
              className="w-full rounded-lg border border-white/[0.08] bg-[#111111] px-3 py-2 text-sm text-[#EDEDED] placeholder:text-neutral-600 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20 resize-none"
            />
          </div>

          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-[#888888] flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-neutral-400 shrink-0 mt-0.5" />
            <span>
              Funds are reserved immediately from your available balance into an isolated vault until milestone approval.
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-neutral-300 hover:bg-white/[0.08] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-medium text-black hover:bg-neutral-200 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Agreement Vault</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
