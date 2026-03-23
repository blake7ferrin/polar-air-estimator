import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { toast } from "sonner";
import {
  ArrowLeft, Loader2, Check, Star, Shield, Send,
  ThumbsUp, ThumbsDown, FileText, Wrench, Trash2,
  AlertCircle, ChevronDown, ChevronUp, Copy
} from "lucide-react";
import { LOGO_WHITE } from "../../../shared/logos";
import PdfDocumentsSection from "@/components/PdfPreviewModal";
import SendToCustomer from "@/components/SendToCustomer";
import CustomerAcceptanceCard from "@/components/CustomerAcceptanceCard";
import SendToHCP from "@/components/SendToHCP";

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  draft: { label: "Draft", color: "text-gray-600", bg: "bg-gray-100", icon: <FileText className="h-3 w-3" /> },
  sent: { label: "Sent", color: "text-blue-700", bg: "bg-blue-100", icon: <Send className="h-3 w-3" /> },
  accepted: { label: "Accepted", color: "text-green-700", bg: "bg-green-100", icon: <ThumbsUp className="h-3 w-3" /> },
  declined: { label: "Declined", color: "text-red-700", bg: "bg-red-100", icon: <ThumbsDown className="h-3 w-3" /> },
};

const TIER_COLORS = {
  good: { bg: "bg-slate-50", border: "border-slate-200", accent: "text-slate-700", badge: "bg-slate-100 text-slate-800", icon: <Check className="h-4 w-4" /> },
  better: { bg: "bg-blue-50", border: "border-blue-200", accent: "text-blue-700", badge: "bg-blue-100 text-blue-800", icon: <Star className="h-4 w-4" /> },
  best: { bg: "bg-amber-50", border: "border-amber-200", accent: "text-amber-700", badge: "bg-amber-100 text-amber-800", icon: <Shield className="h-4 w-4" /> },
};

interface RepairItem {
  name: string;
  qty: number;
  unitPrice: number;
  total: number;
  category: string;
}

interface RepairTierData {
  items?: RepairItem[];
  notes?: string;
  total?: number;
}

function safeParseTier(raw: unknown): RepairTierData | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    try { return JSON.parse(raw) as RepairTierData; } catch { return null; }
  }
  if (typeof raw === "object") return raw as RepairTierData;
  return null;
}

