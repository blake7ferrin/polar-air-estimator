import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, Camera, Loader2, User, Wrench, BarChart3, Check,
  Leaf, DollarSign, Star, CreditCard, ImagePlus, X, Upload, MessageCircle,
  ThumbsUp, ThumbsDown, Zap, Shield, Thermometer, Wind, Send, MessageSquare
} from "lucide-react";
import {
  INSTALL_TYPES, ADD_ONS, SYSTEM_TYPES, TONNAGE_OPTIONS,
  calculatePricing, calculatePaymentRange,
  type PricebookItem, type EstimateOption,
} from "../../../shared/pricing";
import { getEquipmentDescription, type EquipmentDescription } from "../../../shared/equipmentDescriptions";

import { LOGO_WHITE } from "../../../shared/logos";
import CustomerInfoScanner from "@/components/CustomerInfoScanner";
import HCPCustomerLookup from "@/components/HCPCustomerLookup";

/**
 * Compress an image blob to max 1024px on longest side using canvas.
 * Returns a JPEG data URL. This dramatically reduces payload size for
 * AI vision calls (from 2-8MB per photo to ~100-200KB).
 */
function compressImage(blob: Blob, maxSize = 1024, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxSize || height > maxSize) {
        if (width > height) {
          height = Math.round(height * (maxSize / width));
          width = maxSize;
        } else {
          width = Math.round(width * (maxSize / height));
          height = maxSize;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("Canvas context unavailable")); return; }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image load failed")); };
    img.src = url;
  });
}

type Step = "customer" | "photos" | "questions" | "equipment" | "install" | "review";
const STEPS: { key: Step; label: string; icon: React.ReactNode }[] = [
  { key: "customer", label: "Customer", icon: <User className="h-4 w-4" /> },
  { key: "photos", label: "Site Photos", icon: <Camera className="h-4 w-4" /> },
  { key: "questions", label: "Details", icon: <MessageCircle className="h-4 w-4" /> },
  { key: "equipment", label: "Equipment", icon: <Wrench className="h-4 w-4" /> },
  { key: "install", label: "Install", icon: <Wrench className="h-4 w-4" /> },
  { key: "review", label: "Review", icon: <BarChart3 className="h-4 w-4" /> },
];

interface FollowUpQuestion {
  id: string;
  question: string;
  type: "yesno" | "choice" | "text";
  options: string[];
  context: string;
  impactField: string;
  impactValue: string | null;
}

interface SiteAnalysisResult {
  equipmentInfo: {
    brand: string | null;
    modelNumber: string | null;
    serialNumber: string | null;
    tonnage: string | null;
    refrigerantType: string | null;
    approximateAge: string | null;
    indoorBrand: string | null;
    indoorModel: string | null;
    outdoorBrand: string | null;
    outdoorModel: string | null;
  } | null;
  siteConditions: {
    atticCondition: string | null;
    ductworkCondition: string | null;
    electricalNotes: string | null;
    condenserPadCondition: string | null;
    generalNotes: string | null;
    overallSystemCondition: string | null;
  } | null;
  suggestedSurcharges: string[];
  suggestedInstallType: string | null;
  suggestedSystemType: string | null;
  suggestedTonnage: number | null;
  followUpQuestions: FollowUpQuestion[];
}

