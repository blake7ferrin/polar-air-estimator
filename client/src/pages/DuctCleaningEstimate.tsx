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
  Loader2, Check, Wind, AlertTriangle, Star, Shield,
  FileText, Phone, ClipboardCheck, Minus, Plus, Package, Wrench,
  DollarSign, Info
} from "lucide-react";
import { LARRY_AVATAR } from "../../../shared/larry";
import CustomerInfoScanner, { type ScannedCustomerInfo } from "@/components/CustomerInfoScanner";
import HCPCustomerLookup from "@/components/HCPCustomerLookup";
import { LOGO_WHITE } from "../../../shared/logos";
import {
  calculateOnsitePricing,
  calculateRemotePricing,
  PACKAGES,
  ADD_ONS,
  SURCHARGES,
  type OnsiteInput,
  type RemoteInput,
  type ConditionLevel,
} from "../../../shared/ductCleaningPricing";

type EstimateMode = "onsite" | "remote";

// ── Number Stepper ──
function NumberStepper({ value, onChange, min = 0, max = 50, label }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; label: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm font-medium text-gray-700">{label}</span>
      <div className="flex items-center gap-2">
        <button
          className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-8 text-center font-bold text-[#2B5797]">{value}</span>
        <button
          className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// ── Condition Selector ──
const CONDITIONS: { value: ConditionLevel; label: string; desc: string; color: string }[] = [
  { value: "clean", label: "Clean", desc: "Minimal dust, routine maintenance", color: "border-green-300 bg-green-50 text-green-700" },
  { value: "moderate", label: "Moderate", desc: "Visible dust buildup, pet hair", color: "border-amber-300 bg-amber-50 text-amber-700" },
  { value: "heavy", label: "Heavy", desc: "Significant debris, construction dust", color: "border-orange-300 bg-orange-50 text-orange-700" },
  { value: "mold", label: "Mold Present", desc: "Visible mold growth detected", color: "border-red-300 bg-red-50 text-red-700" },
];

export default function DuctCleaningEstimate() {
  const [, navigate] = useLocation();

  // Mode
  const [mode, setMode] = useState<EstimateMode>("onsite");

  // Customer info
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [referralSource, setReferralSource] = useState("");

  // Onsite fields
  const [supplyVents, setSupplyVents] = useState(12);
  const [standardReturns, setStandardReturns] = useState(2);
  const [largeReturns, setLargeReturns] = useState(0);
  const [condition, setCondition] = useState<ConditionLevel>("moderate");
  const [selectedPackage, setSelectedPackage] = useState<string | null>("standard");
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [selectedSurcharges, setSelectedSurcharges] = useState<string[]>([]);
  const [numSystems, setNumSystems] = useState(1);

  // Remote fields
  const [squareFootage, setSquareFootage] = useState(2000);
  const [remoteSystems, setRemoteSystems] = useState(1);
  const [ductType, setDuctType] = useState<"flex" | "hard_pipe" | "unknown">("unknown");

  // Step management
  const [step, setStep] = useState<"mode" | "customer" | "details" | "review">("mode");
  const [saving, setSaving] = useState(false);

  const saveMutation = trpc.ductCleaning.save.useMutation();

  const handleScanned = (info: ScannedCustomerInfo) => {
    if (info.name) setCustomerName(info.name);
    if (info.address) setCustomerAddress(info.address);
    if (info.phone) setCustomerPhone(info.phone);
    if (info.email) setCustomerEmail(info.email);
  };

  const toggleAddOn = (id: string) => {
    setSelectedAddOns(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleSurcharge = (id: string) => {
    setSelectedSurcharges(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  // Onsite pricing
  const onsiteResult = useMemo(() => {
    const input: OnsiteInput = {
      mode: "onsite",
      supplyVents,
      standardReturns,
      largeReturns,
      condition,
      packageId: selectedPackage,
      addOnIds: selectedAddOns,
      surchargeIds: selectedSurcharges,
      numSystems,
    };
    return calculateOnsitePricing(input);
  }, [supplyVents, standardReturns, largeReturns, condition, selectedPackage, selectedAddOns, selectedSurcharges, numSystems]);

  // Remote pricing
  const remoteResult = useMemo(() => {
    const input: RemoteInput = {
      mode: "remote",
      squareFootage,
      numSystems: remoteSystems,
      ductType,
    };
    return calculateRemotePricing(input);
  }, [squareFootage, remoteSystems, ductType]);

  const STEPS = mode === "onsite"
    ? [
        { key: "mode" as const, label: "Mode", icon: <Wind className="h-4 w-4" /> },
        { key: "customer" as const, label: "Customer", icon: <User className="h-4 w-4" /> },
        { key: "details" as const, label: "Details", icon: <ClipboardCheck className="h-4 w-4" /> },
        { key: "review" as const, label: "Estimate", icon: <DollarSign className="h-4 w-4" /> },
      ]
    : [
        { key: "mode" as const, label: "Mode", icon: <Wind className="h-4 w-4" /> },
        { key: "customer" as const, label: "Customer", icon: <User className="h-4 w-4" /> },
        { key: "details" as const, label: "Details", icon: <HomeIcon className="h-4 w-4" /> },
        { key: "review" as const, label: "Range", icon: <DollarSign className="h-4 w-4" /> },
      ];

  const currentStepIdx = STEPS.findIndex(s => s.key === step);

  const canProceed = () => {
    if (step === "mode") return true;
    if (step === "customer") return customerName.trim().length > 0;
    if (step === "details") {
      if (mode === "onsite") return supplyVents > 0;
      return squareFootage > 0;
    }
    return true;
  };

  const handleNext = () => {
    if (currentStepIdx < STEPS.length - 1) setStep(STEPS[currentStepIdx + 1].key);
  };

  const handleBack = () => {
    if (currentStepIdx > 0) setStep(STEPS[currentStepIdx - 1].key);
    else navigate("/");
  };

  // Compute tier pricing for Good/Better/Best
  const tierPricing = useMemo(() => {
    // Good = Basic package + returns + condition surcharges
    const goodInput: OnsiteInput = {
      mode: "onsite", supplyVents, standardReturns, largeReturns,
      condition, packageId: "basic", addOnIds: [], surchargeIds: selectedSurcharges, numSystems,
    };
    // Better = Standard package + returns + condition surcharges
    const betterInput: OnsiteInput = {
      mode: "onsite", supplyVents, standardReturns, largeReturns,
      condition, packageId: "standard", addOnIds: selectedAddOns, surchargeIds: selectedSurcharges, numSystems,
    };
    // Best = Premium package + returns + all add-ons + condition surcharges
    const bestInput: OnsiteInput = {
      mode: "onsite", supplyVents, standardReturns, largeReturns,
      condition, packageId: "premium", addOnIds: selectedAddOns, surchargeIds: selectedSurcharges, numSystems,
    };
    return {
      good: calculateOnsitePricing(goodInput),
      better: calculateOnsitePricing(betterInput),
      best: calculateOnsitePricing(bestInput),
    };
  }, [supplyVents, standardReturns, largeReturns, condition, selectedAddOns, selectedSurcharges, numSystems]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const goodTier = { tier: "good" as const, label: "Basic", basePrice: 695, price: tierPricing.good.total, modifiers: [], includes: PACKAGES.find(p => p.id === "basic")!.includes.slice(), recommended: false };
      const betterTier = { tier: "better" as const, label: "Standard", basePrice: 1195, price: tierPricing.better.total, modifiers: [], includes: PACKAGES.find(p => p.id === "standard")!.includes.slice(), recommended: true };
      const bestTier = { tier: "best" as const, label: "Premium", basePrice: 1795, price: tierPricing.best.total, modifiers: [], includes: PACKAGES.find(p => p.id === "premium")!.includes.slice(), recommended: false };

      const result = await saveMutation.mutateAsync({
        customerName: customerName || undefined,
        customerAddress: customerAddress || undefined,
        customerPhone: customerPhone || undefined,
        customerEmail: customerEmail || undefined,
        squareFootage: mode === "remote" ? squareFootage : supplyVents * 175,
        numSystems: mode === "onsite" ? numSystems : remoteSystems,
        numStories: 1,
        numBedrooms: 3,
        postMoldRemediation: condition === "mold",
        pets: condition === "heavy",
        recentRenovation: false,
        smokerHousehold: false,
        neverBeenCleaned: false,
        onsiteInspection: mode === "onsite",
        hasPhotos: false,
        goodTier,
        betterTier,
        bestTier,
        selectedTier: "better",
        customerPrice: mode === "onsite" ? tierPricing.better.total : remoteResult.priceRange.high,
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
            <span className="font-bold text-sm">Duct Cleaning Estimate</span>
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
        {/* ── Step 1: Mode Selection ── */}
        {step === "mode" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#2B5797] flex items-center gap-2">
              <Wind className="h-5 w-5" /> Estimation Mode
            </h2>
            <p className="text-sm text-muted-foreground">Choose how you're building this estimate.</p>

            <div className="grid grid-cols-1 gap-3">
              <button
                className={`p-5 rounded-xl border-2 text-left transition-all ${
                  mode === "onsite"
                    ? "border-[#2B5797] bg-[#E8EFF7] shadow-md"
                    : "border-gray-200 hover:border-gray-300 hover:shadow-sm"
                }`}
                onClick={() => { setMode("onsite"); handleNext(); }}
              >
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${mode === "onsite" ? "bg-[#2B5797] text-white" : "bg-gray-100 text-gray-500"}`}>
                    <ClipboardCheck className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">Onsite Inspection</span>
                      <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-medium">Exact Price</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      You're at the house. Count vents, assess condition, pick a package and add-ons. Produces an exact estimate with line items.
                    </p>
                  </div>
                </div>
              </button>

              <button
                className={`p-5 rounded-xl border-2 text-left transition-all ${
                  mode === "remote"
                    ? "border-amber-400 bg-amber-50 shadow-md"
                    : "border-gray-200 hover:border-gray-300 hover:shadow-sm"
                }`}
                onClick={() => { setMode("remote"); handleNext(); }}
              >
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${mode === "remote" ? "bg-amber-500 text-white" : "bg-gray-100 text-gray-500"}`}>
                    <Phone className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">Remote Estimate</span>
                      <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-medium">Price Range</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Phone call from the office. Collect sqft and system count to give the customer a ballpark before rolling a truck.
                    </p>
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* ── Step 2: Customer Info ── */}
        {step === "customer" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#2B5797] flex items-center gap-2">
              <User className="h-5 w-5" /> Customer Information
            </h2>

            <Card className="border-orange-200 bg-orange-50/50">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold text-[8px]">H</span>
                  </div>
                  <p className="text-sm font-semibold text-foreground">Search Housecall Pro</p>
                  <span className="text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-medium">Recommended</span>
                </div>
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

        {/* ── Step 3: Details (Onsite) ── */}
        {step === "details" && mode === "onsite" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#2B5797] flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5" /> Onsite Details
            </h2>

            {/* Vent Counts */}
            <Card>
              <CardContent className="p-4 space-y-4">
                <h3 className="text-sm font-bold text-[#2B5797] flex items-center gap-2">
                  <Wind className="h-4 w-4" /> Vent Count
                </h3>
                <NumberStepper label="Supply Vents" value={supplyVents} onChange={setSupplyVents} min={1} max={50} />
                <NumberStepper label="Standard Returns" value={standardReturns} onChange={setStandardReturns} min={0} max={10} />
                <NumberStepper label="Large/Main Returns" value={largeReturns} onChange={setLargeReturns} min={0} max={5} />
                <NumberStepper label="HVAC Systems" value={numSystems} onChange={setNumSystems} min={1} max={4} />
              </CardContent>
            </Card>

            {/* Condition */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-3 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" /> Duct Condition
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {CONDITIONS.map(c => (
                    <button
                      key={c.value}
                      className={`p-3 rounded-lg border-2 text-center transition-all ${
                        condition === c.value ? c.color + " shadow-sm" : "border-gray-200 hover:border-gray-300"
                      }`}
                      onClick={() => setCondition(c.value)}
                    >
                      <span className="text-xs font-bold block">{c.label}</span>
                      <span className="text-[10px] text-muted-foreground">{c.desc}</span>
                    </button>
                  ))}
                </div>
                {condition === "mold" && (
                  <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0 mt-0.5" />
                    <p className="text-[11px] text-red-700">Mold protocol surcharge ($350) will be auto-added. Containment and specialized cleaning required.</p>
                  </div>
                )}
                {condition === "heavy" && (
                  <div className="mt-2 p-2 bg-orange-50 border border-orange-200 rounded-lg flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-orange-500 flex-shrink-0 mt-0.5" />
                    <p className="text-[11px] text-orange-700">Heavy contamination surcharge ($150) will be auto-added.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Package Selection */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-3 flex items-center gap-2">
                  <Package className="h-4 w-4" /> Package Selection
                </h3>

                {/* À la carte option */}
                <button
                  className={`w-full p-3 rounded-lg border-2 text-left mb-3 transition-all ${
                    selectedPackage === null ? "border-[#2B5797] bg-[#E8EFF7]" : "border-gray-200 hover:border-gray-300"
                  }`}
                  onClick={() => setSelectedPackage(null)}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-bold">À La Carte</span>
                      <p className="text-[10px] text-muted-foreground">Build a custom estimate from individual items</p>
                    </div>
                    {selectedPackage === null && <Check className="h-5 w-5 text-[#2B5797]" />}
                  </div>
                </button>

                <div className="space-y-2">
                  {PACKAGES.map(pkg => (
                    <button
                      key={pkg.id}
                      className={`w-full p-4 rounded-lg border-2 text-left transition-all ${
                        selectedPackage === pkg.id
                          ? "border-[#2B5797] bg-[#E8EFF7] shadow-sm"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                      onClick={() => setSelectedPackage(pkg.id)}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold">{pkg.name}</span>
                          {"recommended" in pkg && pkg.recommended && (
                            <span className="text-[10px] bg-[#2B5797] text-white px-1.5 py-0.5 rounded-full font-bold flex items-center gap-0.5">
                              <img src={LARRY_AVATAR} alt="Larry" className="w-2.5 h-2.5 rounded-full object-cover" /> {pkg.badge}
                            </span>
                          )}
                          {(!("recommended" in pkg) || !pkg.recommended) && pkg.badge && (
                            <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-medium">{pkg.badge}</span>
                          )}
                        </div>
                        <span className="text-lg font-black text-[#2B5797]">${pkg.price.toLocaleString()}</span>
                      </div>
                      <div className="space-y-1">
                        {pkg.includes.map((item, i) => (
                          <div key={i} className="flex items-start gap-1.5 text-[10px] text-gray-600">
                            <Check className="h-3 w-3 text-green-500 flex-shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                      {selectedPackage === pkg.id && (
                        <div className="mt-2 flex items-center justify-center gap-1 text-xs font-bold text-[#2B5797]">
                          <Check className="h-4 w-4" /> Selected
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Add-Ons */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-3 flex items-center gap-2">
                  <Star className="h-4 w-4" /> Add-Ons
                </h3>
                <div className="space-y-2">
                  {ADD_ONS.map(addOn => {
                    const isSelected = selectedAddOns.includes(addOn.id);
                    // Disable if already included in package
                    const isInPackage = selectedPackage === "standard" && addOn.id === "antimicrobial"
                      || selectedPackage === "premium" && ["antimicrobial", "blower_deep_clean", "evap_coil"].includes(addOn.id);
                    return (
                      <label
                        key={addOn.id}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          isInPackage ? "border-green-200 bg-green-50 opacity-70" :
                          isSelected ? "border-[#2B5797] bg-[#E8EFF7]" : "border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        <Checkbox
                          checked={isSelected || isInPackage}
                          onCheckedChange={() => !isInPackage && toggleAddOn(addOn.id)}
                          disabled={isInPackage}
                          className="mt-0.5"
                        />
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold">{addOn.name}</span>
                            <span className="text-xs font-bold text-[#2B5797]">
                              {isInPackage ? "Included" : `$${addOn.price}`}
                              {addOn.unit === "Per System" && !isInPackage && numSystems > 1 && (
                                <span className="text-[10px] text-muted-foreground ml-1">× {numSystems}</span>
                              )}
                            </span>
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{addOn.description}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Surcharges */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-3 flex items-center gap-2">
                  <Wrench className="h-4 w-4" /> Surcharges
                </h3>
                <div className="space-y-2">
                  {SURCHARGES.map(surcharge => {
                    const isSelected = selectedSurcharges.includes(surcharge.id);
                    const isAutoAdded = (surcharge.id === "heavy_contamination" && condition === "heavy")
                      || (surcharge.id === "mold_protocol" && condition === "mold");
                    return (
                      <label
                        key={surcharge.id}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          isAutoAdded ? "border-amber-200 bg-amber-50" :
                          isSelected ? "border-[#2B5797] bg-[#E8EFF7]" : "border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        <Checkbox
                          checked={isSelected || isAutoAdded}
                          onCheckedChange={() => !isAutoAdded && toggleSurcharge(surcharge.id)}
                          disabled={isAutoAdded}
                          className="mt-0.5"
                        />
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold">{surcharge.name}</span>
                            <span className="text-xs font-bold text-[#2B5797]">
                              {isAutoAdded ? "Auto-added" : `$${surcharge.price}`}
                            </span>
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{surcharge.description}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── Step 3: Details (Remote) ── */}
        {step === "details" && mode === "remote" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#2B5797] flex items-center gap-2">
              <Phone className="h-5 w-5" /> Remote Estimate Details
            </h2>
            <p className="text-sm text-muted-foreground">Collect basic info from the phone call to give a ballpark range.</p>

            <Card>
              <CardContent className="p-4 space-y-4">
                <div>
                  <Label className="text-xs font-medium">Home Square Footage *</Label>
                  <Input
                    type="number"
                    value={squareFootage}
                    onChange={e => { const v = parseInt(e.target.value, 10); setSquareFootage(isNaN(v) ? 0 : v); }}
                    className="mt-1"
                    min={500}
                    max={10000}
                    placeholder="2000"
                  />
                  <p className="text-[10px] text-muted-foreground mt-1">Used to estimate vent count (1 vent per 150-200 sq ft)</p>
                </div>

                <div>
                  <Label className="text-xs font-medium">Number of HVAC Systems *</Label>
                  <Select value={String(remoteSystems)} onValueChange={v => setRemoteSystems(Number(v))}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 System</SelectItem>
                      <SelectItem value="2">2 Systems</SelectItem>
                      <SelectItem value="3">3 Systems</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs font-medium">Duct Type (if known)</Label>
                  <Select value={ductType} onValueChange={v => setDuctType(v as any)}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unknown">Don't Know</SelectItem>
                      <SelectItem value="flex">Flex Duct</SelectItem>
                      <SelectItem value="hard_pipe">Hard Pipe / Metal</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[10px] text-muted-foreground mt-1">Metal ductwork adds a $100 surcharge</p>
                </div>
              </CardContent>
            </Card>

            {/* Quick Preview */}
            <Card className="border-amber-200 bg-amber-50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Info className="h-4 w-4 text-amber-600" />
                  <span className="text-sm font-bold text-amber-800">Quick Preview</span>
                </div>
                <p className="text-xs text-amber-700">
                  Estimated {remoteResult.estimatedVents.low}-{remoteResult.estimatedVents.high} vents
                  → <strong>${remoteResult.priceRange.low.toLocaleString()} - ${remoteResult.priceRange.high.toLocaleString()}</strong>
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── Step 4: Review (Onsite) ── */}
        {step === "review" && mode === "onsite" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#2B5797] flex items-center gap-2">
              <DollarSign className="h-5 w-5" /> Estimate Summary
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
                    <p>{supplyVents} supply + {standardReturns + largeReturns} return vents</p>
                    <p>{numSystems} system{numSystems > 1 ? "s" : ""} · {condition} condition</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Line Items */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-3">Line Items</h3>
                <div className="space-y-2">
                  {onsiteResult.lineItems.map((item, i) => (
                    <div key={i} className={`flex items-start justify-between py-2 ${i > 0 ? "border-t border-gray-100" : ""}`}>
                      <div className="flex-1">
                        <span className="text-xs font-medium">{item.name}</span>
                        {item.quantity > 1 && (
                          <span className="text-[10px] text-muted-foreground ml-1">× {item.quantity} @ ${item.unitPrice}</span>
                        )}
                        {item.description && <p className="text-[10px] text-muted-foreground">{item.description}</p>}
                      </div>
                      <span className="text-xs font-bold text-right ml-3">${item.total.toLocaleString()}</span>
                    </div>
                  ))}
                </div>

                {/* Total */}
                <div className="mt-4 pt-3 border-t-2 border-[#2B5797] flex items-center justify-between">
                  <span className="text-sm font-bold">Total</span>
                  <span className="text-2xl font-black text-[#2B5797]">${onsiteResult.total.toLocaleString()}</span>
                </div>
              </CardContent>
            </Card>

            {/* Good / Better / Best Tier Comparison */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-3">Pricing Tiers</h3>
                <div className="space-y-3">
                  {[
                    { key: "good", label: "Good", sub: "Basic Clean", price: tierPricing.good.total, color: "border-emerald-300 bg-emerald-50", badge: "bg-emerald-100 text-emerald-800" },
                    { key: "better", label: "Better", sub: "Standard Package", price: tierPricing.better.total, color: "border-blue-300 bg-blue-50", badge: "bg-blue-100 text-blue-800", rec: true },
                    { key: "best", label: "Best", sub: "Premium IAQ", price: tierPricing.best.total, color: "border-amber-300 bg-amber-50", badge: "bg-amber-100 text-amber-800" },
                  ].map(t => (
                    <div key={t.key} className={`p-3 rounded-lg border-2 ${t.color} flex items-center justify-between`}>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${t.badge}`}>{t.label}</span>
                        <span className="text-xs font-medium text-gray-700">{t.sub}</span>
                        {t.rec && (
                          <span className="text-[9px] bg-[#2B5797] text-white px-1.5 py-0.5 rounded-full font-bold flex items-center gap-0.5">
                            <img src={LARRY_AVATAR} alt="Larry" className="w-2.5 h-2.5 rounded-full object-cover" /> REC
                          </span>
                        )}
                      </div>
                      <span className="text-lg font-black text-[#2B5797]">${t.price.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Save Button */}
            <Button
              className="w-full bg-[#2B5797] hover:bg-[#1e3f6e] text-white h-12 text-base font-bold"
              disabled={saving}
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

        {/* ── Step 4: Review (Remote) ── */}
        {step === "review" && mode === "remote" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#2B5797] flex items-center gap-2">
              <DollarSign className="h-5 w-5" /> Price Range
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
                    <p>{squareFootage.toLocaleString()} sq ft</p>
                    <p>{remoteSystems} system{remoteSystems > 1 ? "s" : ""} · {ductType === "unknown" ? "Unknown duct" : ductType === "flex" ? "Flex duct" : "Metal duct"}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Price Range Card */}
            <Card className="border-[#2B5797] bg-gradient-to-br from-[#E8EFF7] to-white">
              <CardContent className="p-6 text-center">
                <p className="text-sm text-muted-foreground mb-2">Estimated Price Range</p>
                <div className="flex items-center justify-center gap-3">
                  <span className="text-3xl font-black text-[#2B5797]">${remoteResult.priceRange.low.toLocaleString()}</span>
                  <span className="text-lg text-muted-foreground">—</span>
                  <span className="text-3xl font-black text-[#2B5797]">${remoteResult.priceRange.high.toLocaleString()}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Based on {remoteResult.estimatedVents.low}-{remoteResult.estimatedVents.high} estimated vents
                </p>
              </CardContent>
            </Card>

            {/* Breakdown */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-3">Breakdown</h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Base cleaning (low)</span>
                    <span className="font-medium">${remoteResult.breakdown.baseLow.toLocaleString()}{remoteSystems > 1 ? ` × ${remoteSystems}` : ""}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Base cleaning (high)</span>
                    <span className="font-medium">${remoteResult.breakdown.baseHigh.toLocaleString()}{remoteSystems > 1 ? ` × ${remoteSystems}` : ""}</span>
                  </div>
                  {remoteResult.breakdown.typicalAddOns > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Antimicrobial fogging (typical)</span>
                      <span className="font-medium">${remoteResult.breakdown.typicalAddOns.toLocaleString()}</span>
                    </div>
                  )}
                  {remoteResult.breakdown.metalSurcharge > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Metal ductwork surcharge</span>
                      <span className="font-medium">${remoteResult.breakdown.metalSurcharge.toLocaleString()}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Assumptions */}
            <Card className="border-amber-200 bg-amber-50">
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-amber-800 mb-2 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" /> Assumptions & Notes
                </h3>
                <ul className="space-y-1">
                  {remoteResult.assumptions.map((a, i) => (
                    <li key={i} className="text-[11px] text-amber-700 flex items-start gap-1.5">
                      <span className="text-amber-400 mt-0.5">•</span>
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Save Button */}
            <Button
              className="w-full bg-[#2B5797] hover:bg-[#1e3f6e] text-white h-12 text-base font-bold"
              disabled={saving}
              onClick={handleSave}
            >
              {saving ? (
                <><Loader2 className="h-5 w-5 animate-spin mr-2" /> Saving...</>
              ) : (
                <><Check className="h-5 w-5 mr-2" /> Save Remote Estimate</>
              )}
            </Button>
          </div>
        )}

        {/* Spacer so sticky nav doesn't cover content */}
        {step !== "review" && step !== "mode" && <div className="h-20" />}
      </main>

      {/* Sticky bottom navigation — visible on customer and details steps */}
      {step !== "review" && step !== "mode" && (
        <div className="sticky bottom-0 z-40 bg-white border-t shadow-lg px-4 py-3 flex gap-3">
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

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>
    </div>
  );
}