function TierSection({
  tierKey,
  tierData,
  isSelected,
  label,
}: {
  tierKey: "good" | "better" | "best";
  tierData: RepairTierData | null;
  isSelected: boolean;
  label: string;
}) {
  const [expanded, setExpanded] = useState(isSelected);
  if (!tierData) return null;

  const items: RepairItem[] = Array.isArray(tierData.items) ? tierData.items : [];
  const total = items.reduce((s, i) => s + (i.total ?? (i.unitPrice ?? 0) * (i.qty ?? 1)), 0);
  const colors = TIER_COLORS[tierKey];

  return (
    <Card className={`border-2 ${isSelected ? "border-[#2B5797]" : colors.border} ${colors.bg} overflow-hidden`}>
      <CardContent className="p-0">
        <button
          className="w-full flex items-center gap-3 p-4 text-left"
          onClick={() => setExpanded(e => !e)}
        >
          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${colors.badge} flex-shrink-0`}>
            {colors.icon}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`font-bold text-sm ${colors.accent}`}>{label}</span>
              {isSelected && (
                <span className="text-[10px] font-semibold bg-[#2B5797] text-white px-2 py-0.5 rounded-full">SELECTED</span>
              )}
              {tierKey === "better" && (
                <span className="text-[10px] font-semibold bg-blue-600 text-white px-2 py-0.5 rounded-full">RECOMMENDED</span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{items.length} item{items.length !== 1 ? "s" : ""}</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className={`font-extrabold text-lg ${colors.accent}`}>${total.toLocaleString()}</span>
            {expanded ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
          </div>
        </button>

        {expanded && (
          <div className="px-4 pb-4 space-y-2">
            {tierData.notes && (
              <p className="text-xs text-muted-foreground italic border-l-2 border-gray-300 pl-3 py-1">
                {tierData.notes}
              </p>
            )}
            {items.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-2">No items in this tier</p>
            ) : (
              <div className="space-y-1">
                {items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 bg-white rounded-lg border border-gray-100 p-2.5">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-800 truncate">{item.name || "Unnamed item"}</p>
                      <p className="text-[10px] text-gray-400">{item.category || "Miscellaneous"}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 text-xs text-gray-500">
                      <span>×{item.qty ?? 1}</span>
                      <span className="font-semibold text-[#2B5797]">
                        ${((item.total ?? (item.unitPrice ?? 0) * (item.qty ?? 1))).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
                <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                  <span className="text-xs text-muted-foreground">{items.length} item{items.length !== 1 ? "s" : ""}</span>
                  <span className={`font-bold text-sm ${colors.accent}`}>Total: ${total.toLocaleString()}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function RepairEstimateView() {
  const [, navigate] = useLocation();
  const params = useParams<{ shareId: string }>();
  const utils = trpc.useUtils();

  const { data: estimate, isLoading, error } = trpc.estimates.getByShareId.useQuery(
    { shareId: params.shareId || "" },
    { enabled: !!params.shareId }
  );

  const updateStatus = trpc.estimates.updateStatus.useMutation({
    onSuccess: () => {
      utils.estimates.getByShareId.invalidate({ shareId: params.shareId });
      toast.success("Status updated");
    },
    onError: () => toast.error("Failed to update status"),
  });

  const deleteEstimate = trpc.estimates.delete.useMutation({
    onSuccess: () => {
      toast.success("Repair estimate deleted");
      navigate("/");
    },
    onError: () => toast.error("Failed to delete estimate"),
  });

  const generatePdf = trpc.repair.generatePdf.useMutation();
  const cloneMutation = trpc.estimates.clone.useMutation({
    onSuccess: (cloned: any) => {
      toast.success("Repair estimate duplicated as a new draft!");
      navigate(`/repair/${cloned.shareId}`);
    },
    onError: () => toast.error("Failed to duplicate estimate"),
  });

  const [showDelete, setShowDelete] = useState(false);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#E8EFF7] to-white">
        <Loader2 className="h-8 w-8 animate-spin text-[#2B5797]" />
      </div>
    );
  }

  if (error || !estimate) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#E8EFF7] to-white p-6">
        <AlertCircle className="h-12 w-12 text-red-400" />
        <p className="text-sm text-muted-foreground text-center">Repair estimate not found or could not be loaded.</p>
        <Button variant="outline" onClick={() => navigate("/")}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Dashboard
        </Button>
      </div>
    );
  }

  // Validate this is actually a repair estimate
  if (estimate.installType !== "repair" && estimate.systemType !== "Repair") {
    navigate(`/estimate/${params.shareId}`);
    return null;
  }

  const statusKey = estimate.status || "draft";
  const statusInfo = STATUS_CONFIG[statusKey] || STATUS_CONFIG.draft;

  const goodTier = safeParseTier(estimate.goodOption);
  const betterTier = safeParseTier(estimate.betterOption);
  const bestTier = safeParseTier(estimate.bestOption);
  const selectedOption = estimate.selectedOption || "good";
  const diagnosis = goodTier?.notes || betterTier?.notes || bestTier?.notes || "";

  const TIER_LABELS: Record<string, string> = {
    good: "Good — Quick Fix",
    better: "Better — Proper Repair",
    best: "Best — Full Service",
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#E8EFF7] to-white">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50 shadow-md">
        <div className="container flex items-center gap-3 py-3">
          <button onClick={() => navigate("/")} className="p-1.5 rounded-full hover:bg-white/20 transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <img src={LOGO_WHITE} alt="Polar Air" className="h-7 w-auto" />
          <div className="flex-1 min-w-0">
            <span className="font-bold text-sm block leading-tight truncate">
              {estimate.customerName || "Repair Estimate"}
            </span>
            <span className="text-[10px] opacity-70">Repair Estimate</span>
          </div>
          <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full ${statusInfo.bg} ${statusInfo.color} flex-shrink-0`}>
            {statusInfo.icon}
            {statusInfo.label}
          </span>
        </div>
      </header>

      <main className="container py-4 flex-1 max-w-lg mx-auto space-y-4">

        {/* Customer Info */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                <Wrench className="h-4 w-4 text-amber-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-bold text-sm text-[#2B5797]">{estimate.customerName || "Unnamed Customer"}</h2>
                {estimate.customerAddress && (
                  <p className="text-xs text-muted-foreground mt-0.5">{estimate.customerAddress}</p>
                )}
                <div className="flex flex-wrap gap-3 mt-1">
                  {estimate.customerPhone && (
                    <a href={`tel:${estimate.customerPhone}`} className="text-xs text-[#4472C4] hover:underline">
                      {estimate.customerPhone}
                    </a>
                  )}
                  {estimate.customerEmail && (
                    <a href={`mailto:${estimate.customerEmail}`} className="text-xs text-[#4472C4] hover:underline truncate">
                      {estimate.customerEmail}
                    </a>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">
                  Created {new Date(estimate.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Diagnosis */}
        {diagnosis && (
          <Card className="border-[#2B5797]/20 bg-[#E8EFF7]/50">
            <CardContent className="p-4">
              <h3 className="font-bold text-xs text-[#2B5797] mb-2 flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" /> Diagnostic Assessment
              </h3>
              <p className="text-xs text-gray-700 leading-relaxed">{diagnosis}</p>
            </CardContent>
          </Card>
        )}

        {/* Repair Tiers */}
        <div className="space-y-3">
          <h3 className="font-bold text-sm text-[#2B5797] flex items-center gap-2">
            <Wrench className="h-4 w-4" /> Repair Options
          </h3>

          {goodTier && (
            <TierSection
              tierKey="good"
              tierData={goodTier}
              isSelected={selectedOption === "good"}
              label={TIER_LABELS.good}
            />
          )}
          {betterTier && (
            <TierSection
              tierKey="better"
              tierData={betterTier}
              isSelected={selectedOption === "better"}
              label={TIER_LABELS.better}
            />
          )}
          {bestTier && (
            <TierSection
              tierKey="best"
              tierData={bestTier}
              isSelected={selectedOption === "best"}
              label={TIER_LABELS.best}
            />
          )}

          {!goodTier && !betterTier && !bestTier && (
            <Card className="border-dashed border-2">
              <CardContent className="flex flex-col items-center py-8 text-center">
                <Wrench className="h-8 w-8 text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">No repair items found</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Status Actions */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <h3 className="font-bold text-xs text-[#2B5797]">Update Status</h3>
            <div className="grid grid-cols-2 gap-2">
              {(["sent", "accepted", "declined", "draft"] as const).map(s => {
                const cfg = STATUS_CONFIG[s];
                return (
                  <Button
                    key={s}
                    variant="outline"
                    size="sm"
                    className={`text-xs ${statusKey === s ? "ring-2 ring-[#2B5797]" : ""}`}
                    onClick={() => updateStatus.mutate({ id: estimate.id, status: s })}
                    disabled={updateStatus.isPending}
                  >
                    {cfg.icon}
                    <span className="ml-1">{cfg.label}</span>
                  </Button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Customer Acceptance */}
        <CustomerAcceptanceCard
          currentStatus={statusKey}
          onAccept={() => updateStatus.mutate({ id: estimate.id, status: "accepted" })}
          onDecline={(reason) => {
            updateStatus.mutate({ id: estimate.id, status: "declined" });
          }}
          isPending={updateStatus.isPending}
        />

        {/* Send to Customer */}
        <SendToCustomer
          customerName={estimate.customerName || "Customer"}
          customerEmail={estimate.customerEmail}
          customerPhone={estimate.customerPhone}
          shareLink={`${window.location.origin}/repair/${estimate.shareId}`}
          estimateType="repair"
          onSent={() => {
            if (statusKey === "draft") {
              updateStatus.mutate({ id: estimate.id, status: "sent" });
            }
          }}
        />

        {/* PDF Documents */}
        <PdfDocumentsSection
          estimateId={estimate.shareId}
          generateLabel="Generate Repair PDF"
          isGenerating={generatePdf.isPending}
          onGenerate={async () => {
            const result = await generatePdf.mutateAsync({ shareId: estimate.shareId });
            return result;
          }}
        />

        {/* Send to HCP */}
        {estimate && (
          <SendToHCP
            customerName={estimate.customerName || "Customer"}
            estimateDescription={`Repair Estimate - ${estimate.customerName || "Customer"}`}
            estimateUrl={params.shareId ? `${window.location.origin}/repair/${params.shareId}` : undefined}
            options={(() => {
              const tierDefs = [
                { key: "Good", data: safeParseTier(estimate.goodOption) },
                { key: "Better", data: safeParseTier(estimate.betterOption) },
                { key: "Best", data: safeParseTier(estimate.bestOption) },
              ].filter(t => t.data && (t.data.items?.length || 0) > 0);
              return tierDefs.map(t => ({
                name: `${t.key} — Repair Option`,
                lineItems: (t.data!.items || []).map((i: any) => ({
                  name: i.name,
                  description: i.description || "",
                  unitPrice: i.total || (i.unitPrice * (i.qty || 1)),
                  quantity: 1,
                })),
              }));
            })()}
          />
        )}

        {/* Clone / Duplicate */}
        <Button
          variant="outline"
          className="w-full gap-2 h-11 text-sm"
          onClick={() => params.shareId && cloneMutation.mutate({ shareId: params.shareId })}
          disabled={cloneMutation.isPending}
        >
          {cloneMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
          {cloneMutation.isPending ? "Duplicating..." : "Copy as New Estimate"}
        </Button>

        {/* Delete */}
        <Card className="border-red-100">
          <CardContent className="p-4">
            <Button
              variant="outline"
              size="sm"
              className="w-full text-red-600 border-red-200 hover:bg-red-50 hover:border-red-400 text-xs"
              onClick={() => setShowDelete(true)}
            >
              <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete This Estimate
            </Button>
          </CardContent>
        </Card>
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>

      <AlertDialog open={showDelete} onOpenChange={setShowDelete}>
        <AlertDialogContent className="max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Repair Estimate?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the repair estimate for <strong>{estimate.customerName || "this customer"}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteEstimate.mutate({ id: estimate.id })}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              <Trash2 className="h-4 w-4 mr-1" /> Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
