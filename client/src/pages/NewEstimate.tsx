import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useState, useCallback, useMemo, useRef } from "react";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, Camera, Loader2, User, Wrench, BarChart3, Check,
  Leaf, DollarSign, Star, CreditCard, ImagePlus, FileText, X
} from "lucide-react";
import {
  INSTALL_TYPES, SURCHARGES, SYSTEM_TYPES, TONNAGE_OPTIONS,
  calculatePricing, calculateMonthlyPayment,
  type PricebookItem, type EstimateOption,
} from "../../../shared/pricing";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-master_73be364d.svg";

type Step = "customer" | "dataplate" | "equipment" | "install" | "review";
const STEPS: { key: Step; label: string; icon: React.ReactNode }[] = [
  { key: "customer", label: "Customer", icon: <User className="h-4 w-4" /> },
  { key: "dataplate", label: "Data Plate", icon: <Camera className="h-4 w-4" /> },
  { key: "equipment", label: "Equipment", icon: <Wrench className="h-4 w-4" /> },
  { key: "install", label: "Install", icon: <Wrench className="h-4 w-4" /> },
  { key: "review", label: "Review", icon: <BarChart3 className="h-4 w-4" /> },
];

export default function NewEstimate() {
  const [, navigate] = useLocation();

  const [step, setStep] = useState<Step>("customer");
  const [saving, setSaving] = useState(false);

  // Customer info
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [analyzingCustomer, setAnalyzingCustomer] = useState(false);
  const [customerPhotoPreview, setCustomerPhotoPreview] = useState<string | null>(null);

  // Data plate
  const [analyzing, setAnalyzing] = useState(false);
  const [dataPlatePreview, setDataPlatePreview] = useState<string | null>(null);
  const [existingBrand, setExistingBrand] = useState("");
  const [existingModel, setExistingModel] = useState("");
  const [existingSerial, setExistingSerial] = useState("");
  const [existingTonnage, setExistingTonnage] = useState("");
  const [existingRefrigerant, setExistingRefrigerant] = useState("");
  const [existingAge, setExistingAge] = useState("");

  // Equipment selection
  const [systemType, setSystemType] = useState("");
  const [tonnage, setTonnage] = useState<number>(0);

  // Install details
  const [installType, setInstallType] = useState("");
  const [selectedSurcharges, setSelectedSurcharges] = useState<string[]>([]);
  const [additionalLaborHours, setAdditionalLaborHours] = useState(0);
  const [flexRunCount, setFlexRunCount] = useState(1);
  const [additionalMiniSplitHeads, setAdditionalMiniSplitHeads] = useState(0);

  // Selected option for saving
  const [selectedOption, setSelectedOption] = useState<"good" | "better" | "best">("better");

  // File input refs — separate refs for camera vs gallery
  const customerCameraRef = useRef<HTMLInputElement>(null);
  const customerGalleryRef = useRef<HTMLInputElement>(null);
  const dataplateCameraRef = useRef<HTMLInputElement>(null);
  const dataplateGalleryRef = useRef<HTMLInputElement>(null);

  // Queries
  const { data: equipmentData, isLoading: equipLoading } = trpc.pricebook.getEquipment.useQuery(
    { systemType, tonnage },
    { enabled: !!systemType && tonnage > 0 }
  );

  const { data: availableTonnages } = trpc.pricebook.getAvailableTonnages.useQuery(
    { systemType },
    { enabled: !!systemType }
  );

  const customerPhotoMutation = trpc.customerPhoto.analyze.useMutation();
  const analyzeMutation = trpc.dataPlate.analyze.useMutation();
  const createMutation = trpc.estimates.create.useMutation();

  // Handle customer info photo upload
  const handleCustomerPhotoUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset input so same file can be re-selected
    e.target.value = "";

    setAnalyzingCustomer(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        setCustomerPhotoPreview(base64);
        try {
          const result = await customerPhotoMutation.mutateAsync({ imageBase64: base64 });
          let filled = 0;
          if (result.name) { setCustomerName(result.name); filled++; }
          if (result.address) { setCustomerAddress(result.address); filled++; }
          if (result.phone) { setCustomerPhone(result.phone); filled++; }
          if (result.email) { setCustomerEmail(result.email); filled++; }
          if (filled > 0) {
            toast.success(`Extracted ${filled} field${filled > 1 ? "s" : ""} from photo!`);
          } else {
            toast.warning("Couldn't extract info — please fill in manually.");
          }
        } catch {
          toast.error("Failed to analyze photo. Please fill in manually.");
        }
        setAnalyzingCustomer(false);
      };
      reader.readAsDataURL(file);
    } catch {
      setAnalyzingCustomer(false);
      toast.error("Failed to read image file.");
    }
  }, [customerPhotoMutation]);

  // Handle data plate photo upload
  const handleDataPlateUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    setAnalyzing(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        setDataPlatePreview(base64);
        try {
          const result = await analyzeMutation.mutateAsync({ imageBase64: base64 });
          if (result.brand) setExistingBrand(result.brand);
          if (result.modelNumber) setExistingModel(result.modelNumber);
          if (result.serialNumber) setExistingSerial(result.serialNumber);
          if (result.tonnage) setExistingTonnage(result.tonnage);
          if (result.refrigerantType) setExistingRefrigerant(result.refrigerantType);
          if (result.approximateAge) setExistingAge(result.approximateAge);
          toast.success("Data plate analyzed successfully!");
        } catch {
          toast.error("Failed to analyze data plate. Please fill in manually.");
        }
        setAnalyzing(false);
      };
      reader.readAsDataURL(file);
    } catch {
      setAnalyzing(false);
      toast.error("Failed to read image file.");
    }
  }, [analyzeMutation]);

  // Calculate pricing for all three options
  const options = useMemo(() => {
    if (!equipmentData || !installType) return null;

    const calcOption = (item: PricebookItem | null, label: string, tierClass: string): EstimateOption | null => {
      if (!item) return null;
      const pricing = calculatePricing(item, installType, selectedSurcharges, additionalLaborHours, flexRunCount, additionalMiniSplitHeads);
      return { tierClass, label, equipment: item, pricing, is25cEligible: item.is25cEligible };
    };

    return {
      good: calcOption(equipmentData.good, "Good", "entry"),
      better: calcOption(equipmentData.better, "Better", "mid"),
      best: calcOption(equipmentData.best, "Best", "premium"),
    };
  }, [equipmentData, installType, selectedSurcharges, additionalLaborHours, flexRunCount, additionalMiniSplitHeads]);

  // Save estimate
  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const selectedOpt = options?.[selectedOption];
      const estimate = await createMutation.mutateAsync({
        customerName, customerAddress, customerPhone, customerEmail,
        existingBrand, existingModel, existingSerial, existingTonnage, existingRefrigerant, existingAge,
        systemType, tonnage: String(tonnage),
        installType,
        addOns: selectedSurcharges,
        additionalLaborHours,
        weekendInstall: selectedSurcharges.includes("weekend_saturday") ? "saturday" : selectedSurcharges.includes("weekend_sunday") ? "sunday" : "none",
        selectedOption,
        goodOption: options?.good || null,
        betterOption: options?.better || null,
        bestOption: options?.best || null,
        equipmentCost: selectedOpt?.pricing.equipmentCost || 0,
        taxAmount: selectedOpt?.pricing.taxAmount || 0,
        laborCost: selectedOpt?.pricing.laborCost || 0,
        surcharges: selectedOpt?.pricing.surcharges || 0,
        additionalLabor: selectedOpt?.pricing.additionalLabor || 0,
        totalCost: selectedOpt?.pricing.totalCost || 0,
        customerPrice: selectedOpt?.pricing.customerPrice || 0,
      });
      toast.success("Estimate saved!");
      navigate(`/estimate/${estimate.shareId}`);
    } catch {
      toast.error("Failed to save estimate");
    }
    setSaving(false);
  }, [customerName, customerAddress, customerPhone, customerEmail, existingBrand, existingModel, existingSerial, existingTonnage, existingRefrigerant, existingAge, systemType, tonnage, installType, selectedSurcharges, additionalLaborHours, selectedOption, options, createMutation, navigate]);

  const stepIndex = STEPS.findIndex(s => s.key === step);
  const canGoNext = () => {
    if (step === "customer") return true;
    if (step === "dataplate") return true;
    if (step === "equipment") return !!systemType && tonnage > 0;
    if (step === "install") return !!installType;
    return true;
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50">
        <div className="container flex items-center gap-3 py-3">
          <button onClick={() => navigate("/")} className="p-1 hover:bg-white/10 rounded">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <img src={LOGO_URL} alt="Polar Air" className="h-7 w-auto brightness-0 invert" />
          <span className="font-semibold text-sm">New Estimate</span>
        </div>
      </header>

      {/* Step Indicator */}
      <div className="bg-white border-b sticky top-[52px] z-40">
        <div className="container py-2">
          <div className="flex items-center gap-1 overflow-x-auto">
            {STEPS.map((s, i) => (
              <button
                key={s.key}
                onClick={() => setStep(s.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  step === s.key
                    ? "bg-[#2B5797] text-white"
                    : i < stepIndex
                    ? "bg-green-100 text-green-700"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {i < stepIndex ? <Check className="h-3 w-3" /> : s.icon}
                <span className="hidden sm:inline">{s.label}</span>
                <span className="sm:hidden">{i + 1}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <main className="container py-4 flex-1">

        {/* ── Step 1: Customer Info ── */}
        {step === "customer" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Customer Information</h2>
            <p className="text-sm text-muted-foreground">Scan a work order or invoice to auto-fill, or enter manually below.</p>

            {/* Photo scan card */}
            <Card className="border-dashed border-2 border-[#4472C4]/40 bg-[#E8EFF7]/30">
              <CardContent className="p-4">
                {analyzingCustomer ? (
                  <div className="flex flex-col items-center py-4">
                    <Loader2 className="h-8 w-8 text-[#4472C4] animate-spin mb-2" />
                    <span className="text-sm font-medium text-[#2B5797]">Extracting customer info...</span>
                  </div>
                ) : customerPhotoPreview ? (
                  <div className="space-y-3">
                    <div className="relative">
                      <img src={customerPhotoPreview} alt="Customer document" className="w-full max-h-40 object-cover rounded-lg" />
                      <button
                        onClick={() => setCustomerPhotoPreview(null)}
                        className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-0.5"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-center text-muted-foreground">Fields filled above — edit as needed</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-1">
                      <ImagePlus className="h-5 w-5 text-[#2B5797]" />
                      <span className="text-sm font-semibold text-[#2B5797]">Scan Document</span>
                    </div>
                    <p className="text-xs text-muted-foreground">Take a photo or upload a work order, invoice, or service ticket</p>
                    <div className="grid grid-cols-2 gap-2">
                      {/* Hidden file inputs — NO capture attribute so both options appear on mobile */}
                      <input
                        ref={customerCameraRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={handleCustomerPhotoUpload}
                      />
                      <input
                        ref={customerGalleryRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleCustomerPhotoUpload}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2 border-[#4472C4] text-[#2B5797]"
                        onClick={() => customerCameraRef.current?.click()}
                      >
                        <Camera className="h-4 w-4" />
                        Camera
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2 border-[#4472C4] text-[#2B5797]"
                        onClick={() => customerGalleryRef.current?.click()}
                      >
                        <ImagePlus className="h-4 w-4" />
                        Gallery
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Manual entry fields */}
            <div className="space-y-3">
              <div>
                <Label htmlFor="name">Customer Name</Label>
                <Input id="name" placeholder="John Smith" value={customerName} onChange={e => setCustomerName(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="address">Address</Label>
                <Input id="address" placeholder="123 Main St, Phoenix, AZ 85001" value={customerAddress} onChange={e => setCustomerAddress(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" placeholder="(480) 555-0123" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" placeholder="john@email.com" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Step 2: Data Plate ── */}
        {step === "dataplate" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Existing System</h2>
            <p className="text-sm text-muted-foreground">Upload a photo of the data plate for AI-powered extraction, or fill in manually.</p>

            <Card className="border-dashed border-2 border-[#4472C4]/30 bg-[#E8EFF7]/30">
              <CardContent className="p-4">
                {analyzing ? (
                  <div className="flex flex-col items-center py-4">
                    <Loader2 className="h-8 w-8 text-[#4472C4] animate-spin mb-2" />
                    <span className="text-sm font-medium text-[#2B5797]">Analyzing data plate...</span>
                  </div>
                ) : dataPlatePreview ? (
                  <div className="space-y-3">
                    <div className="relative">
                      <img src={dataPlatePreview} alt="Data plate" className="w-full max-h-40 object-cover rounded-lg" />
                      <button
                        onClick={() => setDataPlatePreview(null)}
                        className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-0.5"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-center text-muted-foreground">Fields filled below — edit as needed</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Camera className="h-5 w-5 text-[#2B5797]" />
                      <span className="text-sm font-semibold text-[#2B5797]">Scan Data Plate</span>
                    </div>
                    <p className="text-xs text-muted-foreground">AI will extract brand, model, tonnage, refrigerant, and age</p>
                    <div className="grid grid-cols-2 gap-2">
                      {/* Separate inputs: one with capture for camera, one without for gallery */}
                      <input
                        ref={dataplateCameraRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={handleDataPlateUpload}
                      />
                      <input
                        ref={dataplateGalleryRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleDataPlateUpload}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2 border-[#4472C4] text-[#2B5797]"
                        onClick={() => dataplateCameraRef.current?.click()}
                      >
                        <Camera className="h-4 w-4" />
                        Camera
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2 border-[#4472C4] text-[#2B5797]"
                        onClick={() => dataplateGalleryRef.current?.click()}
                      >
                        <ImagePlus className="h-4 w-4" />
                        Gallery
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Brand</Label>
                  <Input placeholder="Carrier, Trane..." value={existingBrand} onChange={e => setExistingBrand(e.target.value)} />
                </div>
                <div>
                  <Label>Model #</Label>
                  <Input placeholder="Model number" value={existingModel} onChange={e => setExistingModel(e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Serial #</Label>
                  <Input placeholder="Serial number" value={existingSerial} onChange={e => setExistingSerial(e.target.value)} />
                </div>
                <div>
                  <Label>Tonnage</Label>
                  <Input placeholder="3.0" value={existingTonnage} onChange={e => setExistingTonnage(e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Refrigerant</Label>
                  <Input placeholder="R-410A" value={existingRefrigerant} onChange={e => setExistingRefrigerant(e.target.value)} />
                </div>
                <div>
                  <Label>Approx. Age</Label>
                  <Input placeholder="~15 years" value={existingAge} onChange={e => setExistingAge(e.target.value)} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Step 3: Equipment Selection ── */}
        {step === "equipment" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Select Equipment</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>System Type</Label>
                <Select value={systemType} onValueChange={(v) => { setSystemType(v); setTonnage(0); }}>
                  <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                  <SelectContent>
                    {SYSTEM_TYPES.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Tonnage</Label>
                <Select value={tonnage > 0 ? String(tonnage) : ""} onValueChange={v => setTonnage(Number(v))}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {(availableTonnages || TONNAGE_OPTIONS).map(t => (
                      <SelectItem key={t} value={String(t)}>{t} Ton</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {equipLoading && systemType && tonnage > 0 && (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            )}

            {equipmentData && !equipLoading && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Available options for {systemType} {tonnage}T:</p>
                {!equipmentData.good && !equipmentData.better && !equipmentData.best ? (
                  <Card className="border-amber-200 bg-amber-50">
                    <CardContent className="p-4 text-center text-sm text-amber-700">
                      No equipment found for this combination. Try a different tonnage or system type.
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-3">
                    {equipmentData.good && (
                      <EquipmentCard item={equipmentData.good} tier="Good" tierColor="bg-gray-100 text-gray-700" />
                    )}
                    {equipmentData.better && (
                      <EquipmentCard item={equipmentData.better} tier="Better" tierColor="bg-[#E8EFF7] text-[#2B5797]" popular />
                    )}
                    {equipmentData.best && (
                      <EquipmentCard item={equipmentData.best} tier="Best" tierColor="bg-amber-50 text-amber-700" />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Step 4: Installation Details ── */}
        {step === "install" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Installation Details</h2>

            <div>
              <Label>Install Type</Label>
              <Select value={installType} onValueChange={setInstallType}>
                <SelectTrigger><SelectValue placeholder="Select install type" /></SelectTrigger>
                <SelectContent>
                  {INSTALL_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {installType === "mini_split_install" && (
              <div>
                <Label>Additional Mini Split Heads</Label>
                <Input
                  type="number" min={0} max={10}
                  value={additionalMiniSplitHeads}
                  onChange={e => setAdditionalMiniSplitHeads(Number(e.target.value))}
                />
                <p className="text-xs text-muted-foreground mt-1">$550 per additional head</p>
              </div>
            )}

            <div>
              <Label className="mb-2 block">Add-Ons &amp; Surcharges</Label>
              <div className="space-y-2">
                {Object.entries(SURCHARGES).map(([key, val]) => (
                  <label key={key} className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors cursor-pointer">
                    <Checkbox
                      checked={selectedSurcharges.includes(key)}
                      onCheckedChange={(checked) => {
                        setSelectedSurcharges(prev =>
                          checked ? [...prev, key] : prev.filter(s => s !== key)
                        );
                      }}
                    />
                    <div className="flex-1">
                      <span className="text-sm font-medium">{val.label}</span>
                    </div>
                    <span className="text-sm font-semibold text-[#2B5797]">${val.cost}</span>
                  </label>
                ))}
              </div>
            </div>

            {selectedSurcharges.includes("flex_run") && (
              <div>
                <Label>Number of Flex Runs</Label>
                <Input
                  type="number" min={1} max={20}
                  value={flexRunCount}
                  onChange={e => setFlexRunCount(Number(e.target.value))}
                />
              </div>
            )}

            <div>
              <Label>Additional Labor Hours</Label>
              <Input
                type="number" min={0} max={40} step={0.5}
                value={additionalLaborHours}
                onChange={e => setAdditionalLaborHours(Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground mt-1">$125/hr beyond standard install</p>
            </div>
          </div>
        )}

        {/* ── Step 5: Review — Good/Better/Best ── */}
        {step === "review" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Good / Better / Best</h2>

            {!options ? (
              <Card className="border-amber-200 bg-amber-50">
                <CardContent className="p-4 text-center text-sm text-amber-700">
                  Please complete equipment selection and installation details first.
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="grid gap-3">
                  {options.good && (
                    <PricingCard
                      option={options.good}
                      label="Good"
                      selected={selectedOption === "good"}
                      onSelect={() => setSelectedOption("good")}
                    />
                  )}
                  {options.better && (
                    <PricingCard
                      option={options.better}
                      label="Better"
                      popular
                      selected={selectedOption === "better"}
                      onSelect={() => setSelectedOption("better")}
                    />
                  )}
                  {options.best && (
                    <PricingCard
                      option={options.best}
                      label="Best"
                      selected={selectedOption === "best"}
                      onSelect={() => setSelectedOption("best")}
                    />
                  )}
                </div>

                {/* Financing CTA */}
                <Card className="bg-gradient-to-r from-[#2B5797] to-[#4472C4] text-white">
                  <CardContent className="p-4 flex items-center gap-3">
                    <CreditCard className="h-8 w-8 flex-shrink-0" />
                    <div className="flex-1">
                      <h3 className="font-semibold text-sm">Flexible Financing Available</h3>
                      <p className="text-xs text-blue-100">Make your new system affordable with monthly payments.</p>
                    </div>
                    <Button variant="outline" size="sm" className="border-white text-white hover:bg-white/20 bg-transparent whitespace-nowrap" onClick={() => toast.info("Financing link coming soon!")}>
                      Explore Options
                    </Button>
                  </CardContent>
                </Card>

                {/* Save Button */}
                <Button
                  className="w-full bg-[#2B5797] hover:bg-[#1e3f6e] h-12 text-base font-semibold gap-2"
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
                  Save Estimate
                </Button>
              </>
            )}
          </div>
        )}
      </main>

      {/* Bottom Nav */}
      <div className="sticky bottom-0 bg-white border-t p-3 z-40">
        <div className="container flex gap-3">
          {stepIndex > 0 && (
            <Button
              variant="outline"
              className="flex-1 gap-2"
              onClick={() => setStep(STEPS[stepIndex - 1].key)}
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
          )}
          {stepIndex < STEPS.length - 1 && (
            <Button
              className="flex-1 bg-[#2B5797] hover:bg-[#1e3f6e] gap-2"
              onClick={() => setStep(STEPS[stepIndex + 1].key)}
              disabled={!canGoNext()}
            >
              Next <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// Equipment preview card
function EquipmentCard({ item, tier, tierColor, popular }: { item: PricebookItem; tier: string; tierColor: string; popular?: boolean }) {
  return (
    <Card className={`relative ${popular ? "border-[#2B5797] border-2" : ""}`}>
      {popular && (
        <div className="absolute -top-3 left-4 bg-[#2B5797] text-white text-xs font-semibold px-3 py-0.5 rounded-full flex items-center gap-1">
          <Star className="h-3 w-3" /> Most Popular
        </div>
      )}
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${tierColor}`}>{tier}</span>
            <div className="mt-2 space-y-1">
              <p className="text-sm font-semibold">{item.seer2} SEER2 &middot; {item.staging}</p>
              {item.condenserModel && <p className="text-xs text-muted-foreground">{item.condenserModel}</p>}
            </div>
          </div>
          <div className="text-right">
            {item.is25cEligible && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full mb-1">
                <Leaf className="h-3 w-3" /> 25C Credit
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Pricing option card for review step
function PricingCard({ option, label, popular, selected, onSelect }: {
  option: EstimateOption; label: string; popular?: boolean; selected: boolean; onSelect: () => void;
}) {
  const { equipment, pricing, is25cEligible } = option;
  const monthlyPayment = calculateMonthlyPayment(pricing.customerPrice);

  return (
    <Card
      className={`relative cursor-pointer transition-all ${
        selected ? "border-[#2B5797] border-2 shadow-lg ring-2 ring-[#2B5797]/20" : "border hover:border-[#4472C4]"
      } ${popular ? "border-[#2B5797]" : ""}`}
      onClick={onSelect}
    >
      {popular && (
        <div className="absolute -top-3 left-4 bg-[#2B5797] text-white text-xs font-semibold px-3 py-0.5 rounded-full flex items-center gap-1">
          <Star className="h-3 w-3" /> Most Popular
        </div>
      )}
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
              label === "Good" ? "bg-gray-100 text-gray-700" :
              label === "Better" ? "bg-[#E8EFF7] text-[#2B5797]" :
              "bg-amber-50 text-amber-700"
            }`}>{label}</span>
            <div className="mt-2">
              <p className="text-sm font-semibold">{equipment.seer2} SEER2 &middot; {equipment.staging}</p>
              {equipment.condenserModel && <p className="text-xs text-muted-foreground mt-0.5">{equipment.condenserModel}</p>}
            </div>
          </div>
          <div className={`h-6 w-6 rounded-full border-2 flex items-center justify-center ${
            selected ? "border-[#2B5797] bg-[#2B5797]" : "border-gray-300"
          }`}>
            {selected && <Check className="h-3.5 w-3.5 text-white" />}
          </div>
        </div>

        <div className="bg-[#E8EFF7] rounded-lg p-3 text-center mb-3">
          <div className="text-2xl font-extrabold text-[#2B5797]">
            ${pricing.customerPrice.toLocaleString()}
          </div>
          <div className="text-xs text-[#4472C4] font-medium mt-0.5">
            As low as ${monthlyPayment.toFixed(0)}/mo
          </div>
        </div>

        {is25cEligible && (
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-2 text-xs">
            <Leaf className="h-4 w-4 text-green-600 flex-shrink-0" />
            <span className="font-medium text-green-700">Qualifies for up to $2,000 Federal Tax Credit (25C)</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
