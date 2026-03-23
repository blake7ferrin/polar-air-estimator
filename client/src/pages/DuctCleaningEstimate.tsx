import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, User, Home as HomeIcon, BarChart3,
  Loader2, Check, Wind, AlertTriangle, Star, Shield, Sparkles,
  FileText, Download
} from "lucide-react";
import CustomerInfoScanner, { type ScannedCustomerInfo } from "@/components/CustomerInfoScanner";
import HCPCustomerLookup from "@/components/HCPCustomerLookup";
import { LOGO_WHITE } from "../../../shared/logos";
import {
  calculateDuctCleaningPricing,
  type DuctCleaningPropertyDetails,
  type DuctCleaningTier,
} from "../../../shared/pricing";

type Step = "customer" | "property" | "review";
const STEPS: { key: Step; label: string; icon: React.ReactNode }[] = [
  { key: "customer", label: "Customer", icon: <User className="h-4 w-4" /> },
  { key: "property", label: "Property", icon: <HomeIcon className="h-4 w-4" /> },
  { key: "review", label: "Review", icon: <BarChart3 className="h-4 w-4" /> },
];

const TIER_COLORS = {
  good: { bg: "bg-emerald-50", border: "border-emerald-200", accent: "text-emerald-700", badge: "bg-emerald-100 text-emerald-800", icon: <Check className="h-5 w-5" /> },
  better: { bg: "bg-blue-50", border: "border-blue-200", accent: "text-blue-700", badge: "bg-blue-100 text-blue-800", icon: <Star className="h-5 w-5" /> },
  best: { bg: "bg-amber-50", border: "border-amber-200", accent: "text-amber-700", badge: "bg-amber-100 text-amber-800", icon: <Shield className="h-5 w-5" /> },
};

