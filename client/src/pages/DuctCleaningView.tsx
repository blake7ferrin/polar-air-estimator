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
  ArrowLeft, Loader2, Check, Star, Shield, Download,
  Send, ThumbsUp, ThumbsDown, FileText, AlertTriangle,
  Wind, Trash2, Copy, Pencil, X, Save
} from "lucide-react";
import { LARRY_AVATAR } from "../../../shared/larry";
import { LOGO_WHITE } from "../../../shared/logos";
import type { DuctCleaningTier } from "../../../shared/pricing";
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
  good: { bg: "bg-emerald-50", border: "border-emerald-200", accent: "text-emerald-700", badge: "bg-emerald-100 text-emerald-800", icon: <Check className="h-4 w-4" /> },
  better: { bg: "bg-blue-50", border: "border-blue-200", accent: "text-blue-700", badge: "bg-blue-100 text-blue-800", icon: <Star className="h-4 w-4" /> },
  best: { bg: "bg-amber-50", border: "border-amber-200", accent: "text-amber-700", badge: "bg-amber-100 text-amber-800", icon: <Shield className="h-4 w-4" /> },
};

export default function DuctCleaningView() {
  const [, navigate] = useLocation();
  const params = useParams<{ shareId: string }>();
  const utils = trpc.useUtils();

  const { data: estimate, isLoading } = trpc.ductCleaning.get.useQuery(
    { shareId: params.shareId || "" },
    { enabled: !!params.shareId }
  );

  const updateStatus = trpc.ductCleaning.updateStatus.useMutation({
    onSuccess: () => {
      utils.ductCleaning.get.invalidate({ shareId: params.shareId });
      toast.success("Status updated");
    },
  });

  const generatePdf = trpc.ductCleaning.generatePdf.useMutation({
    onSuccess: () => {
      utils.ductCleaning.get.invalidate({ shareId: params.shareId });
    },
    onError: () => toast.error("Failed to generate PDF"),
  });

  const deleteMutation = trpc.ductCleaning.delete.useMutation({
    onSuccess: () => {
      toast.success("Estimate deleted");
      navigate("/");
    },
  });

  const cloneMutation = trpc.ductCleaning.clone.useMutation({
    onSuccess: (cloned: any) => {
      toast.success("Duct cleaning estimate duplicated as a new draft!");
      navigate(`/duct-cleaning/${cloned.shareId}`);
    },
    onError: () => toast.error("Failed to duplicate estimate"),
  });

  const [showDelete, setShowDelete] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editFields, setEditFields] = useState({
    customerName: "", customerAddress: "", customerPhone: "", customerEmail: "",
    squareFootage: 0, numSystems: 1, numStories: 1, numBedrooms: 3,
    postMoldRemediation: false, pets: false, recentRenovation: false,
    smokerHousehold: false, neverBeenCleaned: false,
  });

  const updateMutation = trpc.ductCleaning.update.useMutation({
    onSuccess: () => {
      utils.ductCleaning.get.invalidate({ shareId: params.shareId });
      setIsEditing(false);
      toast.success("Duct cleaning estimate saved!");
    },
    onError: () => toast.error("Failed to save changes"),
  });

  const handleStartEdit = () => {
    if (!estimate) return;
    setEditFields({
      customerName: estimate.customerName || "",
      customerAddress: estimate.customerAddress || "",
      customerPhone: estimate.customerPhone || "",
      customerEmail: estimate.customerEmail || "",
      squareFootage: estimate.squareFootage || 0,
      numSystems: estimate.numSystems || 1,
      numStories: estimate.numStories || 1,
      numBedrooms: estimate.numBedrooms || 3,
      postMoldRemediation: estimate.postMoldRemediation || false,
      pets: estimate.pets || false,
      recentRenovation: estimate.recentRenovation || false,
      smokerHousehold: estimate.smokerHousehold || false,
      neverBeenCleaned: estimate.neverBeenCleaned || false,
    });
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (!estimate) return;
    updateMutation.mutate({ shareId: estimate.shareId, data: editFields });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-[#E8EFF7] to-white">
        <Loader2 className="h-8 w-8 animate-spin text-[#2B5797]" />
      </div>
    );
  }

  if (!estimate) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-[#E8EFF7] to-white">
        <p className="text-muted-foreground mb-4">Estimate not found</p>
        <Button onClick={() => navigate("/")}>Go Home</Button>
      </div>
    );
  }

  const statusKey = estimate.status || "draft";
  const statusInfo = STATUS_CONFIG[statusKey] || STATUS_CONFIG.draft;

  const goodTier = estimate.goodTier as DuctCleaningTier | null;
  const betterTier = estimate.betterTier as DuctCleaningTier | null;
  const bestTier = estimate.bestTier as DuctCleaningTier | null;
  const tiers = [goodTier, betterTier, bestTier].filter(Boolean) as DuctCleaningTier[];

  const showDisclaimer = !estimate.onsiteInspection && !estimate.hasPhotos;

  const conditions: string[] = [];
  if (estimate.postMoldRemediation) conditions.push("Post-mold remediation");
  if (estimate.pets) conditions.push("Pets");
  if (estimate.recentRenovation) conditions.push("Recent renovation");
  if (estimate.smokerHousehold) conditions.push("Smoker household");
  if (estimate.neverBeenCleaned) conditions.push("Never cleaned");

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#E8EFF7] to-white">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50 shadow-md">
        <div className="container flex items-center gap-3 py-3">
          <button onClick={() => navigate("/")} className="flex items-center gap-1 text-sm opacity-80 hover:opacity-100">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <img src={LOGO_WHITE} alt="Polar Air" className="h-6 w-auto" />
          <span className="font-bold text-sm flex-1">Duct Cleaning</span>
          {!isEditing ? (
            <button onClick={handleStartEdit} className="p-1.5 hover:bg-white/20 rounded">
              <Pencil className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex gap-1">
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
        {/* Customer Info + Status */}
        <Card className={isEditing ? "border-[#2B5797] border-2" : ""}>
          <CardContent className="p-4">
            {isEditing ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#2B5797] mb-2">Edit Customer & Property</p>
                <input className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Customer Name" value={editFields.customerName} onChange={e => setEditFields(p => ({...p, customerName: e.target.value}))} />
                <input className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Address" value={editFields.customerAddress} onChange={e => setEditFields(p => ({...p, customerAddress: e.target.value}))} />
                <div className="grid grid-cols-2 gap-2">
                  <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Phone" value={editFields.customerPhone} onChange={e => setEditFields(p => ({...p, customerPhone: e.target.value}))} />
                  <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Email" value={editFields.customerEmail} onChange={e => setEditFields(p => ({...p, customerEmail: e.target.value}))} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="text-xs text-muted-foreground">Sq Ft</label><input type="number" className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.squareFootage} onChange={e => setEditFields(p => ({...p, squareFootage: Number(e.target.value)}))} /></div>
                  <div><label className="text-xs text-muted-foreground">Systems</label><input type="number" className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.numSystems} onChange={e => setEditFields(p => ({...p, numSystems: Number(e.target.value)}))} /></div>
                  <div><label className="text-xs text-muted-foreground">Stories</label><input type="number" className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.numStories} onChange={e => setEditFields(p => ({...p, numStories: Number(e.target.value)}))} /></div>
                  <div><label className="text-xs text-muted-foreground">Bedrooms</label><input type="number" className="w-full border rounded-lg px-3 py-2 text-sm" value={editFields.numBedrooms} onChange={e => setEditFields(p => ({...p, numBedrooms: Number(e.target.value)}))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(["postMoldRemediation","pets","recentRenovation","smokerHousehold","neverBeenCleaned"] as const).map(key => (
                    <label key={key} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input type="checkbox" checked={editFields[key]} onChange={e => setEditFields(p => ({...p, [key]: e.target.checked}))} />
                      {key === "postMoldRemediation" ? "Post-mold" : key === "neverBeenCleaned" ? "Never cleaned" : key.replace(/([A-Z])/g, ' $1').trim()}
                    </label>
                  ))}
                </div>
              </div>
            ) : (
            <>
            <div className="flex items-start justify-between mb-3">
              <div>
                <h2 className="text-lg font-bold">{estimate.customerName || "Unnamed"}</h2>
                <p className="text-xs text-muted-foreground">{estimate.customerAddress || "No address"}</p>
                {estimate.customerPhone && <p className="text-xs text-muted-foreground">{estimate.customerPhone}</p>}
              </div>
              <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${statusInfo.bg} ${statusInfo.color}`}>
                {statusInfo.icon} {statusInfo.label}
              </span>
            </div>

            {/* Property Details */}
            <div className="bg-gray-50 rounded-lg p-3 mb-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div><span className="text-muted-foreground">Sq Ft:</span> <strong>{(estimate.squareFootage || 0).toLocaleString()}</strong></div>
                <div><span className="text-muted-foreground">Systems:</span> <strong>{estimate.numSystems}</strong></div>
                <div><span className="text-muted-foreground">Stories:</span> <strong>{estimate.numStories}</strong></div>
                <div><span className="text-muted-foreground">Bedrooms:</span> <strong>{estimate.numBedrooms}</strong></div>
              </div>
              {conditions.length > 0 && (
                <div className="mt-2 pt-2 border-t">
                  <p className="text-[10px] font-medium text-muted-foreground">Conditions: {conditions.join(", ")}</p>
                </div>
              )}
            </div>

            {/* Status Actions */}
            <div className="flex gap-2 flex-wrap">
              {statusKey !== "sent" && (
                <Button size="sm" variant="outline" className="text-xs" onClick={() => updateStatus.mutate({ id: estimate.id, status: "sent" })}>
                  <Send className="h-3 w-3 mr-1" /> Mark Sent
                </Button>
              )}
              {statusKey !== "accepted" && (
                <Button size="sm" variant="outline" className="text-xs text-green-700 border-green-200 hover:bg-green-50" onClick={() => updateStatus.mutate({ id: estimate.id, status: "accepted" })}>
                  <ThumbsUp className="h-3 w-3 mr-1" /> Accepted
                </Button>
              )}
              {statusKey !== "declined" && (
                <Button size="sm" variant="outline" className="text-xs text-red-700 border-red-200 hover:bg-red-50" onClick={() => updateStatus.mutate({ id: estimate.id, status: "declined" })}>
                  <ThumbsDown className="h-3 w-3 mr-1" /> Declined
                </Button>
              )}
              <Button size="sm" variant="outline" className="text-xs text-red-600 border-red-200 hover:bg-red-50 ml-auto" onClick={() => setShowDelete(true)}>
                <Trash2 className="h-3 w-3 mr-1" /> Delete
              </Button>
            </div>
            </>
            )}
          </CardContent>
        </Card>

        {/* Tier Cards */}
        {tiers.map((tier) => {
          const colors = TIER_COLORS[tier.tier as keyof typeof TIER_COLORS] || TIER_COLORS.good;
          const isSelected = estimate.selectedTier === tier.tier;
          return (
            <Card key={tier.tier} className={`${colors.bg} ${colors.border} ${isSelected ? "ring-2 ring-[#2B5797]" : ""}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${colors.badge}`}>
                      {colors.icon}
                      {tier.tier === "good" ? "Good" : tier.tier === "better" ? "Better" : "Best"}
                    </span>
                    <span className="text-sm font-semibold text-gray-700">{tier.label}</span>
                    {tier.recommended && (
                      <span className="inline-flex items-center gap-0.5 bg-[#2B5797] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                        <img src={LARRY_AVATAR} alt="Larry" className="w-2.5 h-2.5 rounded-full object-cover" /> REC
                      </span>
                    )}
                    {isSelected && (
                      <span className="inline-flex items-center gap-0.5 bg-green-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                        <Check className="h-2.5 w-2.5" /> SELECTED
                      </span>
                    )}
                  </div>
                  <span className="text-xl font-black text-[#2B5797]">${tier.price.toLocaleString()}</span>
                </div>

                {tier.modifiers.length > 0 && (
                  <div className="bg-white/60 rounded-md p-2 mb-2">
                    {tier.modifiers.map((mod, i) => (
                      <div key={i} className="flex justify-between text-[10px] text-gray-600">
                        <span>{mod.label}</span>
                        <span className="font-medium">+${mod.amount}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1">
                  {tier.includes.map((item, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-[10px] text-gray-600">
                      <Check className="h-3 w-3 text-green-500 flex-shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}

        {/* Disclaimer */}
        {showDisclaimer && (
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="p-3 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 italic">*Final pricing is subject to on-site inspection to verify vent count and system layout.</p>
            </CardContent>
          </Card>
        )}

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
          shareLink={`${window.location.origin}/duct-cleaning/${estimate.shareId}`}
          estimateType="duct_cleaning"
          onSent={() => {
            if (statusKey === "draft") {
              updateStatus.mutate({ id: estimate.id, status: "sent" });
            }
          }}
        />

        {/* Send to HCP */}
        {estimate && (
          <SendToHCP
            customerName={estimate.customerName || "Customer"}
            estimateDescription={`Duct Cleaning - ${estimate.customerName || "Customer"} (${(estimate.squareFootage || 0).toLocaleString()} sq ft)`}
            estimateUrl={params.shareId ? `${window.location.origin}/duct-cleaning/${params.shareId}` : undefined}
            options={tiers.map(t => ({
              name: `${t.tier === "good" ? "Good" : t.tier === "better" ? "Better" : "Best"} — ${t.label}`,
              lineItems: [{
                name: `Duct Cleaning — ${t.label}`,
                description: `${(estimate.squareFootage || 0).toLocaleString()} sq ft`,
                unitPrice: t.price,
                quantity: 1,
              }],
            }))}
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

        {/* PDF Documents Section */}
        <PdfDocumentsSection
          estimateId={estimate.shareId}
          onGenerate={async () => {
            const result = await generatePdf.mutateAsync({ shareId: estimate.shareId });
            return { url: result.url };
          }}
          generateLabel="Generate Duct Cleaning PDF"
          isGenerating={generatePdf.isPending}
        />
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>

      {/* Delete Confirmation */}
      <AlertDialog open={showDelete} onOpenChange={setShowDelete}>
        <AlertDialogContent className="max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Duct Cleaning Estimate?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the estimate for <strong>{estimate.customerName}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteMutation.mutate({ id: estimate.id })} className="bg-red-600 hover:bg-red-700 text-white">
              <Trash2 className="h-4 w-4 mr-1" /> Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
