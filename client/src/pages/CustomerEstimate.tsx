import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useParams } from "wouter";
import { Loader2, Leaf, CreditCard, Phone, Shield, Award, Star, Check, Zap, Thermometer, CheckCircle2, XCircle } from "lucide-react";
import { calculatePaymentRange, type EstimateOption, type PricebookItem } from "../../../shared/pricing";
import { getEquipmentDescription, type EquipmentDescription } from "../../../shared/equipmentDescriptions";

import { LOGO_WHITE, LOGO_DARK } from "../../../shared/logos";

const DECLINE_REASONS = [
  "Too expensive",
  "Went with another company",
  "Not ready yet",
  "Need more time to decide",
  "Other",
];

export default function CustomerEstimate() {
  const { shareId } = useParams<{ shareId: string }>();
  const [showDeclineForm, setShowDeclineForm] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [responseStatus, setResponseStatus] = useState<"accepted" | "declined" | null>(null);

  const { data: estimate, isLoading } = trpc.estimates.getByShareId.useQuery(
    { shareId: shareId || "" },
    { enabled: !!shareId }
  );

  const customerUpdate = trpc.estimates.customerUpdateStatus.useMutation({
    onSuccess: (data) => {
      setResponseStatus(data.status as "accepted" | "declined");
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#E8EFF7]">
        <Loader2 className="h-8 w-8 animate-spin text-[#2B5797]" />
      </div>
    );
  }

  if (!estimate) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#E8EFF7]">
        <img src={LOGO_DARK} alt="Polar Air" className="h-16 mb-6" />
        <h2 className="text-xl font-bold text-[#2B5797] mb-2">Estimate Not Found</h2>
        <p className="text-muted-foreground text-sm text-center">This estimate may have expired or the link is invalid. Please contact Polar Air for assistance.</p>
        <a href="tel:4807881624" className="mt-4 text-[#2B5797] font-semibold">(480) 788-1624</a>
      </div>
    );
  }

  const alreadyResponded = estimate.status === "accepted" || estimate.status === "declined" || responseStatus;
  const currentStatus = responseStatus || estimate.status;

  const allOptions = [
    estimate.goodOption ? { ...(estimate.goodOption as EstimateOption), label: "Good", badge: "GOOD", letter: "A" } : null,
    estimate.betterOption ? { ...(estimate.betterOption as EstimateOption), label: "Better", badge: "BETTER", letter: "B" } : null,
    estimate.bestOption ? { ...(estimate.bestOption as EstimateOption), label: "Best", badge: "BEST", letter: "C" } : null,
  ].filter(Boolean) as (EstimateOption & { label: string; badge: string; letter: string })[];

  const dateStr = new Date(estimate.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const systemDesc = estimate.systemType ? `${estimate.tonnage}-Ton ${estimate.systemType}` : "HVAC System";
  const any25c = allOptions.some(o => o.is25cEligible);

  const handleAccept = () => {
    if (!shareId) return;
    customerUpdate.mutate({ shareId, status: "accepted" });
  };

  const handleDecline = () => {
    if (!shareId) return;
    customerUpdate.mutate({ shareId, status: "declined", declineReason: declineReason || undefined });
  };

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      {/* Header */}
      <div className="bg-gradient-to-br from-[#2B5797] to-[#4472C4] text-white">
        <div className="max-w-2xl mx-auto px-4 py-8 text-center">
          <img src={LOGO_WHITE} alt="Polar Air" className="h-14 mx-auto mb-4" />
          <h1 className="text-2xl font-extrabold tracking-tight mb-1">{systemDesc} Proposal</h1>
          <p className="text-blue-100 text-sm">
            Polar Air &bull; ROC 359982 &bull; (480) 788-1624
          </p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 -mt-4 pb-8 space-y-4">
        {/* Status Banner */}
        {alreadyResponded && (
          <Card className={`border-2 ${currentStatus === "accepted" ? "border-green-400 bg-green-50" : "border-orange-300 bg-orange-50"}`}>
            <CardContent className="p-4 text-center">
              {currentStatus === "accepted" ? (
                <>
                  <CheckCircle2 className="h-10 w-10 text-green-600 mx-auto mb-2" />
                  <h3 className="text-lg font-bold text-green-800 mb-1">Estimate Accepted!</h3>
                  <p className="text-sm text-green-700">Thank you! We'll be in touch shortly to schedule your service.</p>
                  <a href="tel:4807881624" className="inline-block mt-3">
                    <Button className="bg-green-600 hover:bg-green-700 gap-2">
                      <Phone className="h-4 w-4" /> Call to Schedule — (480) 788-1624
                    </Button>
                  </a>
                </>
              ) : (
                <>
                  <XCircle className="h-10 w-10 text-orange-500 mx-auto mb-2" />
                  <h3 className="text-lg font-bold text-orange-800 mb-1">Estimate Declined</h3>
                  <p className="text-sm text-orange-700">We understand. Feel free to reach out if you change your mind.</p>
                  <a href="tel:4807881624" className="inline-block mt-2 text-sm text-orange-600 font-semibold">
                    Polar Air — (480) 788-1624
                  </a>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Customer / Estimate Info */}
        <Card>
          <CardContent className="p-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border">
              <div className="p-4">
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#2B5797] mb-2">Customer Information</h3>
                <p className="text-sm font-medium">{estimate.customerName || "—"}</p>
                <p className="text-sm text-muted-foreground">{estimate.customerAddress || "—"}</p>
                {estimate.customerPhone && <p className="text-sm text-muted-foreground">{estimate.customerPhone}</p>}
                {estimate.customerEmail && <p className="text-sm text-muted-foreground">{estimate.customerEmail}</p>}
              </div>
              <div className="p-4">
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#2B5797] mb-2">Estimate Details</h3>
                <p className="text-sm"><span className="text-muted-foreground">Date:</span> {dateStr}</p>
                <p className="text-sm"><span className="text-muted-foreground">Prepared By:</span> Polar Air</p>
                <p className="text-sm"><span className="text-muted-foreground">Scope:</span> {systemDesc} Options</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Project Scope */}
        <div>
          <h2 className="text-lg font-bold text-[#2B5797] mb-1">Project Scope</h2>
          <div className="h-0.5 bg-[#2B5797] mb-3" />
          <p className="text-sm text-muted-foreground leading-relaxed mb-3">
            This proposal outlines options for the installation of a new {systemDesc.toLowerCase()} system at your property. The following options provide a range of solutions to meet your comfort, efficiency, and budget preferences.
          </p>

          {/* Warranty callout */}
          <Card className="border-l-4 border-l-[#2B5797] bg-[#f9fafb]">
            <CardContent className="p-3">
              <p className="text-sm">
                <Shield className="h-4 w-4 text-[#2B5797] inline mr-1.5 -mt-0.5" />
                <span className="font-semibold">Manufacturer's Warranty:</span> All options include a comprehensive{" "}
                <span className="font-bold">10-Year Parts &amp; 10-Year Compressor Warranty</span> with registration.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* System Options */}
        <div>
          <h2 className="text-lg font-bold text-[#2B5797] mb-1">System Options</h2>
          <div className="h-0.5 bg-[#2B5797] mb-3" />
        </div>

        {allOptions.map((opt) => {
          const desc = getEquipmentDescription(opt.equipment, opt.tierClass);
          const paymentRange = calculatePaymentRange(opt.pricing.customerPrice);
          const equip = opt.equipment;
          const isPopular = opt.label === "Better";

          return (
            <Card key={opt.tierClass} className={`overflow-hidden ${isPopular ? "border-[#2B5797] border-2 shadow-lg" : ""}`}>
              {/* Option Header */}
              <div className={`px-4 py-3 flex items-center gap-2 ${isPopular ? "bg-[#2B5797]/5" : "bg-gray-50"} border-b`}>
                <h3 className="font-bold text-sm flex-1">Option {opt.letter}: {desc.headline}</h3>
                <span className={`text-[10px] font-bold px-2.5 py-1 rounded ${
                  opt.badge === "GOOD" ? "bg-gray-200 text-gray-700" :
                  opt.badge === "BETTER" ? "bg-[#E8EFF7] text-[#2B5797]" :
                  "bg-amber-100 text-amber-700"
                }`}>{opt.badge}</span>
                {isPopular && <span className="text-[9px] font-bold bg-[#2B5797] text-white px-2 py-0.5 rounded">RECOMMENDED</span>}
              </div>

              <CardContent className="p-4 space-y-3">
                {/* Description */}
                <p className="text-sm text-muted-foreground leading-relaxed">{desc.comfortBenefits}</p>

                {/* Tax credit */}
                {opt.is25cEligible && (
                  <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-2.5 text-xs">
                    <Leaf className="h-4 w-4 text-green-600 flex-shrink-0" />
                    <span className="font-semibold text-green-700">Qualifies for up to $2,000 Federal Tax Credit (25C)</span>
                  </div>
                )}

                {/* Component Detail Table */}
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
                    <DetailRow label="Capacity" value={`${(equip.tonnage * 12000).toLocaleString()} BTU Cooling`} />
                    <DetailRow label="Efficiency" value={`${equip.seer2} SEER2${equip.eer2 ? ` | ${equip.eer2} EER2` : ""}${equip.hspf2 ? ` | ${equip.hspf2} HSPF2` : ""}`} bold />

                    <div className="flex px-3 py-2">
                      <span className="w-28 flex-shrink-0 text-muted-foreground font-medium text-xs">Key Features</span>
                      <span className="text-xs text-muted-foreground leading-relaxed">{desc.refrigerantNote}</span>
                    </div>
                  </div>
                </div>

                {/* Price */}
                <div className="bg-[#E8EFF7] rounded-xl p-4 text-center">
                  <div className="text-3xl font-extrabold text-[#2B5797]">
                    ${opt.pricing.customerPrice.toLocaleString()}
                  </div>
                  <div className="text-sm text-[#4472C4] font-medium mt-1">
                    Est. ${paymentRange.low}&ndash;${paymentRange.high}/mo with financing
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Ask us about monthly payment options
                  </div>
                </div>

                {/* Selling points */}
                <div className="space-y-1">
                  {desc.sellingPoints.slice(0, 4).map((point, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-xs">
                      <Check className="h-3 w-3 text-green-600 flex-shrink-0 mt-0.5" />
                      <span className="text-muted-foreground">{point}</span>
                    </div>
                  ))}
                </div>

                {/* Energy savings */}
                <p className="text-xs text-muted-foreground leading-relaxed">{desc.energySavings}</p>
              </CardContent>
            </Card>
          );
        })}

        {/* Financing CTA */}
        <Card className="bg-gradient-to-r from-[#2B5797] to-[#4472C4] text-white overflow-hidden">
          <CardContent className="p-5 text-center">
            <CreditCard className="h-10 w-10 mx-auto mb-3 opacity-90" />
            <h3 className="text-lg font-bold mb-1">Financing Available</h3>
            <p className="text-sm text-blue-100 mb-3">Ask us about monthly payment options to make your new system affordable.</p>
            <p className="text-[10px] text-blue-200">Payment estimates are approximate. Actual terms depend on credit approval.</p>
          </CardContent>
        </Card>

        {/* Accept / Decline Buttons */}
        {!alreadyResponded && (
          <Card className="border-2 border-[#2B5797]">
            <CardContent className="p-5 space-y-3">
              <h3 className="text-lg font-bold text-[#2B5797] text-center mb-1">Ready to Proceed?</h3>
              <p className="text-sm text-muted-foreground text-center mb-3">
                Accept this estimate to get started, or let us know if you'd like to discuss further.
              </p>

              {!showDeclineForm ? (
                <div className="flex flex-col gap-2">
                  <Button
                    onClick={handleAccept}
                    disabled={customerUpdate.isPending}
                    className="bg-green-600 hover:bg-green-700 text-white gap-2 h-12 text-base"
                  >
                    {customerUpdate.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
                    Accept Estimate
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowDeclineForm(true)}
                    className="gap-2 h-10 text-muted-foreground"
                  >
                    <XCircle className="h-4 w-4" />
                    Decline Estimate
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-center">Would you mind sharing why?</p>
                  <div className="space-y-2">
                    {DECLINE_REASONS.map((reason) => (
                      <label key={reason} className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent/50 cursor-pointer transition-colors">
                        <input
                          type="radio"
                          name="declineReason"
                          value={reason}
                          checked={declineReason === reason}
                          onChange={(e) => setDeclineReason(e.target.value)}
                          className="accent-[#2B5797]"
                        />
                        <span className="text-sm">{reason}</span>
                      </label>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={() => { setShowDeclineForm(false); setDeclineReason(""); }}
                      className="flex-1"
                    >
                      Back
                    </Button>
                    <Button
                      onClick={handleDecline}
                      disabled={customerUpdate.isPending}
                      className="flex-1 bg-orange-500 hover:bg-orange-600 text-white"
                    >
                      {customerUpdate.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit"}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Trust Signals */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: <Shield className="h-6 w-6" />, label: "Licensed & Insured" },
            { icon: <Award className="h-6 w-6" />, label: "ROC# 359982" },
            { icon: <Star className="h-6 w-6" />, label: "5-Star Rated" },
          ].map((t) => (
            <Card key={t.label}>
              <CardContent className="p-3 text-center">
                <div className="text-[#2B5797] flex justify-center mb-1">{t.icon}</div>
                <p className="text-xs font-medium text-muted-foreground">{t.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Next Steps */}
        <Card className="border-l-4 border-l-[#2B5797]">
          <CardContent className="p-4">
            <h3 className="font-bold text-[#2B5797] mb-2">Next Steps</h3>
            <p className="text-sm text-muted-foreground mb-3">
              To proceed with this proposal, please select your preferred option and contact us to schedule the installation. We are happy to answer any questions you may have.
            </p>
            <a href="tel:4807881624">
              <Button className="bg-[#2B5797] hover:bg-[#1e3f6e] gap-2 w-full">
                <Phone className="h-4 w-4" />
                Call (480) 788-1624
              </Button>
            </a>
          </CardContent>
        </Card>

        {/* Validity / Thank you */}
        <div className="text-center space-y-2 pt-4 pb-4">
          <p className="text-xs text-muted-foreground">This estimate is valid for 30 days from the issue date.</p>
          <p className="text-sm font-bold text-[#2B5797]">Thank you for the opportunity to earn your business!</p>
          <p className="text-xs text-muted-foreground">Polar Air LLC &middot; ROC# 359982 &middot; Licensed, Bonded &amp; Insured</p>
        </div>
      </div>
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
