import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import { toast } from "sonner";
import { useState } from "react";
import { ArrowLeft, Loader2, Share2, FileText, Copy,
  Leaf, CreditCard, User, Wrench, BarChart3, Check, Shield,
  Send, ThumbsUp, ThumbsDown, MessageSquare, Pencil, X, Save
} from "lucide-react";
import { calculatePaymentRange, type EstimateOption } from "../../../shared/pricing";
import { getEquipmentDescription } from "../../../shared/equipmentDescriptions";
import { LOGO_WHITE } from "../../../shared/logos";
import PdfDocumentsSection from "@/components/PdfPreviewModal";
import SendToCustomer from "@/components/SendToCustomer";
import SendToHCP from "@/components/SendToHCP";

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  draft: { label: "Draft", color: "text-gray-600", bg: "bg-gray-100" },
  sent: { label: "Sent", color: "text-blue-700", bg: "bg-blue-100" },
  accepted: { label: "Accepted", color: "text-green-700", bg: "bg-green-100" },
  declined: { label: "Declined", color: "text-red-700", bg: "bg-red-100" },
};

export default function EstimateView() {
  const { shareId } = useParams<{ shareId: string }>();
  const [, navigate] = useLocation();
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>([])
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editFields, setEditFields] = useState<{
    customerName: string;
    customerAddress: string;
    customerPhone: string;
    customerEmail: string;
    notes: string;
  } | null>(null);

  const utils = trpc.useUtils();

  const { data: estimate, isLoading } = trpc.estimates.getByShareId.useQuery(
    { shareId: shareId || "" },
    { enabled: !!shareId }
  );

  const generatePdfMutation = trpc.estimates.generatePdf.useMutation();
  const updateStatusMutation = trpc.estimates.updateStatus.useMutation({
    onSuccess: () => {
      utils.estimates.getByShareId.invalidate({ shareId: shareId || "" });
      utils.estimates.list.invalidate();
    },
  });
  const aiEditMutation = trpc.estimates.aiEdit.useMutation();
  const updateMutation = trpc.estimates.update.useMutation({
    onSuccess: () => {
      utils.estimates.getByShareId.invalidate({ shareId: shareId || "" });
      utils.estimates.list.invalidate();
      setIsEditing(false);
      toast.success("Estimate saved!");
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
      notes: (estimate.goodOption as any)?.notes || "",
    });
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (!estimate || !editFields) return;
    updateMutation.mutate({
      id: estimate.id,
      data: {
        customerName: editFields.customerName || null,
        customerAddress: editFields.customerAddress || null,
        customerPhone: editFields.customerPhone || null,
        customerEmail: editFields.customerEmail || null,
      },
    });
  };
  const cloneMutation = trpc.estimates.clone.useMutation({
    onSuccess: (cloned: any) => {
      toast.success("Estimate duplicated as a new draft!");
      navigate(`/estimate/${cloned.shareId}`);
    },
    onError: () => toast.error("Failed to duplicate estimate"),
  });

  const handleGeneratePdf = async () => {
    if (!shareId) throw new Error("No shareId");
    const result = await generatePdfMutation.mutateAsync({ shareId });
    return { url: result.url };
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/e/${shareId}`;
    navigator.clipboard.writeText(url);
    toast.success("Customer link copied to clipboard!");
  };

  const handleShareLink = () => {
    const url = `${window.location.origin}/e/${shareId}`;
    if (navigator.share) {
      navigator.share({
        title: `HVAC Estimate - ${estimate?.customerName || "Polar Air"}`,
        text: "View your HVAC system estimate from Polar Air",
        url,
      }).catch(() => {});
    } else {
      handleCopyLink();
    }
  };

  const handleStatusUpdate = (status: "draft" | "sent" | "accepted" | "declined") => {
    if (!estimate) return;
    updateStatusMutation.mutate(
      { id: estimate.id, status },
      { onSuccess: () => toast.success(`Status updated to ${status}`) }
    );
  };

  const handleChatSend = async () => {
    if (!chatInput.trim() || !estimate) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    setChatMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setChatLoading(true);

    try {
      const result = await aiEditMutation.mutateAsync({
        estimateData: {
          customerName: estimate.customerName,
          customerAddress: estimate.customerAddress,
          systemType: estimate.systemType,
          tonnage: estimate.tonnage,
          installType: estimate.installType,
          goodOption: estimate.goodOption,
          betterOption: estimate.betterOption,
          bestOption: estimate.bestOption,
          selectedOption: estimate.selectedOption,
        },
        message: userMsg,
        chatHistory: chatMessages,
      });

      const aiMsg = result.message || "Changes applied.";
      setChatMessages(prev => [...prev, { role: "assistant", content: aiMsg }]);

      if (result.finalize) {
        toast.success("Estimate finalized!");
        setShowChat(false);
      } else if (result.changes && Object.keys(result.changes).length > 0) {
        toast.info("AI suggested changes — note: editing saved estimates via chat is coming soon. For now, create a new estimate with the desired changes.");
      }
    } catch {
      setChatMessages(prev => [...prev, { role: "assistant", content: "Sorry, I had trouble processing that. Try again?" }]);
    }
    setChatLoading(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!estimate) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <h2 className="text-lg font-bold mb-2">Estimate Not Found</h2>
        <p className="text-muted-foreground text-sm mb-4">This estimate may have been deleted or the link is invalid.</p>
        <Button onClick={() => navigate("/")} variant="outline">Go Home</Button>
      </div>
    );
  }

  const currentStatus = estimate.status || "draft";
  const statusInfo = STATUS_CONFIG[currentStatus] || STATUS_CONFIG.draft;

  const selectedOpt = estimate.selectedOption || "better";
  const allOptions = [
    estimate.goodOption ? { ...(estimate.goodOption as EstimateOption), label: "Good", badge: "GOOD", letter: "A" } : null,
    estimate.betterOption ? { ...(estimate.betterOption as EstimateOption), label: "Better", badge: "BETTER", letter: "B" } : null,
    estimate.bestOption ? { ...(estimate.bestOption as EstimateOption), label: "Best", badge: "BEST", letter: "C" } : null,
  ].filter(Boolean) as (EstimateOption & { label: string; badge: string; letter: string })[];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50">
        <div className="container flex items-center gap-3 py-3">
          <button onClick={() => navigate("/")} className="p-1 hover:bg-white/10 rounded">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <img src={LOGO_WHITE} alt="Polar Air" className="h-7 w-auto" />
          <span className="font-semibold text-sm flex-1">Estimate Details</span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${statusInfo.bg} ${statusInfo.color}`}>
            {statusInfo.label}
          </span>
          {!isEditing ? (
            <button onClick={handleStartEdit} className="p-1.5 hover:bg-white/10 rounded flex items-center gap-1 text-xs">
              <Pencil className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex gap-1">
              <button onClick={handleSaveEdit} disabled={updateMutation.isPending} className="p-1.5 hover:bg-white/10 rounded">
                {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              </button>
              <button onClick={() => setIsEditing(false)} className="p-1.5 hover:bg-white/10 rounded">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="container py-4 flex-1 space-y-4 max-w-2xl">
        {/* Customer Info */}
        <Card className={isEditing ? "border-[#2B5797] border-2" : ""}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <User className="h-4 w-4 text-[#2B5797]" />
              <h3 className="font-semibold text-sm text-[#2B5797]">Customer</h3>
              {isEditing && <span className="ml-auto text-xs text-[#2B5797] font-medium">Editing</span>}
            </div>
            {isEditing && editFields ? (
              <div className="space-y-2">
                <input className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Customer Name" value={editFields.customerName} onChange={e => setEditFields(f => f ? {...f, customerName: e.target.value} : f)} />
                <input className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Address" value={editFields.customerAddress} onChange={e => setEditFields(f => f ? {...f, customerAddress: e.target.value} : f)} />
                <div className="grid grid-cols-2 gap-2">
                  <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Phone" value={editFields.customerPhone} onChange={e => setEditFields(f => f ? {...f, customerPhone: e.target.value} : f)} />
                  <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Email" value={editFields.customerEmail} onChange={e => setEditFields(f => f ? {...f, customerEmail: e.target.value} : f)} />
                </div>
              </div>
            ) : (
              <>
                <h2 className="text-lg font-bold">{estimate.customerName || "Unnamed Customer"}</h2>
                {estimate.customerAddress && <p className="text-sm text-muted-foreground">{estimate.customerAddress}</p>}
                <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
                  {estimate.customerPhone && <span>{estimate.customerPhone}</span>}
                  {estimate.customerEmail && <span>{estimate.customerEmail}</span>}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Status Update Buttons */}
        <Card>
          <CardContent className="p-4">
            <h3 className="font-semibold text-sm text-[#2B5797] mb-3 flex items-center gap-2">
              <Shield className="h-4 w-4" /> Update Status
            </h3>
            <div className="grid grid-cols-4 gap-2">
              {(["draft", "sent", "accepted", "declined"] as const).map((status) => {
                const cfg = STATUS_CONFIG[status];
                const isActive = currentStatus === status;
                return (
                  <button
                    key={status}
                    onClick={() => handleStatusUpdate(status)}
                    disabled={updateStatusMutation.isPending}
                    className={`flex flex-col items-center gap-1 p-2 rounded-lg border-2 transition-all text-xs font-medium ${
                      isActive
                        ? `${cfg.bg} ${cfg.color} border-current`
                        : "border-transparent bg-gray-50 text-muted-foreground hover:bg-gray-100"
                    }`}
                  >
                    {status === "draft" && <FileText className="h-4 w-4" />}
                    {status === "sent" && <Send className="h-4 w-4" />}
                    {status === "accepted" && <ThumbsUp className="h-4 w-4" />}
                    {status === "declined" && <ThumbsDown className="h-4 w-4" />}
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Existing System */}
        {estimate.existingBrand && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Wrench className="h-4 w-4 text-[#2B5797]" />
                <h3 className="font-semibold text-sm text-[#2B5797]">Existing System</h3>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div><span className="text-muted-foreground">Brand:</span> {estimate.existingBrand}</div>
                <div><span className="text-muted-foreground">Model:</span> {estimate.existingModel || "N/A"}</div>
                <div><span className="text-muted-foreground">Tonnage:</span> {estimate.existingTonnage || "N/A"}</div>
                <div><span className="text-muted-foreground">Refrigerant:</span> {estimate.existingRefrigerant || "N/A"}</div>
                <div><span className="text-muted-foreground">Age:</span> {estimate.existingAge || "N/A"}</div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        {/* PDF Documents Section */}
        {shareId && (
          <PdfDocumentsSection
            estimateId={shareId}
            onGenerate={handleGeneratePdf}
            generateLabel="Generate Estimate PDF"
            isGenerating={generatingPdf}
          />
        )}

        {/* Send to Customer */}
        <SendToCustomer
          customerName={estimate.customerName || "Customer"}
          customerEmail={estimate.customerEmail}
          customerPhone={estimate.customerPhone}
          shareLink={`${window.location.origin}/e/${shareId}`}
          estimateType="install"
          onSent={() => {
            if (currentStatus === "draft") {
              handleStatusUpdate("sent");
            }
          }}
        />

        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="outline"
            className="gap-2 h-12 border-[#2B5797] text-[#2B5797]"
            onClick={handleShareLink}
          >
            <Share2 className="h-4 w-4" />
            Share with Customer
          </Button>
          <Button variant="outline" className="gap-2 h-12" onClick={handleCopyLink}>
            <Copy className="h-4 w-4" />
            Copy Link
          </Button>
        </div>

        <Button
          variant="outline"
          className="w-full gap-2 border-[#4472C4] text-[#4472C4]"
          onClick={() => setShowChat(!showChat)}
        >
          <MessageSquare className="h-4 w-4" />
          {showChat ? "Close Chat" : "Edit with AI"}
        </Button>

        {/* AI Chat Editor */}
        {showChat && (
          <Card className="border-[#4472C4]">
            <CardContent className="p-4">
              <h3 className="font-semibold text-sm text-[#4472C4] mb-3 flex items-center gap-2">
                <MessageSquare className="h-4 w-4" /> AI Estimate Editor
              </h3>
              <div className="space-y-3 max-h-64 overflow-y-auto mb-3">
                {chatMessages.length === 0 && (
                  <div className="text-xs text-muted-foreground bg-blue-50 rounded-lg p-3">
                    Tell me what you'd like to change. For example:
                    <ul className="mt-1 space-y-0.5 list-disc list-inside">
                      <li>"Change the customer name to John Smith"</li>
                      <li>"Add a tight attic surcharge to all options"</li>
                      <li>"Bump the Good option to a 3 ton"</li>
                      <li>"Remove the new plenum from the estimate"</li>
                    </ul>
                  </div>
                )}
                {chatMessages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                      msg.role === "user"
                        ? "bg-[#2B5797] text-white"
                        : "bg-gray-100 text-gray-800"
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-gray-100 rounded-lg px-3 py-2">
                      <Loader2 className="h-4 w-4 animate-spin text-[#4472C4]" />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleChatSend()}
                  placeholder="Tell me what to change..."
                  className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4472C4]"
                />
                <Button
                  size="sm"
                  className="bg-[#4472C4] hover:bg-[#2B5797]"
                  onClick={handleChatSend}
                  disabled={chatLoading || !chatInput.trim()}
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* System Options */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="h-4 w-4 text-[#2B5797]" />
            <h3 className="font-semibold text-[#2B5797]">System Options</h3>
          </div>
        </div>

        {allOptions.map((opt) => {
          const desc = getEquipmentDescription(opt.equipment, opt.tierClass);
          const paymentRange = calculatePaymentRange(opt.pricing.customerPrice);
          const equip = opt.equipment;
          const isSelected = (opt.tierClass === "entry" && selectedOpt === "good") ||
                             (opt.tierClass === "mid" && selectedOpt === "better") ||
                             (opt.tierClass === "premium" && selectedOpt === "best");
          const isPopular = opt.label === "Better";

          return (
            <Card key={opt.tierClass} className={`overflow-hidden ${isSelected ? "border-[#2B5797] border-2 shadow-md" : ""}`}>
              <div className={`px-4 py-3 flex items-center gap-2 ${isPopular ? "bg-[#2B5797]/5" : "bg-gray-50"} border-b`}>
                <h3 className="font-bold text-sm flex-1">Option {opt.letter}: {desc.headline}</h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                  opt.badge === "GOOD" ? "bg-gray-200 text-gray-700" :
                  opt.badge === "BETTER" ? "bg-[#E8EFF7] text-[#2B5797]" :
                  "bg-amber-100 text-amber-700"
                }`}>{opt.badge}</span>
                {isPopular && <span className="text-[9px] font-bold bg-[#2B5797] text-white px-2 py-0.5 rounded">REC</span>}
              </div>

              <CardContent className="p-4 space-y-3">
                <p className="text-sm text-muted-foreground leading-relaxed">{desc.comfortBenefits}</p>

                {opt.is25cEligible && (
                  <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-2.5 text-xs">
                    <Leaf className="h-4 w-4 text-green-600 flex-shrink-0" />
                    <span className="font-semibold text-green-700">Qualifies for up to $2,000 Federal Tax Credit (25C)</span>
                  </div>
                )}

                <div className="border rounded-lg overflow-hidden text-sm">
                  <div className="bg-[#4472C4] text-white px-3 py-2 text-xs font-semibold flex">
                    <span className="w-28 flex-shrink-0">COMPONENT</span>
                    <span>DETAILS</span>
                  </div>
                  <div className="divide-y divide-gray-100">
                    <DetailRow label="System Type" value={equip.systemType} />
                    {equip.condenserModel && <DetailRow label="Outdoor Unit" value={equip.condenserModel} />}
                    {equip.airHandler && <DetailRow label="Indoor Unit" value={equip.airHandler} />}
                    {equip.evapCoil && <DetailRow label="Evap Coil" value={equip.evapCoil} />}
                    {equip.furnaceModel && <DetailRow label="Furnace" value={equip.furnaceModel} />}
                    <DetailRow label="Capacity" value={`${(equip.tonnage * 12000).toLocaleString()} BTU`} />
                    <DetailRow label="Efficiency" value={`${equip.seer2} SEER2${equip.eer2 ? ` | ${equip.eer2} EER2` : ""}${equip.hspf2 ? ` | ${equip.hspf2} HSPF2` : ""}`} bold />

                  </div>
                </div>

                <div className="bg-[#E8EFF7] rounded-xl p-4 text-center">
                  <div className="text-3xl font-extrabold text-[#2B5797]">
                    ${opt.pricing.customerPrice.toLocaleString()}
                  </div>
                  <div className="text-sm text-[#4472C4] font-medium mt-1">
                    Est. ${paymentRange.low}&ndash;${paymentRange.high}/mo with financing
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">Ask us about monthly payment options</div>
                </div>

                <div className="space-y-1">
                  {desc.sellingPoints.slice(0, 4).map((point, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-xs">
                      <Check className="h-3 w-3 text-green-600 flex-shrink-0 mt-0.5" />
                      <span className="text-muted-foreground">{point}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}

        {/* Send to HCP */}
        {estimate && (
          <SendToHCP
            customerName={estimate.customerName || "Customer"}
            estimateDescription={`${estimate.tonnage}-Ton ${estimate.systemType || "HVAC"} System - ${estimate.installType || "Install"}`}
            estimateUrl={shareId ? `${window.location.origin}/e/${shareId}` : undefined}
            options={(() => {
              const selectedOpt = allOptions.find(o => o.tierClass === estimate.selectedOption) || allOptions[0];
              const optName = selectedOpt?.tierClass || "Standard";
              const optPrice = selectedOpt?.pricing?.customerPrice || estimate.customerPrice || 0;
              return [{
                name: `${optName} — ${estimate.tonnage}-Ton ${estimate.systemType || "HVAC"} System`,
                lineItems: [{
                  name: `${estimate.tonnage}-Ton ${estimate.systemType || "HVAC"} System`,
                  description: `${optName} tier installation`,
                  unitPrice: optPrice,
                  quantity: 1,
                }],
              }];
            })()}
          />
        )}

        {/* Clone / Duplicate */}
        <Button
          variant="outline"
          className="w-full gap-2 h-11 text-sm"
          onClick={() => shareId && cloneMutation.mutate({ shareId })}
          disabled={cloneMutation.isPending}
        >
          {cloneMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
          {cloneMutation.isPending ? "Duplicating..." : "Copy as New Estimate"}
        </Button>

        {/* Financing CTA */}
        <Card className="bg-gradient-to-r from-[#2B5797] to-[#4472C4] text-white">
          <CardContent className="p-4 flex items-center gap-3">
            <CreditCard className="h-8 w-8 flex-shrink-0" />
            <div className="flex-1">
              <h3 className="font-semibold text-sm">Financing Available</h3>
              <p className="text-xs text-blue-100">Ask us about monthly payment options to make your new system affordable.</p>
              <p className="text-[10px] text-blue-200 mt-1">Payment estimates are approximate. Actual terms depend on credit approval.</p>
            </div>
          </CardContent>
        </Card>
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>
    </div>
  );
}

function DetailRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex px-3 py-2">
      <span className="w-28 flex-shrink-0 text-muted-foreground font-medium text-xs">{label}</span>
      <span className={`text-xs ${bold ? "font-bold text-[#2B5797]" : ""}`}>{value}</span>
    </div>
  );
}