// Extended equipment type with description
interface EquipmentWithDesc extends PricebookItem {
  description?: EquipmentDescription;
}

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

  // Multi-photo site analysis
  const [sitePhotos, setSitePhotos] = useState<string[]>([]);
  const [sitePhotoLabels, setSitePhotoLabels] = useState<string[]>([]);
  const [analyzingSite, setAnalyzingSite] = useState(false);
  const [siteAnalysis, setSiteAnalysis] = useState<SiteAnalysisResult | null>(null);

  // Follow-up question answers
  const [questionAnswers, setQuestionAnswers] = useState<Record<string, string>>({});

  // Existing system info (from AI or manual)
  const [existingBrand, setExistingBrand] = useState("");
  const [existingModel, setExistingModel] = useState("");
  const [existingSerial, setExistingSerial] = useState("");
  const [existingTonnage, setExistingTonnage] = useState("");
  const [existingRefrigerant, setExistingRefrigerant] = useState("");
  const [existingAge, setExistingAge] = useState("");

  // Pre-fill from inspection report or repair estimate bridge (query params)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromInspection = params.get("from_inspection");
    const fromRepair = params.get("from_repair");
    if (fromInspection || fromRepair) {
      if (params.get("name")) setCustomerName(params.get("name")!);
      if (params.get("address")) setCustomerAddress(params.get("address")!);
      if (params.get("phone")) setCustomerPhone(params.get("phone")!);
      if (params.get("email")) setCustomerEmail(params.get("email")!);
      if (params.get("brand")) setExistingBrand(params.get("brand")!);
      if (params.get("model")) setExistingModel(params.get("model")!);
      if (params.get("serial")) setExistingSerial(params.get("serial")!);
      if (params.get("age")) setExistingAge(params.get("age")!);
      if (params.get("tonnage")) setExistingTonnage(params.get("tonnage")!);
      if (params.get("refrigerant")) setExistingRefrigerant(params.get("refrigerant")!);
      if (fromInspection) {
        toast.success("Customer & system info carried over from inspection report");
      } else if (fromRepair) {
        toast.success("Customer info carried over from repair estimate");
      }
    }
  }, []);

  // Equipment selection
  const [systemType, setSystemType] = useState("");
  const [tonnage, setTonnage] = useState<number>(0);

  // Install details
  const [installType, setInstallType] = useState("");
  const [selectedSurcharges, setSelectedSurcharges] = useState<string[]>([]);
  const [aiSuggestedAddOns, setAiSuggestedAddOns] = useState<string[]>([]);
  const [additionalLaborHours, setAdditionalLaborHours] = useState(0);
  const [flexRunCount, setFlexRunCount] = useState(1);
  const [additionalMiniSplitHeads, setAdditionalMiniSplitHeads] = useState(0);

  // Selected option for saving
  const [selectedOption, setSelectedOption] = useState<"good" | "better" | "best">("better");

  // AI Chat Editor state
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // File input refs
  const customerCameraRef = useRef<HTMLInputElement>(null);
  const customerGalleryRef = useRef<HTMLInputElement>(null);
  const siteCameraRef = useRef<HTMLInputElement>(null);
  const siteGalleryRef = useRef<HTMLInputElement>(null);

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
  const siteAnalysisMutation = trpc.siteAnalysis.analyze.useMutation();
  const createMutation = trpc.estimates.create.useMutation();
  const aiEditMutation = trpc.estimates.aiEdit.useMutation();

  // Handle AI chat send
  const handleChatSend = useCallback(async () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    setChatMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setChatLoading(true);

    try {
      const result = await aiEditMutation.mutateAsync({
        estimateData: {
          customerName, customerAddress, customerPhone, customerEmail,
          systemType, tonnage: String(tonnage), installType,
          selectedSurcharges, additionalLaborHours,
          selectedOption,
          goodOption: options?.good || null,
          betterOption: options?.better || null,
          bestOption: options?.best || null,
        },
        message: userMsg,
        chatHistory: chatMessages,
      });

      const aiMsg = result.message || "Changes applied.";
      setChatMessages(prev => [...prev, { role: "assistant", content: aiMsg }]);

      if (result.finalize) {
        // User wants to save
        setShowChat(false);
        toast.success("Ready to save!");
      } else if (result.changes && Object.keys(result.changes).length > 0) {
        const changes = result.changes as Record<string, unknown>;
        // Apply changes to form state
        if (changes.customerName !== undefined) setCustomerName(changes.customerName as string);
        if (changes.customerAddress !== undefined) setCustomerAddress(changes.customerAddress as string);
        if (changes.customerPhone !== undefined) setCustomerPhone(changes.customerPhone as string);
        if (changes.customerEmail !== undefined) setCustomerEmail(changes.customerEmail as string);
        if (changes.systemType !== undefined) setSystemType(changes.systemType as string);
        if (changes.tonnage !== undefined) setTonnage(Number(changes.tonnage));
        if (changes.installType !== undefined) setInstallType(changes.installType as string);
        if (changes.additionalLaborHours !== undefined) setAdditionalLaborHours(Number(changes.additionalLaborHours));
        if (changes.selectedOption !== undefined) setSelectedOption(changes.selectedOption as "good" | "better" | "best");
        if (changes.addSurcharges) {
          const toAdd = changes.addSurcharges as string[];
          setSelectedSurcharges(prev => Array.from(new Set([...prev, ...toAdd])));
        }
        if (changes.removeSurcharges) {
          const toRemove = new Set(changes.removeSurcharges as string[]);
          setSelectedSurcharges(prev => prev.filter(s => !toRemove.has(s)));
        }
        toast.success("Estimate updated!");
      }
    } catch {
      setChatMessages(prev => [...prev, { role: "assistant", content: "Sorry, I had trouble processing that. Try again?" }]);
    }
    setChatLoading(false);
  }, [chatInput, chatMessages, customerName, customerAddress, customerPhone, customerEmail, systemType, tonnage, installType, selectedSurcharges, additionalLaborHours, selectedOption, aiEditMutation]);

  // Handle customer info photo upload
  const handleCustomerPhotoUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    // IMPORTANT: Copy the file reference BEFORE any async ops or value reset.
    // On iOS/Android, the FileList is invalidated once the input value is cleared.
    const file = e.target.files?.[0];
    if (!file) return;
    // Snapshot the file into a Blob so it survives the input reset
    const fileBlob = file.slice(0, file.size, file.type);
    const fileName = file.name;
    // Reset the input so the same file can be re-selected later
    e.target.value = "";
    setAnalyzingCustomer(true);
    try {
      const base64 = await compressImage(fileBlob, 1024, 0.8);
      setCustomerPhotoPreview(base64);
      try {
        const result = await customerPhotoMutation.mutateAsync({ imageBase64: base64 });
        let filled = 0;
        if (result.name) { setCustomerName(result.name); filled++; }
        if (result.address) { setCustomerAddress(result.address); filled++; }
        if (result.phone) { setCustomerPhone(result.phone); filled++; }
        if (result.email) { setCustomerEmail(result.email); filled++; }
        if (filled > 0) toast.success(`Extracted ${filled} field${filled > 1 ? "s" : ""} from photo!`);
        else toast.warning("Couldn't extract info — please fill in manually.");
      } catch { toast.error("Failed to analyze photo. Please fill in manually."); }
    } catch { toast.error("Failed to read image file."); }
    setAnalyzingCustomer(false);
    void fileName; // suppress unused var warning
  }, [customerPhotoMutation]);

  // Handle multi-photo site upload
  const handleSitePhotoUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // CRITICAL FIX for iOS/Android: snapshot all File objects into Blobs BEFORE
    // clearing the input value. On mobile WebKit, the FileList becomes invalid
    // once e.target.value is reset, causing all subsequent reads to fail silently.
    const fileSnapshots: Array<{ blob: Blob; name: string }> = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      fileSnapshots.push({ blob: f.slice(0, f.size, f.type), name: f.name });
    }
    const count = fileSnapshots.length;

    // Reset the input now that we have safe Blob copies
    e.target.value = "";

    const newPhotos: string[] = [];
    const newLabels: string[] = [];

    for (const { blob, name } of fileSnapshots) {
      try {
        const base64 = await compressImage(blob, 1024, 0.7);
        newPhotos.push(base64);
        newLabels.push(name);
      } catch {
        console.warn(`Failed to compress ${name}, skipping`);
      }
    }

    setSitePhotos(prev => [...prev, ...newPhotos]);
    setSitePhotoLabels(prev => [...prev, ...newLabels]);
    toast.success(`Added ${count} photo${count > 1 ? "s" : ""}`);
  }, []);

  const removeSitePhoto = useCallback((index: number) => {
    setSitePhotos(prev => prev.filter((_, i) => i !== index));
    setSitePhotoLabels(prev => prev.filter((_, i) => i !== index));
  }, []);

  // Run AI analysis on all site photos
  const runSiteAnalysis = useCallback(async () => {
    if (sitePhotos.length === 0) { toast.error("Please add at least one photo first."); return; }
    setAnalyzingSite(true);
    try {
      const result = await siteAnalysisMutation.mutateAsync({ images: sitePhotos });
      setSiteAnalysis(result as SiteAnalysisResult);

      // Auto-fill equipment info from AI
      if (result.equipmentInfo) {
        const eq = result.equipmentInfo;
        if (eq.brand) setExistingBrand(eq.brand);
        if (eq.modelNumber) setExistingModel(eq.modelNumber);
        if (eq.serialNumber) setExistingSerial(eq.serialNumber);
        if (eq.tonnage) setExistingTonnage(eq.tonnage);
        if (eq.refrigerantType) setExistingRefrigerant(eq.refrigerantType);
        if (eq.approximateAge) setExistingAge(eq.approximateAge);
      }

      // Auto-suggest surcharges
      if (result.suggestedSurcharges && result.suggestedSurcharges.length > 0) {
        const validAddOnIds = new Set(ADD_ONS.map(a => a.id));
        const suggested = result.suggestedSurcharges.filter((s: string) => validAddOnIds.has(s));
        setSelectedSurcharges(suggested);
        setAiSuggestedAddOns(suggested);
      }

      // Auto-suggest install type
      if (result.suggestedInstallType) setInstallType(result.suggestedInstallType);

      // Auto-suggest system type and tonnage
      if (result.suggestedSystemType) setSystemType(result.suggestedSystemType);
      if (result.suggestedTonnage) setTonnage(result.suggestedTonnage);

      toast.success("Site analysis complete! Review the findings and answer the follow-up questions.");
      setStep("questions");
    } catch {
      toast.error("AI analysis failed. You can still fill in details manually.");
    }
    setAnalyzingSite(false);
  }, [sitePhotos, siteAnalysisMutation]);

  // Apply follow-up question answers to form fields
  const applyQuestionAnswer = useCallback((q: FollowUpQuestion, answer: string) => {
    setQuestionAnswers(prev => ({ ...prev, [q.id]: answer }));

    if (q.impactField === "surcharge" && q.impactValue) {
      if (answer === "yes" || answer === "Yes") {
        setSelectedSurcharges(prev => prev.includes(q.impactValue!) ? prev : [...prev, q.impactValue!]);
      } else if (answer === "no" || answer === "No") {
        setSelectedSurcharges(prev => prev.filter(s => s !== q.impactValue));
      }
    }
    if (q.impactField === "installType" && answer) {
      const match = INSTALL_TYPES.find(t => t.label.toLowerCase().includes(answer.toLowerCase()) || t.id === answer);
      if (match) setInstallType(match.id);
    }
    if (q.impactField === "systemType" && answer) {
      const match = SYSTEM_TYPES.find(t => t.label.toLowerCase().includes(answer.toLowerCase()) || t.value === answer);
      if (match) setSystemType(match.value);
    }
  }, []);

  // Calculate pricing for all three options
  const options = useMemo(() => {
    if (!equipmentData || !installType) return null;

    const calcOption = (item: EquipmentWithDesc | null, label: string, tierClass: "entry" | "mid" | "premium"): (EstimateOption & { description?: EquipmentDescription }) | null => {
      if (!item) return null;
      const addOnIds = selectedSurcharges.map(id => ({ id }));
      const pricing = calculatePricing(item, installType, addOnIds);
      return { tierClass, label, equipment: item, pricing, is25cEligible: item.is25cEligible, description: item.description };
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
        taxAmount: (selectedOpt?.pricing.equipmentTax || 0) + (selectedOpt?.pricing.materialsTax || 0),
        laborCost: selectedOpt?.pricing.laborCost || 0,
        surcharges: selectedOpt?.pricing.addOnsCost || 0,
        additionalLabor: 0,
        totalCost: selectedOpt?.pricing.totalCost || 0,
        customerPrice: selectedOpt?.pricing.customerPrice || 0,
      });
      toast.success("Estimate saved!");
      navigate(`/estimate/${estimate.shareId}`);
    } catch { toast.error("Failed to save estimate"); }
    setSaving(false);
  }, [customerName, customerAddress, customerPhone, customerEmail, existingBrand, existingModel, existingSerial, existingTonnage, existingRefrigerant, existingAge, systemType, tonnage, installType, selectedSurcharges, additionalLaborHours, selectedOption, options, createMutation, navigate]);

  const stepIndex = STEPS.findIndex(s => s.key === step);
  const canGoNext = () => {
    if (step === "customer") return true;
    if (step === "photos") return true;
    if (step === "questions") return true;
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
          <img src={LOGO_WHITE} alt="Polar Air" className="h-7 w-auto" />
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
                    : "bg-gray-100 text-gray-500"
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

      {/* Main Content */}
      <main className="flex-1 container py-4 pb-24">
        {/* ── Step 1: Customer Info ── */}
        {step === "customer" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Customer Information</h2>

            {/* HCP Customer Search — primary method */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-5 h-5 rounded bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-[8px]">H</span>
                </div>
                <p className="text-sm font-semibold text-foreground">Search Housecall Pro</p>
                <span className="text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-medium">Recommended</span>
              </div>
              <p className="text-xs text-muted-foreground">Type a customer name to search HCP and auto-fill all fields instantly.</p>
              <div className="flex gap-2">
                <Input
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  placeholder="Start typing customer name..."
                  className="flex-1"
                />
              </div>
              <HCPCustomerLookup
                customerName={customerName}
                onSelect={(c) => {
                  setCustomerName(c.name);
                  setCustomerAddress(c.address);
                  setCustomerPhone(c.phone);
                  setCustomerEmail(c.email);
                }}
              />
            </div>

            {/* Photo scan option */}
            <CustomerInfoScanner onScanned={(info) => {
              if (info.name) setCustomerName(info.name);
              if (info.address) setCustomerAddress(info.address);
              if (info.phone) setCustomerPhone(info.phone);
              if (info.email) setCustomerEmail(info.email);
            }} />

            {/* Manual entry fields */}
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Or enter manually</p>
              <div><Label>Customer Name</Label><Input value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="John Smith" /></div>
              <div><Label>Address</Label><Input value={customerAddress} onChange={e => setCustomerAddress(e.target.value)} placeholder="123 Main St, Phoenix, AZ 85001" /></div>
              <div><Label>Phone</Label><Input value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="(480) 555-1234" type="tel" /></div>
              <div><Label>Email</Label><Input value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} placeholder="john@example.com" type="email" /></div>
            </div>
          </div>
        )}

        {/* ── Step 2: Multi-Photo Site Upload ── */}
        {step === "photos" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Site Photos</h2>
            <p className="text-sm text-muted-foreground">
              Upload all your job site photos — data plates, attic, ductwork, electrical panel, condenser, etc. AI will analyze everything together.
            </p>

            {/* Upload area */}
            <Card className="border-dashed border-2 border-[#4472C4]/30 bg-[#E8EFF7]/20">
              <CardContent className="p-6 text-center">
                <div className="h-14 w-14 rounded-full bg-[#2B5797]/10 flex items-center justify-center mx-auto mb-3">
                  <Upload className="h-7 w-7 text-[#2B5797]" />
                </div>
                <p className="font-semibold text-sm mb-1">Add Photos</p>
                <p className="text-xs text-muted-foreground mb-4">Indoor/outdoor data plates, attic, ductwork, electrical — whatever you've got</p>

                <input ref={siteCameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleSitePhotoUpload} />
                <input ref={siteGalleryRef} type="file" accept="image/*" multiple className="hidden" onChange={handleSitePhotoUpload} />

                <div className="flex gap-2 justify-center">
                  <Button variant="outline" className="gap-2" onClick={() => siteCameraRef.current?.click()}><Camera className="h-4 w-4" /> Camera</Button>
                  <Button variant="outline" className="gap-2" onClick={() => siteGalleryRef.current?.click()}><ImagePlus className="h-4 w-4" /> Gallery</Button>
                </div>
              </CardContent>
            </Card>

            {/* Photo grid */}
            {sitePhotos.length > 0 && (
              <div>
                <p className="text-sm font-medium mb-2">{sitePhotos.length} photo{sitePhotos.length !== 1 ? "s" : ""} added</p>
                <div className="grid grid-cols-3 gap-2">
                  {sitePhotos.map((photo, i) => (
                    <div key={i} className="relative aspect-square rounded-lg overflow-hidden border">
                      <img src={photo} alt={sitePhotoLabels[i] || `Photo ${i + 1}`} className="w-full h-full object-cover" />
                      <button onClick={() => removeSitePhoto(i)} className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1"><X className="h-3 w-3" /></button>
                      <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-[10px] px-1.5 py-0.5 truncate">
                        {sitePhotoLabels[i] || `Photo ${i + 1}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Analyze button */}
            {sitePhotos.length > 0 && (
              <Button
                className="w-full bg-[#2B5797] hover:bg-[#1e3f6e] h-12 text-base font-semibold gap-2"
                onClick={runSiteAnalysis}
                disabled={analyzingSite}
              >
                {analyzingSite ? (
                  <><Loader2 className="h-5 w-5 animate-spin" /> Analyzing {sitePhotos.length} photo{sitePhotos.length !== 1 ? "s" : ""}...</>
                ) : (
                  <><Zap className="h-5 w-5" /> Analyze All Photos with AI</>
                )}
              </Button>
            )}

            {/* Manual entry option */}
            <div className="border-t pt-4">
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-3">Or enter existing system info manually</p>
              <div className="grid grid-cols-2 gap-3">
                <div><Label className="text-xs">Brand</Label><Input value={existingBrand} onChange={e => setExistingBrand(e.target.value)} placeholder="Carrier" className="h-9 text-sm" /></div>
                <div><Label className="text-xs">Model #</Label><Input value={existingModel} onChange={e => setExistingModel(e.target.value)} placeholder="24ACC636" className="h-9 text-sm" /></div>
                <div><Label className="text-xs">Serial #</Label><Input value={existingSerial} onChange={e => setExistingSerial(e.target.value)} className="h-9 text-sm" /></div>
                <div><Label className="text-xs">Tonnage</Label><Input value={existingTonnage} onChange={e => setExistingTonnage(e.target.value)} placeholder="3" className="h-9 text-sm" /></div>
                <div><Label className="text-xs">Refrigerant</Label><Input value={existingRefrigerant} onChange={e => setExistingRefrigerant(e.target.value)} placeholder="R-410A" className="h-9 text-sm" /></div>
                <div><Label className="text-xs">Approx. Age</Label><Input value={existingAge} onChange={e => setExistingAge(e.target.value)} placeholder="15 years" className="h-9 text-sm" /></div>
              </div>
            </div>
          </div>
        )}

        {/* ── Step 3: Follow-Up Questions ── */}
        {step === "questions" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Job Details</h2>

            {/* AI Analysis Summary */}
            {siteAnalysis && (
              <Card className="bg-[#E8EFF7]/50 border-[#4472C4]/20">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Zap className="h-5 w-5 text-[#2B5797]" />
                    <span className="font-semibold text-sm text-[#2B5797]">AI Analysis Results</span>
                  </div>

                  {siteAnalysis.equipmentInfo && (
                    <div className="mb-3">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Existing System</p>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                        {siteAnalysis.equipmentInfo.brand && <div><span className="text-muted-foreground">Brand:</span> <span className="font-medium">{siteAnalysis.equipmentInfo.brand}</span></div>}
                        {siteAnalysis.equipmentInfo.tonnage && <div><span className="text-muted-foreground">Tonnage:</span> <span className="font-medium">{siteAnalysis.equipmentInfo.tonnage}</span></div>}
                        {siteAnalysis.equipmentInfo.refrigerantType && <div><span className="text-muted-foreground">Refrigerant:</span> <span className="font-medium">{siteAnalysis.equipmentInfo.refrigerantType}</span></div>}
                        {siteAnalysis.equipmentInfo.approximateAge && <div><span className="text-muted-foreground">Age:</span> <span className="font-medium">{siteAnalysis.equipmentInfo.approximateAge}</span></div>}
                      </div>
                    </div>
                  )}

                  {siteAnalysis.siteConditions && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Site Conditions</p>
                      <div className="space-y-1 text-sm">
                        {siteAnalysis.siteConditions.atticCondition && <p><span className="text-muted-foreground">Attic:</span> {siteAnalysis.siteConditions.atticCondition}</p>}
                        {siteAnalysis.siteConditions.ductworkCondition && <p><span className="text-muted-foreground">Ductwork:</span> {siteAnalysis.siteConditions.ductworkCondition}</p>}
                        {siteAnalysis.siteConditions.electricalNotes && <p><span className="text-muted-foreground">Electrical:</span> {siteAnalysis.siteConditions.electricalNotes}</p>}
                        {siteAnalysis.siteConditions.overallSystemCondition && <p><span className="text-muted-foreground">Overall:</span> {siteAnalysis.siteConditions.overallSystemCondition}</p>}
                      </div>
                    </div>
                  )}

                  {siteAnalysis.suggestedSurcharges.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-[#4472C4]/10">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Suggested Add-Ons</p>
                      <div className="flex flex-wrap gap-1.5">
                        {siteAnalysis.suggestedSurcharges.filter(s => ADD_ONS.find(a => a.id === s)).map(s => (
                          <span key={s} className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">{ADD_ONS.find(a => a.id === s)?.name || s}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Follow-up Questions */}
            {siteAnalysis?.followUpQuestions && siteAnalysis.followUpQuestions.length > 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Based on what I see in the photos, a few questions:</p>
                {siteAnalysis.followUpQuestions.map((q) => (
                  <Card key={q.id} className="border-l-4 border-l-[#4472C4]">
                    <CardContent className="p-4">
                      <p className="text-sm font-medium mb-1">{q.question}</p>
                      {q.context && <p className="text-xs text-muted-foreground mb-3">{q.context}</p>}

                      {q.type === "yesno" && (
                        <div className="flex gap-2">
                          <Button
                            variant={questionAnswers[q.id] === "yes" ? "default" : "outline"}
                            size="sm"
                            className={`gap-1.5 ${questionAnswers[q.id] === "yes" ? "bg-[#2B5797]" : ""}`}
                            onClick={() => applyQuestionAnswer(q, "yes")}
                          >
                            <ThumbsUp className="h-3.5 w-3.5" /> Yes
                          </Button>
                          <Button
                            variant={questionAnswers[q.id] === "no" ? "default" : "outline"}
                            size="sm"
                            className={`gap-1.5 ${questionAnswers[q.id] === "no" ? "bg-gray-600" : ""}`}
                            onClick={() => applyQuestionAnswer(q, "no")}
                          >
                            <ThumbsDown className="h-3.5 w-3.5" /> No
                          </Button>
                        </div>
                      )}

                      {q.type === "choice" && q.options.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {q.options.map((opt) => (
                            <Button
                              key={opt}
                              variant={questionAnswers[q.id] === opt ? "default" : "outline"}
                              size="sm"
                              className={questionAnswers[q.id] === opt ? "bg-[#2B5797]" : ""}
                              onClick={() => applyQuestionAnswer(q, opt)}
                            >
                              {opt}
                            </Button>
                          ))}
                        </div>
                      )}

                      {q.type === "text" && (
                        <Input
                          value={questionAnswers[q.id] || ""}
                          onChange={e => applyQuestionAnswer(q, e.target.value)}
                          placeholder="Type your answer..."
                          className="h-9 text-sm"
                        />
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">No AI analysis yet — you can skip to equipment selection or go back to upload photos.</p>

                {/* Manual existing system info */}
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <p className="font-semibold text-sm">Existing System Info</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label className="text-xs">Brand</Label><Input value={existingBrand} onChange={e => setExistingBrand(e.target.value)} placeholder="Carrier" className="h-9 text-sm" /></div>
                      <div><Label className="text-xs">Model #</Label><Input value={existingModel} onChange={e => setExistingModel(e.target.value)} className="h-9 text-sm" /></div>
                      <div><Label className="text-xs">Tonnage</Label><Input value={existingTonnage} onChange={e => setExistingTonnage(e.target.value)} placeholder="3" className="h-9 text-sm" /></div>
                      <div><Label className="text-xs">Refrigerant</Label><Input value={existingRefrigerant} onChange={e => setExistingRefrigerant(e.target.value)} placeholder="R-410A" className="h-9 text-sm" /></div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        )}

        {/* ── Step 4: Equipment Selection ── */}
        {step === "equipment" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Equipment Selection</h2>

            <div>
              <Label>System Type</Label>
              <Select value={systemType} onValueChange={(v) => { setSystemType(v); setTonnage(0); }}>
                <SelectTrigger><SelectValue placeholder="Select system type" /></SelectTrigger>
                <SelectContent>
                  {SYSTEM_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {systemType && (
              <div>
                <Label>Tonnage</Label>
                <Select value={tonnage ? String(tonnage) : ""} onValueChange={v => setTonnage(Number(v))}>
                  <SelectTrigger><SelectValue placeholder="Select tonnage" /></SelectTrigger>
                  <SelectContent>
                    {(availableTonnages || TONNAGE_OPTIONS).map(t => (
                      <SelectItem key={t} value={String(t)}>{t} Ton</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {equipLoading && (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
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
                    {equipmentData.good && <EquipmentCard item={equipmentData.good} tier="Good" tierColor="bg-gray-100 text-gray-700" />}
                    {equipmentData.better && <EquipmentCard item={equipmentData.better} tier="Better" tierColor="bg-[#E8EFF7] text-[#2B5797]" popular />}
                    {equipmentData.best && <EquipmentCard item={equipmentData.best} tier="Best" tierColor="bg-amber-50 text-amber-700" />}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Step 5: Installation Details ── */}
        {step === "install" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">Installation Details</h2>

            <div>
              <Label>Install Type</Label>
              <Select value={installType} onValueChange={setInstallType}>
                <SelectTrigger><SelectValue placeholder="Select install type" /></SelectTrigger>
                <SelectContent>
                  {INSTALL_TYPES.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {installType === "mini_split_install" && (
              <div>
                <Label>Additional Mini Split Heads</Label>
                <Input type="number" min={0} max={10} value={additionalMiniSplitHeads} onChange={e => setAdditionalMiniSplitHeads(Number(e.target.value))} />
                <p className="text-xs text-muted-foreground mt-1">$550 per additional head</p>
              </div>
            )}

            <div>
              <Label className="mb-2 block">Add-Ons &amp; Upgrades</Label>
              <p className="text-xs text-muted-foreground mb-2">Select any additional items needed for this job.</p>
              <div className="space-y-2">
                {[...ADD_ONS].sort((a, b) => {
                  const aAi = aiSuggestedAddOns.includes(a.id) ? 0 : 1;
                  const bAi = aiSuggestedAddOns.includes(b.id) ? 0 : 1;
                  return aAi - bAi;
                }).map((addon) => {
                  const isAiSuggested = aiSuggestedAddOns.includes(addon.id);
                  return (
                    <label key={addon.id} className={`flex items-center gap-3 p-3 rounded-lg border transition-colors cursor-pointer ${isAiSuggested ? "bg-amber-50/60 border-amber-200 hover:bg-amber-50" : "bg-card hover:bg-accent/50"}`}>
                      <Checkbox
                        checked={selectedSurcharges.includes(addon.id)}
                        onCheckedChange={(checked) => {
                          setSelectedSurcharges(prev => checked ? [...prev, addon.id] : prev.filter(s => s !== addon.id));
                        }}
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{addon.name}</span>
                          {isAiSuggested && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-full">
                              <Zap className="h-2.5 w-2.5" /> AI Recommended
                            </span>
                          )}
                        </div>
                        {addon.description && <p className="text-xs text-muted-foreground mt-0.5">{addon.description}</p>}
                      </div>
                      <span className="text-sm font-semibold text-[#2B5797]">${addon.customerPrice.toLocaleString()}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── Step 6: Review — Good/Better/Best ── */}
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
                {/* Warranty callout */}
                <Card className="bg-[#E8EFF7]/50 border-[#4472C4]/20">
                  <CardContent className="p-3">
                    <div className="flex items-start gap-2">
                      <Shield className="h-5 w-5 text-[#2B5797] flex-shrink-0 mt-0.5" />
                      <p className="text-sm"><span className="font-semibold">Manufacturer's Warranty:</span> All options include comprehensive manufacturer warranty coverage. <span className="font-semibold">10-Year Parts &amp; 10-Year Compressor Warranty</span> with registration.</p>
                    </div>
                  </CardContent>
                </Card>

                <div className="space-y-4">
                  {options.good && (
                    <RichPricingCard
                      option={options.good}
                      label="Good"
                      badge="GOOD"
                      selected={selectedOption === "good"}
                      onSelect={() => setSelectedOption("good")}
                    />
                  )}
                  {options.better && (
                    <RichPricingCard
                      option={options.better}
                      label="Better"
                      badge="BETTER"
                      popular
                      selected={selectedOption === "better"}
                      onSelect={() => setSelectedOption("better")}
                    />
                  )}
                  {options.best && (
                    <RichPricingCard
                      option={options.best}
                      label="Best"
                      badge="BEST"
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
                      <h3 className="font-semibold text-sm">Financing Available</h3>
                      <p className="text-xs text-blue-100">Ask us about monthly payment options to make your new system affordable.</p>
                      <p className="text-[10px] text-blue-200 mt-1">Payment estimates are approximate. Actual terms depend on credit approval.</p>
                    </div>
                  </CardContent>
                </Card>

                {/* AI Chat Editor */}
                <Button
                  variant="outline"
                  className="w-full gap-2 border-[#4472C4] text-[#4472C4]"
                  onClick={() => setShowChat(!showChat)}
                >
                  <MessageSquare className="h-4 w-4" />
                  {showChat ? "Close AI Editor" : "Edit with AI"}
                </Button>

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
                              <li>"Bump the Good option to a 3 ton"</li>
                              <li>"Add a tight attic surcharge"</li>
                              <li>"Change install type to changeout"</li>
                              <li>"Switch to Heat Pump Split"</li>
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
            <Button variant="outline" className="flex-1 gap-2" onClick={() => setStep(STEPS[stepIndex - 1].key)}>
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

// Equipment preview card (for equipment selection step)
function EquipmentCard({ item, tier, tierColor, popular }: { item: EquipmentWithDesc; tier: string; tierColor: string; popular?: boolean }) {
  return (
    <Card className={`relative ${popular ? "border-[#2B5797] border-2" : ""}`}>
      {popular && (
        <div className="absolute -top-3 left-4 bg-[#2B5797] text-white text-xs font-semibold px-3 py-0.5 rounded-full flex items-center gap-1">
          <Star className="h-3 w-3" /> Recommended
        </div>
      )}
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${tierColor}`}>{tier}</span>
          {item.is25cEligible && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
              <Leaf className="h-3 w-3" /> 25C Credit
            </span>
          )}
        </div>
        <p className="text-sm font-semibold">{item.seer2 ?? 'N/A'} SEER2 &middot; {item.tierClass}</p>
        {(item.condenser || item.condenserModel) && <p className="text-xs text-muted-foreground mt-0.5">{item.condenser || item.condenserModel}</p>}
        {item.description && (
          <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{item.description.comfortBenefits}</p>
        )}
      </CardContent>
    </Card>
  );
}

// Rich pricing card for review step (Ceramis-style with component details)
function RichPricingCard({ option, label, badge, popular, selected, onSelect }: {
  option: EstimateOption & { description?: EquipmentDescription };
  label: string; badge: string; popular?: boolean; selected: boolean; onSelect: () => void;
}) {
  const { equipment, pricing, is25cEligible, description } = option;
  const paymentRange = calculatePaymentRange(pricing.customerPrice);
  const equip = equipment as EquipmentWithDesc;

  return (
    <Card
      className={`relative cursor-pointer transition-all ${
        selected ? "border-[#2B5797] border-2 shadow-lg ring-2 ring-[#2B5797]/20" : "border hover:border-[#4472C4]"
      }`}
      onClick={onSelect}
    >
      {popular && (
        <div className="absolute -top-3 left-4 bg-[#2B5797] text-white text-xs font-semibold px-3 py-0.5 rounded-full flex items-center gap-1">
          <Star className="h-3 w-3" /> Recommended
        </div>
      )}
      <CardContent className="p-4">
        {/* Header with title and badge */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-sm">{description?.headline || `${equip.tonnage}-Ton System`}</h3>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
              badge === "GOOD" ? "bg-gray-200 text-gray-700" :
              badge === "BETTER" ? "bg-[#2B5797] text-white" :
              "bg-amber-500 text-white"
            }`}>{badge}</span>
          </div>
          <div className={`h-6 w-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
            selected ? "border-[#2B5797] bg-[#2B5797]" : "border-gray-300"
          }`}>
            {selected && <Check className="h-3.5 w-3.5 text-white" />}
          </div>
        </div>

        {/* Description paragraph */}
        {description && (
          <p className="text-xs text-muted-foreground mb-3 leading-relaxed">{description.comfortBenefits}</p>
        )}

        {/* Component details table */}
        <div className="border rounded-lg overflow-hidden mb-3 text-xs">
          <div className="bg-[#4472C4] text-white px-3 py-1.5 font-semibold flex">
            <span className="w-28 flex-shrink-0">Component</span>
            <span>Details</span>
          </div>
          <div className="divide-y">
            <DetailRow label="System Type" value={equip.systemType} />
            {(equip.condenser || equip.condenserModel) && <DetailRow label="Condenser" value={(equip.condenser || equip.condenserModel)!} />}
            {equip.airHandler && <DetailRow label="Air Handler" value={equip.airHandler} />}
            {equip.evapCoil && <DetailRow label="Evap Coil" value={equip.evapCoil} />}
            {(equip.furnace || equip.furnaceModel) && <DetailRow label="Furnace" value={(equip.furnace || equip.furnaceModel)!} />}
            <DetailRow label="Efficiency" value={`${equip.seer2 ?? 'N/A'} SEER2${equip.eer2 ? ` | ${equip.eer2} EER2` : ""}${equip.hspf2 ? ` | ${equip.hspf2} HSPF2` : ""}`} bold />
          </div>
        </div>

        {/* Selling points */}
        {description && description.sellingPoints.length > 0 && (
          <div className="mb-3 space-y-1">
            {description.sellingPoints.slice(0, 3).map((point, i) => (
              <div key={i} className="flex items-start gap-1.5 text-xs">
                <Check className="h-3 w-3 text-green-600 flex-shrink-0 mt-0.5" />
                <span className="text-muted-foreground">{point}</span>
              </div>
            ))}
          </div>
        )}

        {/* Pricing breakdown */}
        <div className="border rounded-lg overflow-hidden mb-3 text-xs">
          <div className="bg-gray-50 px-3 py-1.5 font-semibold text-gray-600 text-[10px] uppercase tracking-wide">Pricing Breakdown</div>
          <div className="divide-y">
            <div className="flex justify-between px-3 py-1.5">
              <span className="text-muted-foreground">Equipment Cost</span>
              <span>${pricing.equipmentCost.toLocaleString()}</span>
            </div>
            <div className="flex justify-between px-3 py-1.5">
              <span className="text-muted-foreground">Tax (9%)</span>
              <span>${((pricing.equipmentTax || 0) + (pricing.materialsTax || 0)).toLocaleString()}</span>
            </div>
            <div className="flex justify-between px-3 py-1.5">
              <span className="text-muted-foreground">Install Labor</span>
              <span>${pricing.laborCost.toLocaleString()}</span>
            </div>
            <div className="flex justify-between px-3 py-1.5">
              <span className="text-muted-foreground">Materials Package</span>
              <span>${pricing.materialsCost.toLocaleString()}</span>
            </div>
            {(pricing.addOnsCost || 0) > 0 && (
              <div className="flex justify-between px-3 py-1.5">
                <span className="text-muted-foreground">Add-Ons</span>
                <span>${pricing.addOnsCost.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between px-3 py-1.5 bg-gray-50">
              <span className="text-muted-foreground">Cost Subtotal</span>
              <span>${pricing.totalCost.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Price section */}
        <div className="bg-[#E8EFF7] rounded-lg p-3 text-center">
          <div className="text-2xl font-extrabold text-[#2B5797]">
            ${pricing.customerPrice.toLocaleString()}
          </div>
          <div className="text-[10px] text-gray-500 mt-0.5">Includes 40% gross margin</div>
          <div className="text-xs text-[#4472C4] font-medium mt-0.5">
            Est. ${paymentRange.low}&ndash;${paymentRange.high}/mo &middot; Ask about financing
          </div>
        </div>

        {/* Tax credit */}
        {is25cEligible && (
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-2 text-xs mt-3">
            <Leaf className="h-4 w-4 text-green-600 flex-shrink-0" />
            <span className="font-medium text-green-700">Qualifies for up to $2,000 Federal Tax Credit (25C)</span>
          </div>
        )}

        {/* Energy savings note */}
        {description && (
          <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">{description.energySavings}</p>
        )}
      </CardContent>
    </Card>
  );
}

// Detail row for component table
function DetailRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex px-3 py-1.5">
      <span className="w-28 flex-shrink-0 text-muted-foreground font-medium">{label}</span>
      <span className={bold ? "font-bold text-[#2B5797]" : ""}>{value}</span>
    </div>
  );
}
