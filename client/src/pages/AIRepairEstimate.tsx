import { useState, useCallback, useRef, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, Camera, Loader2, Wrench, User,
  CheckCircle2, Plus, Minus, X, Trash2, FileText,
  AlertCircle, ChevronDown, ChevronUp, Edit3, ImagePlus
} from "lucide-react";
import { LARRY_AVATAR, LARRY_THINKING, LARRY_ESTIMATE, LARRY_THUMBSUP } from "../../../shared/larry";
import CustomerInfoScanner, { type ScannedCustomerInfo } from "@/components/CustomerInfoScanner";
import HCPCustomerLookup from "@/components/HCPCustomerLookup";
import { LOGO_WHITE } from "../../../shared/logos";

// Image compression helper
function compressImage(blob: Blob, maxSize = 1024, quality = 0.75): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxSize || height > maxSize) {
        if (width > height) { height = Math.round(height * (maxSize / width)); width = maxSize; }
        else { width = Math.round(width * (maxSize / height)); height = maxSize; }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("Canvas unavailable")); return; }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Load failed")); };
    img.src = url;
  });
}

type Step = "customer" | "photos" | "notes" | "analyzing" | "review";

interface RepairLineItem {
  name: string;
  qty: number;
  unitPrice: number;
  category: string;
  note?: string;
}

interface RepairTier {
  label: string;
  description: string;
  items: RepairLineItem[];
}

interface AIRepairResult {
  diagnosis: string;
  equipmentInfo: {
    brand: string | null;
    model: string | null;
    serial: string | null;
    age: string | null;
    issues: string | null;
  };
  good: RepairTier;
  better: RepairTier;
  best: RepairTier;
}

function tierTotal(items: RepairLineItem[]) {
  return items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
}

