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
  AlertCircle, ChevronDown, ChevronUp, Copy, Pencil, X, Save, Plus, Minus, Search,
  RefreshCw, TrendingUp
} from "lucide-react";
import { LOGO_WHITE } from "../../../shared/logos";
import PdfDocumentsSection from "@/components/PdfPreviewModal";
import SendToCustomer from "@/components/SendToCustomer";
import CustomerAcceptanceCard from "@/components/CustomerAcceptanceCard";
import SendToHCP from "@/components/SendToHCP";
import PricebookSearchModal, { type PricebookItem } from "@/components/PricebookSearchModal";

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

  const handleCreateReplacementEstimate = () => {
    if (!estimate) return;
    const p = new URLSearchParams();
    p.set("from_repair", "1");
    if (estimate.customerName) p.set("name", estimate.customerName);
    if (estimate.customerAddress) p.set("address", estimate.customerAddress);
    if (estimate.customerPhone) p.set("phone", estimate.customerPhone);
    if (estimate.customerEmail) p.set("email", estimate.customerEmail);
    // Carry over system info from diagnosis if available
    const diag = safeParseTier(estimate.goodOption)?.notes ||
      safeParseTier(estimate.betterOption)?.notes ||
      safeParseTier(estimate.bestOption)?.notes || "";
    if (diag) p.set("context", diag.slice(0, 500));
    if (estimate.systemType && estimate.systemType !== "Repair") p.set("systemType", estimate.systemType);
    if (estimate.tonnage) p.set("tonnage", String(estimate.tonnage));
    navigate(`/new?${p.toString()}`);
  };

  const [showDelete, setShowDelete] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [pricebookOpen, setPricebookOpen] = useState(false);
  const [pricebookTier, setPricebookTier] = useState<"good" | "better" | "best">("good");
  const [editCustomer, setEditCustomer] = useState({ customerName: "", customerAddress: "", customerPhone: "", customerEmail: "" });
  const [editTiers, setEditTiers] = useState<{ good: RepairTierData | null; better: RepairTierData | null; best: RepairTierData | null; diagnosis: string; selectedOption: string }>({ good: null, better: null, best: null, diagnosis: "", selectedOption: "good" });

  const updateMutation = trpc.estimates.update.useMutation({
    onSuccess: () => {
      utils.estimates.getByShareId.invalidate({ shareId: params.shareId });
      setIsEditing(false);
      toast.success("Repair estimate saved!");
    },
    onError: () => toast.error("Failed to save changes"),
  });

  const handleStartEdit = () => {
    const gTier = safeParseTier(estimate?.goodOption);
    const bTier = safeParseTier(estimate?.betterOption);
    const btTier = safeParseTier(estimate?.bestOption);
    const diag = gTier?.notes || bTier?.notes || btTier?.notes || "";
    setEditCustomer({
      customerName: estimate?.customerName || "",
      customerAddress: estimate?.customerAddress || "",
      customerPhone: estimate?.customerPhone || "",
      customerEmail: estimate?.customerEmail || "",
    });
    setEditTiers({
      good: gTier ? { ...gTier, items: [...(gTier.items || [])] } : null,
      better: bTier ? { ...bTier, items: [...(bTier.items || [])] } : null,
      best: btTier ? { ...btTier, items: [...(btTier.items || [])] } : null,
      diagnosis: diag,
      selectedOption: estimate?.selectedOption || "good",
    });
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (!estimate) return;
    const buildTier = (tier: RepairTierData | null, diag: string) => {
      if (!tier) return null;
      const items = tier.items || [];
      const total = items.reduce((s, i) => s + (i.total ?? (i.unitPrice ?? 0) * (i.qty ?? 1)), 0);
      return { items, notes: diag, total };
    };
    updateMutation.mutate({
      id: estimate.id,
      data: {
        customerName: editCustomer.customerName || null,
        customerAddress: editCustomer.customerAddress || null,
        customerPhone: editCustomer.customerPhone || null,
        customerEmail: editCustomer.customerEmail || null,
        selectedOption: editTiers.selectedOption,
        goodOption: buildTier(editTiers.good, editTiers.diagnosis),
        betterOption: buildTier(editTiers.better, editTiers.diagnosis),
        bestOption: buildTier(editTiers.best, editTiers.diagnosis),
        totalCost: (() => {
          const sel = editTiers[editTiers.selectedOption as keyof typeof editTiers] as RepairTierData | null;
          return sel?.items?.reduce((s, i) => s + (i.total ?? (i.unitPrice ?? 0) * (i.qty ?? 1)), 0) || 0;
        })(),
        customerPrice: (() => {
          const sel = editTiers[editTiers.selectedOption as keyof typeof editTiers] as RepairTierData | null;
          return sel?.items?.reduce((s, i) => s + (i.total ?? (i.unitPrice ?? 0) * (i.qty ?? 1)), 0) || 0;
        })(),
      },
    });
  };

  const updateItemField = (tier: "good" | "better" | "best", idx: number, field: keyof RepairItem, value: string | number) => {
    setEditTiers(prev => {
      const t = prev[tier];
      if (!t || !t.items) return prev;
      const items = t.items.map((item, i) => {
        if (i !== idx) return item;
        const updated = { ...item, [field]: value };
        if (field === "qty" || field === "unitPrice") {
          updated.total = (field === "qty" ? Number(value) : updated.qty) * (field === "unitPrice" ? Number(value) : updated.unitPrice);
        }
        return updated;
      });
      return { ...prev, [tier]: { ...t, items } };
    });
  };

  const removeItem = (tier: "good" | "better" | "best", idx: number) => {
    setEditTiers(prev => {
      const t = prev[tier];
      if (!t || !t.items) return prev;
      return { ...prev, [tier]: { ...t, items: t.items.filter((_, i) => i !== idx) } };
    });
  };

  const addItem = (tier: "good" | "better" | "best") => {
    setEditTiers(prev => {
      const t = prev[tier] || { items: [] };
      const newItem: RepairItem = { name: "", qty: 1, unitPrice: 0, total: 0, category: "Miscellaneous" };
      return { ...prev, [tier]: { ...t, items: [...(t.items || []), newItem] } };
    });
  };

  const addPricebookItem = (tier: "good" | "better" | "best", item: PricebookItem) => {
    setEditTiers(prev => {
      const t = prev[tier] || { items: [] };
      const newItem: RepairItem = { name: item.name, qty: 1, unitPrice: item.customer_price, total: item.customer_price, category: item.category };
      return { ...prev, [tier]: { ...t, items: [...(t.items || []), newItem] } };
    });
  };

  const openPricebookForTier = (tier: "good" | "better" | "best") => {
    setPricebookTier(tier);
    setPricebookOpen(true);
  };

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
          {!isEditing ? (
            <button onClick={handleStartEdit} className="p-1.5 hover:bg-white/20 rounded ml-1">
              <Pencil className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex gap-1 ml-1">
              <button onClick={handleSaveEdit} disabled={updateMutation.isPending} className="p-1.5 hover:bg-white/20 rounded">
                {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              </button>
              <button onClick={() => setIsEditing(false)} className="p-1.5 hover:bg-white/20 rounded">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="container py-4 flex-1 max-w-lg mx-auto space-y-4">

        {/* Customer Info */}
        <Card className={isEditing ? "border-[#2B5797] border-2" : ""}>
          <CardContent className="p-4">
            {isEditing ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#2B5797] mb-2">Edit Customer Info</p>
                <input className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Customer Name" value={editCustomer.customerName} onChange={e => setEditCustomer(p => ({...p, customerName: e.target.value}))} />
                <input className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Address" value={editCustomer.customerAddress} onChange={e => setEditCustomer(p => ({...p, customerAddress: e.target.value}))} />
                <div className="grid grid-cols-2 gap-2">
                  <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Phone" value={editCustomer.customerPhone} onChange={e => setEditCustomer(p => ({...p, customerPhone: e.target.value}))} />
                  <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Email" value={editCustomer.customerEmail} onChange={e => setEditCustomer(p => ({...p, customerEmail: e.target.value}))} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#2B5797] mb-1">Diagnosis / Notes</p>
                  <textarea className="w-full border rounded-lg px-3 py-2 text-sm" rows={3} placeholder="Diagnostic assessment..." value={editTiers.diagnosis} onChange={e => setEditTiers(p => ({...p, diagnosis: e.target.value}))} />
                </div>
              </div>
            ) : (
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
            )}
          </CardContent>
        </Card>

        {/* Diagnosis */}
        {diagnosis && (
          <Card className="border-[#2B5797]/20 bg-[#E8EFF7]/50">
            <CardContent className="p-4">
              <h3 className="font-bold text-xs text-[#2B5797] mb-2 flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" /> Diagnostic Assessment
              </h3>
              <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">{diagnosis}</p>
            </CardContent>
          </Card>
        )}

        {/* Repair Tiers */}
        <div className="space-y-3">
          <h3 className="font-bold text-sm text-[#2B5797] flex items-center gap-2">
            <Wrench className="h-4 w-4" /> Repair Options
          </h3>

          {isEditing ? (
            <div className="space-y-4">
              {(["good", "better", "best"] as const).map(tierKey => {
                const tier = editTiers[tierKey];
                if (!tier) return null;
                const tierTotal = (tier.items || []).reduce((s, i) => s + (i.total ?? (i.unitPrice ?? 0) * (i.qty ?? 1)), 0);
                return (
                  <Card key={tierKey} className={`border-2 ${editTiers.selectedOption === tierKey ? "border-[#2B5797]" : "border-gray-200"}`}>
                    <CardContent className="p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <button onClick={() => setEditTiers(p => ({...p, selectedOption: tierKey}))} className={`text-xs font-bold px-2 py-1 rounded ${editTiers.selectedOption === tierKey ? "bg-[#2B5797] text-white" : "bg-gray-100 text-gray-600"}`}>
                          {TIER_LABELS[tierKey]} {editTiers.selectedOption === tierKey ? "✓ Selected" : ""}
                        </button>
                        <span className="ml-auto text-sm font-bold text-[#2B5797]">${tierTotal.toLocaleString()}</span>
                      </div>
                      {(tier.items || []).map((item, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 bg-gray-50 rounded-lg p-2">
                          <div className="flex-1 min-w-0">
                            <input className="w-full border rounded px-2 py-1 text-xs mb-1" placeholder="Item name" value={item.name} onChange={e => updateItemField(tierKey, idx, "name", e.target.value)} />
                            <div className="flex gap-1">
                              <input className="w-14 border rounded px-2 py-1 text-xs" placeholder="Qty" type="number" min="1" value={item.qty} onChange={e => updateItemField(tierKey, idx, "qty", Number(e.target.value))} />
                              <input className="flex-1 border rounded px-2 py-1 text-xs" placeholder="Unit price" type="number" min="0" value={item.unitPrice} onChange={e => updateItemField(tierKey, idx, "unitPrice", Number(e.target.value))} />
                              <span className="text-xs font-semibold text-[#2B5797] self-center">${(item.total ?? (item.unitPrice ?? 0) * (item.qty ?? 1)).toLocaleString()}</span>
                            </div>
                          </div>
                          <button onClick={() => removeItem(tierKey, idx)} className="p-1 text-red-400 hover:text-red-600 flex-shrink-0">
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <button onClick={() => openPricebookForTier(tierKey)} className="flex-1 flex items-center justify-center gap-1 text-xs text-[#2B5797] border border-dashed border-[#2B5797] rounded-lg py-1.5 hover:bg-[#E8EFF7] font-medium">
                          <Search className="h-3 w-3" /> From Pricebook
                        </button>
                        <button onClick={() => addItem(tierKey)} className="flex items-center justify-center gap-1 text-xs text-gray-500 border border-dashed border-gray-300 rounded-lg py-1.5 px-3 hover:bg-gray-50">
                          <Plus className="h-3 w-3" /> Custom
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <>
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
          </>)}

          {!goodTier && !betterTier && !bestTier && !isEditing && (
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

        {/* Replacement Estimate Upsell CTA */}
        <Card className="bg-gradient-to-r from-[#1a3a6b] to-[#2B5797] text-white border-0 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                <TrendingUp className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-sm mb-0.5">Repair Not Worth It?</h3>
                <p className="text-xs text-white/75 mb-3 leading-relaxed">
                  Build a full replacement estimate — customer info and system context carry over automatically.
                </p>
                <Button
                  className="w-full bg-white text-[#2B5797] hover:bg-gray-100 font-semibold text-sm h-10"
                  onClick={handleCreateReplacementEstimate}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Create Replacement Estimate
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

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

      <PricebookSearchModal
        open={pricebookOpen}
        onClose={() => setPricebookOpen(false)}
        onSelect={(item) => addPricebookItem(pricebookTier, item)}
        title="Add Pricebook Item"
      />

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
