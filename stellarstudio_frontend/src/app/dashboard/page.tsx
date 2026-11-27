"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Copy,
  Check,
  LogOut,
  ExternalLink,
  Lock,
  Wallet,
  CheckCircle2,
  ChevronRight,
  Search,
} from "lucide-react";
import { Agreement, AgreementStatus } from "@/types";
import { initialAgreements } from "@/data/mock-agreements";
import { BrandLogo } from "@/components/brand-logo";
import { StatusBadge } from "@/components/status-badge";
import { NewAgreementModal } from "@/components/new-agreement-modal";
import { AgreementDrawer } from "@/components/agreement-drawer";

export default function DashboardPage() {
  const router = useRouter();
  const [agreements, setAgreements] = useState<Agreement[]>(initialAgreements);
  const [availableBalance, setAvailableBalance] = useState<number>(24500);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [testFundsAdded, setTestFundsAdded] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAgreement, setSelectedAgreement] = useState<Agreement | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const walletAddress = "CB82F9A32104E4A2";
  const truncatedWallet = `${walletAddress.substring(0, 4)}...${walletAddress.substring(walletAddress.length - 4)}`;

  const metrics = useMemo(() => {
    let totalLocked = 0;
    let completedSettlements = 0;

    agreements.forEach((agr) => {
      if (agr.status === "Locked" || agr.status === "Pending") {
        totalLocked += agr.amount;
      } else if (agr.status === "Settled") {
        completedSettlements += agr.amount;
      }
    });

    return {
      totalLocked,
      availableBalance,
      completedSettlements,
    };
  }, [agreements, availableBalance]);

  const handleCopyAddress = () => {
    navigator.clipboard.writeText(walletAddress);
    setCopiedAddress(true);
    setTimeout(() => setCopiedAddress(false), 1500);
  };

  const handleAddTestFunds = () => {
    setAvailableBalance((prev) => prev + 2500);
    setTestFundsAdded(true);
    setTimeout(() => setTestFundsAdded(false), 1500);
  };

  const handleCreateAgreement = (
    newAgr: Omit<Agreement, "id" | "vaultId" | "createdAt" | "txHash" | "verificationMethod">
  ) => {
    const randomHex = Array.from({ length: 64 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join("");
    const idNum = Math.floor(1000 + Math.random() * 9000);

    const now = new Date();
    const formattedDate = now.toISOString().replace("T", " ").substring(0, 19);

    const created: Agreement = {
      ...newAgr,
      id: `agr-${idNum}`,
      vaultId: `vlt_${idNum}e7`,
      createdAt: formattedDate,
      txHash: randomHex,
      verificationMethod: "Dual Signature Passkey Verification",
    };

    setAgreements((prev) => [created, ...prev]);
    setAvailableBalance((prev) => Math.max(0, prev - newAgr.amount));
  };

  const handleApprove = (id: string) => {
    setAgreements((prev) =>
      prev.map((agr) =>
        agr.id === id ? { ...agr, status: "Pending" as AgreementStatus } : agr
      )
    );
    if (selectedAgreement && selectedAgreement.id === id) {
      setSelectedAgreement((prev) =>
        prev ? { ...prev, status: "Pending" } : null
      );
    }
  };

  const handleRelease = (id: string) => {
    const now = new Date();
    const settledTime = now.toISOString().replace("T", " ").substring(0, 19);

    setAgreements((prev) =>
      prev.map((agr) =>
        agr.id === id
          ? {
              ...agr,
              status: "Settled" as AgreementStatus,
              settledAt: settledTime,
            }
          : agr
      )
    );

    if (selectedAgreement && selectedAgreement.id === id) {
      setSelectedAgreement((prev) =>
        prev
          ? {
              ...prev,
              status: "Settled",
              settledAt: settledTime,
            }
          : null
      );
    }
  };

  const filteredAgreements = useMemo(() => {
    return agreements.filter((agr) => {
      const matchesSearch =
        agr.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        agr.counterpartyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        agr.vaultId.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        filterStatus === "all" || agr.status.toLowerCase() === filterStatus.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [agreements, searchQuery, filterStatus]);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(val);

  return (
    <div className="min-h-screen bg-[#000000] text-[#EDEDED] flex flex-col selection:bg-white/20 selection:text-white">
      <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-white/[0.08] bg-black/80 px-6 backdrop-blur-md">
        <div className="flex items-center gap-6">
          <Link href="/">
            <BrandLogo size={18} />
          </Link>
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-xs text-neutral-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="font-mono text-[11px] text-neutral-300">Testnet Settlement Node</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0A0A0A] px-3 py-1.5">
            <span className="text-[11px] text-[#888888]">Balance</span>
            <span className="font-mono text-xs font-medium text-[#EDEDED] tabular-nums">
              {formatCurrency(availableBalance)} USDC
            </span>
          </div>

          <button
            onClick={handleAddTestFunds}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/[0.08]"
          >
            <Plus className="h-3 w-3 text-neutral-400" />
            <span>{testFundsAdded ? "Added +$2,500" : "+ Test Funds"}</span>
          </button>

          <button
            onClick={handleCopyAddress}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-mono text-neutral-300 transition-colors hover:bg-white/[0.06]"
            title="Click to copy smart account address"
          >
            <span>{truncatedWallet}</span>
            {copiedAddress ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3 text-neutral-500" />
            )}
          </button>

          <button
            onClick={() => router.push("/")}
            className="rounded-lg p-2 text-neutral-400 hover:bg-white/[0.05] hover:text-white transition-colors"
            title="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="spotlight-card rounded-xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#888888]">Total Locked</span>
              <Lock className="h-4 w-4 text-neutral-500" />
            </div>
            <div className="mt-2 text-2xl font-medium tracking-tight font-mono text-[#EDEDED] tabular-nums">
              {formatCurrency(metrics.totalLocked)}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#888888]">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              <span>Active in verified escrow vaults</span>
            </div>
          </div>

          <div className="spotlight-card rounded-xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#888888]">Available Balance</span>
              <Wallet className="h-4 w-4 text-neutral-500" />
            </div>
            <div className="mt-2 text-2xl font-medium tracking-tight font-mono text-[#EDEDED] tabular-nums">
              {formatCurrency(metrics.availableBalance)}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#888888]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>Instant vault funding capacity</span>
            </div>
          </div>

          <div className="spotlight-card rounded-xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#888888]">Completed Settlements</span>
              <CheckCircle2 className="h-4 w-4 text-neutral-500" />
            </div>
            <div className="mt-2 text-2xl font-medium tracking-tight font-mono text-[#EDEDED] tabular-nums">
              {formatCurrency(metrics.completedSettlements)}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#888888]">
              <span className="h-1.5 w-1.5 rounded-full bg-neutral-400" />
              <span>Sub-second cryptographic finality</span>
            </div>
          </div>
        </div>

        <div className="mt-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4">
            <div>
              <h2 className="text-lg font-medium tracking-tight text-[#EDEDED]">
                Settlement Agreements
              </h2>
              <p className="text-xs text-[#888888]">
                Real-time overview of active, verified, and settled milestone vaults.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-neutral-500" />
                <input
                  type="text"
                  placeholder="Search agreements..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="rounded-lg border border-white/[0.08] bg-[#0A0A0A] pl-8 pr-3 py-1.5 text-xs text-[#EDEDED] placeholder:text-neutral-600 focus:border-white/20 focus:outline-none focus:ring-1 focus:ring-white/20"
                />
              </div>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="rounded-lg border border-white/[0.08] bg-[#0A0A0A] px-3 py-1.5 text-xs text-neutral-300 focus:border-white/20 focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="locked">Locked</option>
                <option value="pending">Pending</option>
                <option value="settled">Settled</option>
                <option value="draft">Draft</option>
              </select>

              <button
                onClick={() => setIsModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-medium text-black hover:bg-neutral-200 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Agreement</span>
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0A0A0A]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#111111]/50 text-neutral-400">
                    <th className="py-3 px-4 font-medium">Agreement & Vault</th>
                    <th className="py-3 px-4 font-medium">Counterparty</th>
                    <th className="py-3 px-4 font-medium">Amount</th>
                    <th className="py-3 px-4 font-medium">Created Date</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {filteredAgreements.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-[#888888]">
                        No settlement agreements found matching your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredAgreements.map((agr) => (
                      <tr
                        key={agr.id}
                        onClick={() => setSelectedAgreement(agr)}
                        className="group cursor-pointer transition-colors hover:bg-[#111111]"
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-[#EDEDED] group-hover:text-white">
                            {agr.title}
                          </div>
                          <div className="font-mono text-[11px] text-[#888888] tabular-nums mt-0.5">
                            {agr.vaultId}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="text-neutral-300">{agr.counterpartyName}</div>
                          <div className="font-mono text-[11px] text-[#888888] tabular-nums mt-0.5">
                            {agr.counterpartyAddress}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-mono font-medium text-[#EDEDED] tabular-nums">
                          {formatCurrency(agr.amount)}
                        </td>

                        <td className="py-3.5 px-4 font-mono text-neutral-400 tabular-nums">
                          {agr.createdAt.substring(0, 10)}
                        </td>

                        <td className="py-3.5 px-4">
                          <StatusBadge status={agr.status} />
                        </td>

                        <td
                          className="py-3.5 px-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-2">
                            {agr.status !== "Settled" ? (
                              <>
                                <button
                                  onClick={() => handleApprove(agr.id)}
                                  disabled={agr.status === "Pending"}
                                  className="rounded border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-neutral-300 hover:bg-white/[0.08] transition-colors disabled:opacity-40"
                                >
                                  {agr.status === "Pending" ? "Approved" : "Approve"}
                                </button>
                                <button
                                  onClick={() => handleRelease(agr.id)}
                                  className="rounded bg-white px-2.5 py-1 text-[11px] font-medium text-black hover:bg-neutral-200 transition-colors"
                                >
                                  Release
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={() => setSelectedAgreement(agr)}
                                className="inline-flex items-center gap-1 rounded border border-white/[0.06] bg-transparent px-2.5 py-1 text-[11px] text-neutral-400 hover:text-white transition-colors"
                              >
                                <span>Receipt</span>
                                <ChevronRight className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      <NewAgreementModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreate={handleCreateAgreement}
      />

      <AgreementDrawer
        agreement={selectedAgreement}
        isOpen={Boolean(selectedAgreement)}
        onClose={() => setSelectedAgreement(null)}
        onApprove={handleApprove}
        onRelease={handleRelease}
      />
    </div>
  );
}