export default function AIRepairEstimate() {
  const [, navigate] = useLocation();
  const [step, setStep] = useState<Step>("customer");

  // Customer info
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  // Photos
  const [photos, setPhotos] = useState<string[]>([]); // base64 data URLs
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoCameraRef = useRef<HTMLInputElement>(null);

  // Tech notes
  const [techNotes, setTechNotes] = useState("");

  // AI result + editing
  const [aiResult, setAiResult] = useState<AIRepairResult | null>(null);
  const [editedTiers, setEditedTiers] = useState<{ good: RepairLineItem[]; better: RepairLineItem[]; best: RepairLineItem[] } | null>(null);
  const [selectedTier, setSelectedTier] = useState<"good" | "better" | "best">("better");
  const [expandedTier, setExpandedTier] = useState<"good" | "better" | "best" | null>("better");
  const [saving, setSaving] = useState(false);

  const analyzeMutation = trpc.repair.analyzeRepair.useMutation();
  const createMutation = trpc.repair.createEstimate.useMutation();

  // Pre-fill from inspection report bridge (query params)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("from_inspection")) {
      if (p.get("name")) setCustomerName(p.get("name")!);
      if (p.get("address")) setCustomerAddress(p.get("address")!);
      if (p.get("phone")) setCustomerPhone(p.get("phone")!);
      if (p.get("email")) setCustomerEmail(p.get("email")!);
      // Pre-fill tech notes with inspection context
      const context = p.get("context");
      const brand = p.get("brand");
      const model = p.get("model");
      const age = p.get("age");
      const contextParts = [
        brand && model ? `Equipment: ${brand} ${model}${age ? `, ~${age}` : ""}` : "",
        context || "",
      ].filter(Boolean).join("\n");
      if (contextParts) setTechNotes(contextParts);
      toast.success("Customer info & inspection findings carried over");
    }
  }, []);

  const handleScanned = (info: ScannedCustomerInfo) => {
    if (info.name) setCustomerName(info.name);
    if (info.address) setCustomerAddress(info.address);
    if (info.phone) setCustomerPhone(info.phone);
    if (info.email) setCustomerEmail(info.email);
  };

  const handleAddPhoto = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (photos.length + files.length > 20) {
      toast.error("Maximum 20 photos allowed");
      return;
    }
    for (const file of files) {
      try {
        const compressed = await compressImage(file);
        setPhotos(prev => [...prev, compressed]);
      } catch {
        toast.error(`Failed to process ${file.name}`);
      }
    }
    if (e.target) e.target.value = "";
  }, [photos.length]);

  const removePhoto = useCallback((idx: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== idx));
  }, []);

  const handleAnalyze = useCallback(async () => {
    setStep("analyzing");
    try {
      const result = await analyzeMutation.mutateAsync({
        images: photos.slice(0, 8), // send up to 8 photos to AI
        techNotes: techNotes || undefined,
      });
      const parsed = result as AIRepairResult;
      // Defensive: ensure items arrays are always arrays
      const safeItems = (tier: { items?: RepairLineItem[] } | null | undefined): RepairLineItem[] =>
        Array.isArray(tier?.items) ? tier!.items : [];
      setAiResult(parsed);
      setEditedTiers({
        good: safeItems(parsed?.good),
        better: safeItems(parsed?.better),
        best: safeItems(parsed?.best),
      });
      setStep("review");
    } catch (err) {
      toast.error("AI analysis failed. Please try again.");
      setStep("notes");
    }
  }, [photos, techNotes, analyzeMutation]);

  // Editing helpers
  const updateItem = (tier: "good" | "better" | "best", idx: number, field: keyof RepairLineItem, value: string | number) => {
    setEditedTiers(prev => {
      if (!prev) return prev;
      const items = [...prev[tier]];
      items[idx] = { ...items[idx], [field]: value };
      return { ...prev, [tier]: items };
    });
  };

  const removeItem = (tier: "good" | "better" | "best", idx: number) => {
    setEditedTiers(prev => {
      if (!prev) return prev;
      return { ...prev, [tier]: prev[tier].filter((_, i) => i !== idx) };
    });
  };

  const addItem = (tier: "good" | "better" | "best") => {
    setEditedTiers(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        [tier]: [...prev[tier], { name: "Custom Item", qty: 1, unitPrice: 0, category: "Miscellaneous" }],
      };
    });
  };

  const handleSave = useCallback(async () => {
    if (!editedTiers || !aiResult) return;
    const items = editedTiers[selectedTier] ?? [];
    if (items.length === 0) {
      toast.error("Add at least one item to the estimate");
      return;
    }
    setSaving(true);
    try {
      const total = tierTotal(items);
      const mapItems = (arr: RepairLineItem[] | undefined) => (arr ?? []).map(i => ({ name: i.name || "Item", qty: i.qty || 1, unitPrice: i.unitPrice || 0, total: (i.unitPrice || 0) * (i.qty || 1), category: i.category || "Miscellaneous" }));
      const estimate = await createMutation.mutateAsync({
        customerName: customerName || undefined,
        customerAddress: customerAddress || undefined,
        customerPhone: customerPhone || undefined,
        customerEmail: customerEmail || undefined,
        diagnosis: aiResult.diagnosis || undefined,
        selectedTier,
        goodItems: mapItems(editedTiers.good),
        betterItems: mapItems(editedTiers.better),
        bestItems: mapItems(editedTiers.best),
        items: mapItems(items),
        totalPrice: total,
      });
      toast.success("Repair estimate saved!");
      navigate(`/repair/${estimate.shareId}`);
    } catch {
      toast.error("Failed to save estimate");
    }
    setSaving(false);
  }, [editedTiers, aiResult, selectedTier, customerName, customerAddress, customerPhone, customerEmail, createMutation, navigate]);

  const TIER_COLORS = {
    good: { bg: "bg-slate-50", border: "border-slate-200", badge: "bg-slate-100 text-slate-700", header: "text-slate-700", selected: "border-slate-500 bg-slate-50" },
    better: { bg: "bg-blue-50", border: "border-blue-200", badge: "bg-blue-100 text-blue-700", header: "text-blue-700", selected: "border-blue-500 bg-blue-50" },
    best: { bg: "bg-amber-50", border: "border-amber-200", badge: "bg-amber-100 text-amber-700", header: "text-amber-700", selected: "border-amber-500 bg-amber-50" },
  };

  const steps: Step[] = ["customer", "photos", "notes", "review"];
  const stepLabels = ["Customer", "Photos", "Notes", "Review"];
  const currentStepIdx = steps.indexOf(step === "analyzing" ? "review" : step);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#E8EFF7] to-white">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50 shadow-md">
        <div className="container flex items-center gap-3 py-3">
          <button onClick={() => navigate("/")} className="p-1.5 rounded-full hover:bg-white/20 transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <img src={LOGO_WHITE} alt="Polar Air" className="h-7 w-auto" />
          <div>
            <span className="font-bold text-sm block leading-tight">AI Repair Estimate</span>
            <span className="text-[10px] opacity-70">Smart Diagnostic Quote Builder</span>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <img src={LARRY_AVATAR} alt="Larry" className="w-5 h-5 rounded-full object-cover ring-1 ring-white/30" />
            <span className="text-xs text-blue-200 font-medium">Larry</span>
          </div>
        </div>
        {/* Step progress */}
        <div className="container pb-2">
          <div className="flex gap-1">
            {steps.map((s, i) => (
              <div key={s} className="flex-1 flex flex-col items-center gap-0.5">
                <div className={`h-1 w-full rounded-full transition-all ${i <= currentStepIdx ? "bg-white" : "bg-white/30"}`} />
                <span className={`text-[9px] ${i <= currentStepIdx ? "text-white" : "text-white/50"}`}>{stepLabels[i]}</span>
              </div>
            ))}
          </div>
        </div>
      </header>

      <main className="container py-4 flex-1 max-w-lg mx-auto space-y-4">

        {/* ─── STEP: CUSTOMER ─── */}
        {step === "customer" && (
          <>
            <Card>
              <CardContent className="p-4 space-y-3">
                <h2 className="font-bold text-sm text-[#2B5797] flex items-center gap-2">
                  <User className="h-4 w-4" /> Customer Info
                </h2>
                {/* HCP Search — primary method */}
                <div className="space-y-2 pb-1">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-bold text-[8px]">H</span>
                    </div>
                    <p className="text-xs font-semibold text-foreground">Search Housecall Pro</p>
                    <span className="text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-medium">Recommended</span>
                  </div>
                  <Input
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    placeholder="Start typing customer name to search HCP..."
                    className="h-9 text-sm"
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
                </div>
                <CustomerInfoScanner onScanned={handleScanned} />
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <Label className="text-xs">Customer Name</Label>
                    <Input value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="John Smith" className="h-9 text-sm mt-1" />
                  </div>
                  <div className="col-span-2">
                    <Label className="text-xs">Address</Label>
                    <Input value={customerAddress} onChange={e => setCustomerAddress(e.target.value)} placeholder="123 Main St, Phoenix AZ" className="h-9 text-sm mt-1" />
                  </div>
                  <div>
                    <Label className="text-xs">Phone</Label>
                    <Input value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="(480) 555-0100" className="h-9 text-sm mt-1" />
                  </div>
                  <div>
                    <Label className="text-xs">Email</Label>
                    <Input value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} placeholder="john@email.com" className="h-9 text-sm mt-1" />
                  </div>
                </div>
              </CardContent>
            </Card>
            <Button className="w-full bg-[#2B5797] hover:bg-[#1e3f6e]" onClick={() => setStep("photos")}>
              Next: Upload Photos <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </>
        )}

        {/* ─── STEP: PHOTOS ─── */}
        {step === "photos" && (
          <>
            <Card>
              <CardContent className="p-4 space-y-3">
                <h2 className="font-bold text-sm text-[#2B5797] flex items-center gap-2">
                  <Camera className="h-4 w-4" /> Unit Photos
                </h2>
                <p className="text-xs text-muted-foreground">
                  Upload photos of the unit, problem area, data plate, or any visible damage. The AI will analyze them to identify issues and suggest repair items.
                </p>

                {/* Photo grid */}
                {photos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {photos.map((photo, idx) => (
                      <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-gray-200">
                        <img src={photo} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          onClick={() => removePhoto(idx)}
                          className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 hover:bg-red-600 transition-colors"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    {photos.length < 20 && (
                      <button
                        onClick={() => photoInputRef.current?.click()}
                        className="aspect-square rounded-lg border-2 border-dashed border-gray-300 flex flex-col items-center justify-center gap-1 hover:border-[#4472C4] hover:bg-blue-50 transition-colors"
                      >
                        <Plus className="h-5 w-5 text-gray-400" />
                        <span className="text-[10px] text-gray-400">Add</span>
                      </button>
                    )}
                  </div>
                )}

                {photos.length === 0 && (
                  <div className="w-full border-2 border-dashed border-[#4472C4]/40 rounded-xl p-6 flex flex-col items-center gap-4">
                    <div className="w-14 h-14 bg-[#2B5797]/10 rounded-full flex items-center justify-center">
                      <Camera className="h-7 w-7 text-[#2B5797]" />
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-sm text-[#2B5797]">Upload Unit Photos</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Add photos from camera or your photo library</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => photoCameraRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#4472C4]/40 text-xs font-medium text-[#2B5797] hover:bg-blue-50 transition-colors"
                      >
                        <Camera className="h-3.5 w-3.5" /> Camera
                      </button>
                      <button
                        onClick={() => photoInputRef.current?.click()}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#4472C4]/40 text-xs font-medium text-[#2B5797] hover:bg-blue-50 transition-colors"
                      >
                        <ImagePlus className="h-3.5 w-3.5" /> Gallery
                      </button>
                    </div>
                  </div>
                )}

                {/* Camera-only input */}
                <input
                  ref={photoCameraRef}
                  type="file"
                  accept="image/*"
                  multiple
                  capture="environment"
                  className="hidden"
                  onChange={handleAddPhoto}
                />
                {/* Gallery/file input */}
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleAddPhoto}
                />

                {photos.length > 0 && (
                  <p className="text-xs text-center text-muted-foreground">
                    {photos.length}/20 photos added
                  </p>
                )}
              </CardContent>
            </Card>

            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setStep("customer")}>
                <ArrowLeft className="h-4 w-4 mr-2" /> Back
              </Button>
              <Button className="flex-1 bg-[#2B5797] hover:bg-[#1e3f6e]" onClick={() => setStep("notes")}>
                Next: Tech Notes <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </>
        )}

        {/* ─── STEP: TECH NOTES ─── */}
        {step === "notes" && (
          <>
            <Card>
              <CardContent className="p-4 space-y-3">
                <h2 className="font-bold text-sm text-[#2B5797] flex items-center gap-2">
                  <Edit3 className="h-4 w-4" /> Tech Notes & Diagnostics
                </h2>
                <p className="text-xs text-muted-foreground">
                  Describe what you're seeing, symptoms the customer reported, any diagnostic readings (pressures, temperatures, voltages), and your initial assessment.
                </p>
                <textarea
                  value={techNotes}
                  onChange={e => setTechNotes(e.target.value)}
                  placeholder="e.g. Unit not cooling. Capacitor reads 25μF (rated 35μF). Compressor running hot. Customer says it's been struggling for 2 weeks. Outdoor unit is 8 years old, Carrier brand..."
                  className="w-full border rounded-lg px-3 py-2.5 text-sm resize-none h-32 focus:outline-none focus:ring-2 focus:ring-[#4472C4] placeholder:text-gray-400"
                />
                {photos.length === 0 && !techNotes.trim() && (
                  <div className="flex items-start gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg">
                    <AlertCircle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-700">Add photos or tech notes for the best AI results. You can still proceed without them.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setStep("photos")}>
                <ArrowLeft className="h-4 w-4 mr-2" /> Back
              </Button>
              <Button
                className="flex-1 bg-gradient-to-r from-[#2B5797] to-[#4472C4] hover:from-[#1e3f6e] hover:to-[#2B5797] text-white font-semibold"
                onClick={handleAnalyze}
              >
                <img src={LARRY_ESTIMATE} alt="Larry" className="w-4 h-4 rounded-full object-cover mr-2" /> Generate Estimate with Larry
              </Button>
            </div>
          </>
        )}

        {/* ─── STEP: ANALYZING ─── */}
        {step === "analyzing" && (
          <div className="flex flex-col items-center justify-center py-16 gap-6">
            <div className="relative">
              <img src={LARRY_THINKING} alt="Larry thinking" className="w-20 h-20 rounded-full object-cover shadow-lg ring-2 ring-[#2B5797]/20" />
              <div className="absolute inset-0 rounded-full border-4 border-[#2B5797]/20 border-t-[#2B5797] animate-spin" />
            </div>
            <div className="text-center space-y-1">
              <p className="font-bold text-[#2B5797] text-lg">Larry is analyzing...</p>
              <p className="text-sm text-muted-foreground">Reviewing photos and notes</p>
              <p className="text-xs text-muted-foreground">Generating Good / Better / Best repair options</p>
            </div>
            <div className="flex gap-1.5">
              {["Diagnosing issue", "Matching pricebook", "Building tiers"].map((label, i) => (
                <div key={i} className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {label}
                  {i < 2 && <span className="mx-1 text-gray-300">→</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─── STEP: REVIEW ─── */}
        {step === "review" && (!aiResult || !editedTiers || !aiResult.good || !aiResult.better || !aiResult.best) && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-4 flex flex-col items-center gap-3 py-8">
              <AlertCircle className="h-8 w-8 text-red-400" />
              <p className="text-sm text-red-700 font-semibold">AI returned an incomplete response</p>
              <p className="text-xs text-red-600 text-center">The AI couldn't generate all three repair tiers. Please go back and try again with more specific tech notes or additional photos.</p>
              <Button variant="outline" onClick={() => setStep("notes")} className="text-xs">
                <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Back to Notes
              </Button>
            </CardContent>
          </Card>
        )}
        {step === "review" && aiResult && editedTiers && aiResult.good && aiResult.better && aiResult.best && (
          <>
            {/* Diagnosis summary */}
            <Card className="border-[#2B5797]/20 bg-[#2B5797]/5">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <img src={LARRY_ESTIMATE} alt="Larry" className="w-5 h-5 rounded-full object-cover" />
                  <h2 className="font-bold text-sm text-[#2B5797]">Larry's Diagnosis</h2>
                </div>
                <p className="text-xs text-gray-700 leading-relaxed">{aiResult.diagnosis}</p>
                {(aiResult.equipmentInfo.brand || aiResult.equipmentInfo.model) && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {aiResult.equipmentInfo.brand && <Badge variant="secondary" className="text-[10px]">{aiResult.equipmentInfo.brand}</Badge>}
                    {aiResult.equipmentInfo.model && <Badge variant="secondary" className="text-[10px]">{aiResult.equipmentInfo.model}</Badge>}
                    {aiResult.equipmentInfo.age && <Badge variant="secondary" className="text-[10px]">{aiResult.equipmentInfo.age}</Badge>}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Tier selection */}
            <div className="space-y-2">
              <h3 className="font-bold text-sm text-gray-700 px-1">Select & Edit Repair Options</h3>
              {(["good", "better", "best"] as const).map(tier => {
                const colors = TIER_COLORS[tier];
                const tierData = aiResult[tier];
                const items = editedTiers[tier];
                const total = tierTotal(items);
                const isSelected = selectedTier === tier;
                const isExpanded = expandedTier === tier;

                return (
                  <Card
                    key={tier}
                    className={`border-2 transition-all ${isSelected ? colors.selected : colors.border}`}
                  >
                    <CardContent className="p-0">
                      {/* Tier header */}
                      <div
                        className={`flex items-center gap-3 p-3 cursor-pointer ${colors.bg} rounded-t-lg`}
                        onClick={() => {
                          setSelectedTier(tier);
                          setExpandedTier(isExpanded ? null : tier);
                        }}
                      >
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${isSelected ? "border-current bg-current" : "border-gray-300"}`}>
                          {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`font-bold text-sm ${colors.header}`}>{tierData.label}</span>
                            {tier === "better" && (
                              <Badge className="text-[9px] py-0 px-1.5 bg-blue-600 text-white">RECOMMENDED</Badge>
                            )}
                          </div>
                          <p className="text-[10px] text-muted-foreground truncate">{tierData.description}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className={`font-extrabold text-base ${colors.header}`}>${total.toLocaleString()}</span>
                          {isExpanded ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
                        </div>
                      </div>

                      {/* Expandable items editor */}
                      {isExpanded && (
                        <div className="p-3 space-y-2 border-t border-gray-100">
                          {items.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-2 p-2 bg-white rounded-lg border border-gray-100">
                              <div className="flex-1 min-w-0">
                                <input
                                  value={item.name}
                                  onChange={e => updateItem(tier, idx, "name", e.target.value)}
                                  className="w-full text-xs font-medium bg-transparent border-b border-transparent hover:border-gray-300 focus:border-[#4472C4] focus:outline-none py-0.5"
                                />
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[10px] text-gray-400">{item.category}</span>
                                  <span className="text-[10px] text-gray-300">·</span>
                                  <span className="text-[10px] text-gray-500">$</span>
                                  <input
                                    type="number"
                                    value={item.unitPrice}
                                    onChange={e => updateItem(tier, idx, "unitPrice", parseFloat(e.target.value) || 0)}
                                    className="w-16 text-[10px] bg-transparent border-b border-transparent hover:border-gray-300 focus:border-[#4472C4] focus:outline-none"
                                  />
                                  <span className="text-[10px] text-gray-400">each</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                <button onClick={() => updateItem(tier, idx, "qty", Math.max(1, item.qty - 1))} className="w-6 h-6 rounded-full border flex items-center justify-center hover:bg-gray-100">
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="w-5 text-center text-xs font-semibold">{item.qty}</span>
                                <button onClick={() => updateItem(tier, idx, "qty", item.qty + 1)} className="w-6 h-6 rounded-full border flex items-center justify-center hover:bg-gray-100">
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                              <span className="text-xs font-semibold text-[#2B5797] w-14 text-right">
                                ${(item.unitPrice * item.qty).toLocaleString()}
                              </span>
                              <button onClick={() => removeItem(tier, idx)} className="p-1 hover:text-red-500 text-gray-400">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}

                          <button
                            onClick={() => addItem(tier)}
                            className="w-full flex items-center justify-center gap-1.5 py-2 border border-dashed border-gray-300 rounded-lg text-xs text-gray-500 hover:border-[#4472C4] hover:text-[#4472C4] transition-colors"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add Item
                          </button>

                          <div className="flex justify-between items-center pt-1 border-t border-gray-100">
                            <span className="text-xs text-muted-foreground">{items.length} item{items.length !== 1 ? "s" : ""}</span>
                            <span className={`font-bold text-sm ${colors.header}`}>Total: ${total.toLocaleString()}</span>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Save button */}
            <Card className="border-[#2B5797] border-2">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm text-[#2B5797]">
                      {aiResult[selectedTier]?.label ?? selectedTier.charAt(0).toUpperCase() + selectedTier.slice(1)} — ${tierTotal(editedTiers[selectedTier] ?? []).toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground">{(editedTiers[selectedTier] ?? []).length} item{(editedTiers[selectedTier] ?? []).length !== 1 ? "s" : ""} selected</p>
                  </div>
                  <Badge className="bg-[#2B5797] text-white text-xs">{selectedTier.toUpperCase()}</Badge>
                </div>
                <Button
                  className="w-full bg-[#2B5797] hover:bg-[#1e3f6e]"
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <FileText className="h-4 w-4 mr-2" />}
                  Save Repair Estimate
                </Button>
                <p className="text-[10px] text-center text-muted-foreground">
                  You can generate a PDF after saving
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>
    </div>
  );
}