export default function DuctCleaningEstimate() {
  const [, navigate] = useLocation();
  const [step, setStep] = useState<Step>("customer");

  // Customer info
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [referralSource, setReferralSource] = useState("");

  // Property details
  const [squareFootage, setSquareFootage] = useState(2000);
  const [numSystems, setNumSystems] = useState(1);
  const [numStories, setNumStories] = useState(1);
  const [numBedrooms, setNumBedrooms] = useState(3);
  const [postMoldRemediation, setPostMoldRemediation] = useState(false);
  const [pets, setPets] = useState(false);
  const [recentRenovation, setRecentRenovation] = useState(false);
  const [smokerHousehold, setSmokerHousehold] = useState(false);
  const [neverBeenCleaned, setNeverBeenCleaned] = useState(false);
  const [onsiteInspection, setOnsiteInspection] = useState(false);

  const handleScanned = (info: ScannedCustomerInfo) => {
    if (info.name) setCustomerName(info.name);
    if (info.address) setCustomerAddress(info.address);
    if (info.phone) setCustomerPhone(info.phone);
    if (info.email) setCustomerEmail(info.email);
  };

  // Selection
  const [selectedTier, setSelectedTier] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const saveMutation = trpc.ductCleaning.save.useMutation();
  const pdfMutation = trpc.ductCleaning.generatePdf.useMutation();

  // Calculate pricing
  const pricingResult = useMemo(() => {
    const property: DuctCleaningPropertyDetails = {
      squareFootage,
      numSystems,
      numStories,
      numBedrooms,
      postMoldRemediation,
      pets,
      recentRenovation,
      smokerHousehold,
      neverBeenCleaned,
    };
    return calculateDuctCleaningPricing(property, onsiteInspection, false);
  }, [squareFootage, numSystems, numStories, numBedrooms, postMoldRemediation, pets, recentRenovation, smokerHousehold, neverBeenCleaned, onsiteInspection]);

  const currentStepIdx = STEPS.findIndex(s => s.key === step);

  const canProceed = () => {
    if (step === "customer") return customerName.trim().length > 0;
    if (step === "property") return squareFootage > 0 && numSystems >= 1;
    return true;
  };

  const handleNext = () => {
    const idx = currentStepIdx;
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1].key);
  };

  const handleBack = () => {
    const idx = currentStepIdx;
    if (idx > 0) setStep(STEPS[idx - 1].key);
    else navigate("/");
  };

  const handleSave = async () => {
    if (!selectedTier) {
      toast.error("Please select a tier before saving");
      return;
    }
    setSaving(true);
    try {
      const selected = pricingResult.tiers.find(t => t.tier === selectedTier);
      const result = await saveMutation.mutateAsync({
        customerName: customerName || undefined,
        customerAddress: customerAddress || undefined,
        customerPhone: customerPhone || undefined,
        customerEmail: customerEmail || undefined,
        squareFootage,
        numSystems,
        numStories,
        numBedrooms,
        postMoldRemediation,
        pets,
        recentRenovation,
        smokerHousehold,
        neverBeenCleaned,
        onsiteInspection,
        hasPhotos: false,
        goodTier: pricingResult.tiers[0],
        betterTier: pricingResult.tiers[1],
        bestTier: pricingResult.tiers[2],
        selectedTier: selectedTier,
        customerPrice: selected?.price || 0,
        referralSource: referralSource || undefined,
      });
      toast.success("Duct cleaning estimate saved!");
      navigate(`/duct-cleaning/${result.shareId}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#E8EFF7] to-white">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50 shadow-md">
        <div className="container flex items-center justify-between py-3">
          <button onClick={handleBack} className="flex items-center gap-1 text-sm opacity-80 hover:opacity-100">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <div className="flex items-center gap-2">
            <img src={LOGO_WHITE} alt="Polar Air" className="h-6 w-auto" />
            <span className="font-bold text-sm">Duct Cleaning</span>
          </div>
          <div className="w-16" />
        </div>
      </header>

      {/* Step Indicator */}
      <div className="bg-white border-b shadow-sm">
        <div className="container py-2 max-w-lg mx-auto">
          <div className="flex items-center justify-between">
            {STEPS.map((s, i) => (
              <div key={s.key} className="flex items-center gap-1">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  i < currentStepIdx ? "bg-green-500 text-white" :
                  i === currentStepIdx ? "bg-[#2B5797] text-white" :
                  "bg-gray-200 text-gray-500"
                }`}>
                  {i < currentStepIdx ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </div>
                <span className={`text-[10px] font-medium hidden sm:inline ${i === currentStepIdx ? "text-[#2B5797]" : "text-muted-foreground"}`}>
                  {s.label}
                </span>
                {i < STEPS.length - 1 && <div className={`w-8 h-0.5 mx-1 ${i < currentStepIdx ? "bg-green-500" : "bg-gray-200"}`} />}
              </div>
            ))}
          </div>
        </div>
      </div>

      <main className="container py-4 flex-1 max-w-lg mx-auto">
        {/* Step 1: Customer Info */}
        {step === "customer" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#2B5797] flex items-center gap-2">
              <User className="h-5 w-5" /> Customer Information
            </h2>
            {/* HCP Search — primary method */}
            <Card className="border-orange-200 bg-orange-50/50">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold text-[8px]">H</span>
                  </div>
                  <p className="text-sm font-semibold text-foreground">Search Housecall Pro</p>
                  <span className="text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-medium">Recommended</span>
                </div>
                <p className="text-xs text-muted-foreground">Type a name to search HCP and auto-fill all fields.</p>
                <Input
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  placeholder="Start typing customer name..."
                />
                <HCPCustomerLookup
                  customerName={customerName}
                  onSelect={(c) => {
                    setCustomerName(c.name);
                    setCustomerAddress(c.address);
                    setCustomerPhone(c.phone);
                    setCustomerEmail(c.email);
                  }}
                />
              </CardContent>
            </Card>
            <CustomerInfoScanner onScanned={handleScanned} />
            <Card>
              <CardContent className="p-4 space-y-3">
                <div>
                  <Label className="text-xs font-medium">Customer Name *</Label>
                  <Input value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="John Smith" className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs font-medium">Address</Label>
                  <Input value={customerAddress} onChange={e => setCustomerAddress(e.target.value)} placeholder="123 Main St, Phoenix, AZ" className="mt-1" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-medium">Phone</Label>
                    <Input value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="(480) 555-1234" className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Email</Label>
                    <Input value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} placeholder="john@email.com" className="mt-1" type="email" />
                  </div>
                </div>
                <div>
                  <Label className="text-xs font-medium">Referral Source</Label>
                  <Input value={referralSource} onChange={e => setReferralSource(e.target.value)} placeholder="Google, Yelp, referral name..." className="mt-1" />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 2: Property Details */}
        {step === "property" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#2B5797] flex items-center gap-2">
              <HomeIcon className="h-5 w-5" /> Property Details
            </h2>

            <Card>
              <CardContent className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-medium">Square Footage *</Label>
                    <Input type="number" value={squareFootage} onChange={e => setSquareFootage(Number(e.target.value))} className="mt-1" min={100} />
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Number of AC Systems *</Label>
                    <Select value={String(numSystems)} onValueChange={v => setNumSystems(Number(v))}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 System</SelectItem>
                        <SelectItem value="2">2 Systems</SelectItem>
                        <SelectItem value="3">3 Systems</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-medium">Number of Stories</Label>
                    <Select value={String(numStories)} onValueChange={v => setNumStories(Number(v))}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 Story</SelectItem>
                        <SelectItem value="2">2 Stories</SelectItem>
                        <SelectItem value="3">3+ Stories</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs font-medium">Bedrooms</Label>
                    <Select value={String(numBedrooms)} onValueChange={v => setNumBedrooms(Number(v))}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1</SelectItem>
                        <SelectItem value="2">2</SelectItem>
                        <SelectItem value="3">3</SelectItem>
                        <SelectItem value="4">4</SelectItem>
                        <SelectItem value="5">5+</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Special Conditions */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-3 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" /> Special Conditions
                </h3>
                <div className="space-y-3">
                  {[
                    { id: "mold", label: "Post-mold remediation", desc: "Mold treatment was recently performed", checked: postMoldRemediation, set: setPostMoldRemediation },
                    { id: "pets", label: "Pets in home", desc: "Dogs, cats, or other shedding animals", checked: pets, set: setPets },
                    { id: "reno", label: "Recent renovation / construction dust", desc: "Remodel or construction within last 6 months", checked: recentRenovation, set: setRecentRenovation },
                    { id: "smoker", label: "Smoker household", desc: "Tobacco or cannabis smoke exposure", checked: smokerHousehold, set: setSmokerHousehold },
                    { id: "never", label: "Never been cleaned before", desc: "No prior professional duct cleaning", checked: neverBeenCleaned, set: setNeverBeenCleaned },
                  ].map(item => (
                    <label key={item.id} className="flex items-start gap-3 cursor-pointer group">
                      <Checkbox checked={item.checked} onCheckedChange={(v) => item.set(!!v)} className="mt-0.5" />
                      <div>
                        <span className="text-sm font-medium group-hover:text-[#2B5797] transition-colors">{item.label}</span>
                        <p className="text-[10px] text-muted-foreground">{item.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Inspection Toggle */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-3 flex items-center gap-2">
                  <FileText className="h-4 w-4" /> Inspection Status
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    className={`p-3 rounded-lg border-2 text-center transition-all ${
                      onsiteInspection
                        ? "border-[#2B5797] bg-[#E8EFF7]"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                    onClick={() => setOnsiteInspection(true)}
                  >
                    <Check className={`h-5 w-5 mx-auto mb-1 ${onsiteInspection ? "text-[#2B5797]" : "text-gray-400"}`} />
                    <span className="text-xs font-medium block">On-site Inspection</span>
                    <span className="text-[10px] text-muted-foreground">Completed</span>
                  </button>
                  <button
                    className={`p-3 rounded-lg border-2 text-center transition-all ${
                      !onsiteInspection
                        ? "border-amber-400 bg-amber-50"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                    onClick={() => setOnsiteInspection(false)}
                  >
                    <AlertTriangle className={`h-5 w-5 mx-auto mb-1 ${!onsiteInspection ? "text-amber-500" : "text-gray-400"}`} />
                    <span className="text-xs font-medium block">Remote Estimate</span>
                    <span className="text-[10px] text-muted-foreground">No site visit yet</span>
                  </button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 3: Review & Pricing */}
        {step === "review" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#2B5797] flex items-center gap-2">
              <BarChart3 className="h-5 w-5" /> Pricing Options
            </h2>

            {/* Customer Summary */}
            <Card className="bg-white/80">
              <CardContent className="p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold">{customerName}</h3>
                    <p className="text-[10px] text-muted-foreground">{customerAddress || "No address"}</p>
                  </div>
                  <div className="text-right text-[10px] text-muted-foreground">
                    <p>{squareFootage.toLocaleString()} sq ft &middot; {numSystems} system{numSystems > 1 ? "s" : ""}</p>
                    <p>{numStories} stor{numStories > 1 ? "ies" : "y"} &middot; {numBedrooms} bed{numBedrooms > 1 ? "s" : ""}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Tier Cards */}
            <div className="space-y-3">
              {pricingResult.tiers.map((tier) => {
                const colors = TIER_COLORS[tier.tier];
                const isSelected = selectedTier === tier.tier;
                return (
                  <Card
                    key={tier.tier}
                    className={`cursor-pointer transition-all ${colors.bg} ${
                      isSelected ? `ring-2 ring-[#2B5797] ${colors.border}` : `${colors.border} hover:shadow-md`
                    } ${tier.recommended ? "relative overflow-visible" : ""}`}
                    onClick={() => setSelectedTier(tier.tier)}
                  >
                    {tier.recommended && (
                      <div className="absolute -top-2.5 left-4 px-2 py-0.5 bg-[#2B5797] text-white text-[10px] font-bold rounded-full flex items-center gap-1">
                        <Sparkles className="h-3 w-3" /> RECOMMENDED
                      </div>
                    )}
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${colors.badge}`}>
                              {colors.icon}
                              {tier.tier === "good" ? "Good" : tier.tier === "better" ? "Better" : "Best"}
                            </span>
                            <span className="text-sm font-semibold text-gray-700">{tier.label}</span>
                          </div>
                          {tier.recommendReason && (
                            <p className="text-[10px] text-[#2B5797] font-medium mt-1">{tier.recommendReason}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="text-2xl font-black text-[#2B5797]">${tier.price.toLocaleString()}</span>
                          {tier.modifiers.length > 0 && (
                            <p className="text-[10px] text-muted-foreground">Base: ${tier.basePrice.toLocaleString()}</p>
                          )}
                        </div>
                      </div>

                      {/* Modifiers */}
                      {tier.modifiers.length > 0 && (
                        <div className="mb-3 p-2 bg-white/60 rounded-md">
                          <p className="text-[10px] font-bold text-gray-600 mb-1">Price Adjustments:</p>
                          {tier.modifiers.map((mod, i) => (
                            <div key={i} className="flex justify-between text-[10px] text-gray-600">
                              <span>{mod.label}</span>
                              <span className="font-medium">+${mod.amount}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Includes */}
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold text-gray-600">Includes:</p>
                        {tier.includes.map((item, i) => (
                          <div key={i} className="flex items-start gap-1.5 text-[10px] text-gray-600">
                            <Check className="h-3 w-3 text-green-500 flex-shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>

                      {/* Selection indicator */}
                      {isSelected && (
                        <div className="mt-3 flex items-center justify-center gap-1 text-xs font-bold text-[#2B5797]">
                          <Check className="h-4 w-4" /> Selected
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Disclaimer */}
            {pricingResult.showDisclaimer && (
              <Card className="border-amber-200 bg-amber-50">
                <CardContent className="p-3 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-800">{pricingResult.disclaimerText}</p>
                </CardContent>
              </Card>
            )}

            {/* Save Button */}
            <Button
              className="w-full bg-[#2B5797] hover:bg-[#1e3f6e] text-white h-12 text-base font-bold"
              disabled={!selectedTier || saving}
              onClick={handleSave}
            >
              {saving ? (
                <><Loader2 className="h-5 w-5 animate-spin mr-2" /> Saving...</>
              ) : (
                <><Check className="h-5 w-5 mr-2" /> Save Duct Cleaning Estimate</>
              )}
            </Button>
          </div>
        )}

        {/* Navigation */}
        {step !== "review" && (
          <div className="mt-6 flex gap-3">
            <Button variant="outline" onClick={handleBack} className="flex-1">
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
            <Button
              className="flex-1 bg-[#2B5797] hover:bg-[#1e3f6e] text-white"
              disabled={!canProceed()}
              onClick={handleNext}
            >
              Next <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        )}
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>
    </div>
  );
}
