import { useState, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useLocation } from "wouter";
import {
  Camera, ImagePlus, ArrowLeft, ArrowRight, Loader2, X, Upload,
  CheckCircle2, AlertTriangle, XCircle, Thermometer, Zap, Wind,
  Shield, Star, User, MapPin, Phone, Mail, Home as HomeIcon,
  Wrench, Eye, FileText
} from "lucide-react";
import { LARRY_AVATAR, LARRY_THINKING } from "../../../shared/larry";

import { LOGO_WHITE } from "../../../shared/logos";
import HCPCustomerLookup from "@/components/HCPCustomerLookup";

const STEPS = ["Customer", "Photos & AI", "System Info", "Condition", "Review"];

const CONDITION_COMPONENTS = [
  { key: "compressor", label: "Compressor", icon: Zap },
  { key: "condenserCoil", label: "Condenser Coil", icon: Wind },
  { key: "evaporatorCoil", label: "Evaporator Coil", icon: Thermometer },
  { key: "blowerMotor", label: "Blower Motor", icon: Wind },
  { key: "electrical", label: "Electrical", icon: Zap },
  { key: "ductwork", label: "Ductwork", icon: Wind },
  { key: "thermostat", label: "Thermostat", icon: Thermometer },
  { key: "refrigerantLines", label: "Refrigerant Lines", icon: Shield },
  { key: "drainLine", label: "Drain Line", icon: Wind },
  { key: "airFilter", label: "Air Filter", icon: Shield },
];

const RATING_LABELS = ["", "Critical", "Poor", "Fair", "Good", "Excellent"];
const RATING_COLORS = ["", "text-red-600 bg-red-50 border-red-200", "text-orange-600 bg-orange-50 border-orange-200", "text-amber-600 bg-amber-50 border-amber-200", "text-blue-600 bg-blue-50 border-blue-200", "text-green-600 bg-green-50 border-green-200"];

// Image compression utility
function compressImage(file: File, maxDim = 1024, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const blobCopy = new Blob([file], { type: file.type });
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not supported"));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(blobCopy);
  });
}

export default function NewInspection() {
  const [, navigate] = useLocation();
  const [step, setStep] = useState(0);

  // Customer info
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [propertyType, setPropertyType] = useState("");

  // Photos
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoThumbs, setPhotoThumbs] = useState<string[]>([]);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  // AI analysis results
  const [aiAnalysisResult, setAiAnalysisResult] = useState<any>(null);
  const [analyzing, setAnalyzing] = useState(false);

  // System info
  const [systemBrand, setSystemBrand] = useState("");
  const [systemModel, setSystemModel] = useState("");
  const [systemSerial, setSystemSerial] = useState("");
  const [systemAge, setSystemAge] = useState("");
  const [systemTonnage, setSystemTonnage] = useState("");
  const [refrigerantType, setRefrigerantType] = useState("");
  const [systemType, setSystemType] = useState("");
  const [systemLocation, setSystemLocation] = useState("");

  // Condition ratings
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [overallRating, setOverallRating] = useState("");
  const [overallNotes, setOverallNotes] = useState("");

  // AI written analysis
  const [aiAnalysis, setAiAnalysis] = useState("");
  const [aiRecommendations, setAiRecommendations] = useState("");
  const [generatingAnalysis, setGeneratingAnalysis] = useState(false);

  // Customer photo scan
  const customerCameraRef = useRef<HTMLInputElement>(null);
  const customerGalleryRef = useRef<HTMLInputElement>(null);
  const [customerScanning, setCustomerScanning] = useState(false);

  const analyzePhotosMut = trpc.inspection.analyzePhotos.useMutation();
  const generateAnalysisMut = trpc.inspection.generateAnalysis.useMutation();
  const createReportMut = trpc.inspection.create.useMutation();
  const customerPhotoMut = trpc.customerPhoto.analyze.useMutation();

  // Handle photo upload
  const handlePhotoUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const safeCopies = files.map(f => new Blob([f], { type: f.type }) as File);
    e.target.value = "";

    const newPhotos: string[] = [];
    const newThumbs: string[] = [];

    for (const file of safeCopies) {
      try {
        const compressed = await compressImage(file);
        newPhotos.push(compressed);
        newThumbs.push(compressed);
      } catch (err) {
        console.error("Failed to compress photo:", err);
      }
    }

    setPhotos(prev => [...prev, ...newPhotos]);
    setPhotoThumbs(prev => [...prev, ...newThumbs]);
    toast.success(`${newPhotos.length} photo(s) added`);
  }, []);

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
    setPhotoThumbs(prev => prev.filter((_, i) => i !== index));
  };

  // Run AI analysis on photos
  const runAiAnalysis = async () => {
    if (photos.length === 0) {
      toast.error("Please add at least one photo first");
      return;
    }
    setAnalyzing(true);
    try {
      const result = await analyzePhotosMut.mutateAsync({ photos });
      setAiAnalysisResult(result);

      // Pre-fill system info from AI
      if (result.systemInfo) {
        const si = result.systemInfo;
        if (si.brand) setSystemBrand(si.brand);
        if (si.model) setSystemModel(si.model);
        if (si.serial) setSystemSerial(si.serial);
        if (si.age) setSystemAge(si.age);
        if (si.tonnage) setSystemTonnage(si.tonnage);
        if (si.refrigerantType) setRefrigerantType(si.refrigerantType);
        if (si.systemType) setSystemType(si.systemType);
        if (si.location) setSystemLocation(si.location);
      }

      // Pre-fill condition ratings
      if (result.conditionRatings) {
        setRatings(result.conditionRatings);
      }
      if (result.overallRating) {
        setOverallRating(result.overallRating);
      }

      toast.success("AI analysis complete — system info and ratings pre-filled!");
      setStep(2); // Move to System Info step
    } catch (err: any) {
      toast.error(err.message || "AI analysis failed");
    } finally {
      setAnalyzing(false);
    }
  };

  // Generate written analysis
  const runGenerateAnalysis = async () => {
    setGeneratingAnalysis(true);
    try {
      const result = await generateAnalysisMut.mutateAsync({
        systemInfo: {
          brand: systemBrand, model: systemModel, serial: systemSerial,
          age: systemAge, tonnage: systemTonnage, refrigerantType,
          systemType, location: systemLocation,
        },
        conditionRatings: ratings,
        overallRating,
        overallNotes,
      });
      // Store the full enriched result as JSON for rich rendering
      const enrichedAnalysis = JSON.stringify({
        analysis: result.analysis || "",
        physicalObservations: result.physicalObservations || [],
        primaryIssues: result.primaryIssues || [],
        performanceAnalysis: result.performanceAnalysis || "",
        overallAssessment: result.overallAssessment || "",
      });
      const enrichedRecommendations = JSON.stringify({
        recommendations: result.recommendations || "",
        replacementRecommended: result.replacementRecommended || false,
        replacementReasons: result.replacementReasons || [],
        replacementSummary: result.replacementSummary || "",
      });
      setAiAnalysis(enrichedAnalysis);
      setAiRecommendations(enrichedRecommendations);
      toast.success("Analysis generated!");
    } catch (err: any) {
      toast.error(err.message || "Failed to generate analysis");
    } finally {
      setGeneratingAnalysis(false);
    }
  };

  // Handle customer photo scan
  const handleCustomerPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const safeCopy = new Blob([file], { type: file.type }) as File;
    e.target.value = "";
    setCustomerScanning(true);
    try {
      const compressed = await compressImage(safeCopy);
      const result = await customerPhotoMut.mutateAsync({ imageBase64: compressed });
      if (result.name) setCustomerName(result.name);
      if (result.address) setCustomerAddress(result.address);
      if (result.phone) setCustomerPhone(result.phone);
      if (result.email) setCustomerEmail(result.email);
      toast.success("Customer info extracted!");
    } catch (err: any) {
      toast.error("Failed to scan document");
    } finally {
      setCustomerScanning(false);
    }
  };

  // Save report
  const saveReport = async () => {
    try {
      const report = await createReportMut.mutateAsync({
        customerName, customerAddress, customerPhone, customerEmail, propertyType,
        systemBrand, systemModel, systemSerial, systemAge, systemTonnage,
        refrigerantType, systemType, systemLocation,
        conditionRatings: ratings,
        overallRating, overallNotes,
        aiAnalysis, aiRecommendations,
      });
      toast.success("Inspection report saved!");
      navigate(`/inspection/${report.shareId}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to save report");
    }
  };

  const avgRating = Object.values(ratings).length > 0
    ? (Object.values(ratings).reduce((a, b) => a + b, 0) / Object.values(ratings).length).toFixed(1)
    : "N/A";

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#E8EFF7] to-white">
      {/* Header */}
      <header className="bg-[#2B5797] text-white px-4 py-3 flex items-center gap-3 shadow-md sticky top-0 z-50">
        <Button variant="ghost" size="icon" className="text-white hover:bg-white/20" onClick={() => navigate("/")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <img src={LOGO_WHITE} alt="Polar Air" className="h-7" />
        <h1 className="font-bold text-sm flex-1">New Inspection Report</h1>
      </header>

      {/* Step Indicator */}
      <div className="px-4 py-3 bg-white border-b">
        <div className="flex items-center gap-1 max-w-lg mx-auto">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center flex-1">
              <button
                onClick={() => i <= step ? setStep(i) : null}
                className={`flex items-center gap-1 text-xs font-medium transition-colors ${
                  i === step ? "text-[#2B5797]" : i < step ? "text-green-600" : "text-gray-400"
                }`}
              >
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border-2 ${
                  i === step ? "border-[#2B5797] bg-[#2B5797] text-white" :
                  i < step ? "border-green-500 bg-green-500 text-white" :
                  "border-gray-300 text-gray-400"
                }`}>
                  {i < step ? "✓" : i + 1}
                </span>
                <span className="hidden sm:inline">{s}</span>
              </button>
              {i < STEPS.length - 1 && <div className={`flex-1 h-0.5 mx-1 ${i < step ? "bg-green-500" : "bg-gray-200"}`} />}
            </div>
          ))}
        </div>
      </div>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-4">

        {/* ===== STEP 0: Customer Info ===== */}
        {step === 0 && (
          <>
            <div className="text-center mb-2">
              <User className="h-8 w-8 text-[#2B5797] mx-auto mb-2" />
              <h2 className="text-lg font-bold text-[#2B5797]">Customer Information</h2>
              <p className="text-sm text-muted-foreground">Scan a work order or enter manually</p>
            </div>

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

            {/* Photo scan */}
            <Card className="border-dashed border-2 border-[#4472C4]/30 bg-[#E8EFF7]/30">
              <CardContent className="p-4 text-center">
                <Camera className="h-6 w-6 text-[#4472C4] mx-auto mb-2" />
                <p className="text-sm font-medium text-[#2B5797] mb-3">Scan Work Order / Invoice</p>
                <div className="flex gap-2 justify-center">
                  <input ref={customerCameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleCustomerPhoto} />
                  <input ref={customerGalleryRef} type="file" accept="image/*" className="hidden" onChange={handleCustomerPhoto} />
                  <Button size="sm" variant="outline" onClick={() => customerCameraRef.current?.click()} disabled={customerScanning}>
                    {customerScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4 mr-1" />}
                    Camera
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => customerGalleryRef.current?.click()} disabled={customerScanning}>
                    <ImagePlus className="h-4 w-4 mr-1" /> Gallery
                  </Button>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-3">
              <div>
                <Label className="text-xs font-medium">Customer Name</Label>
                <Input value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="John Smith" />
              </div>
              <div>
                <Label className="text-xs font-medium">Address</Label>
                <Input value={customerAddress} onChange={e => setCustomerAddress(e.target.value)} placeholder="123 Main St, Phoenix, AZ 85001" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium">Phone</Label>
                  <Input value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="(480) 555-1234" />
                </div>
                <div>
                  <Label className="text-xs font-medium">Email</Label>
                  <Input value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} placeholder="john@email.com" />
                </div>
              </div>
              <div>
                <Label className="text-xs font-medium">Property Type</Label>
                <div className="flex gap-2 mt-1">
                  {["Single Family", "Townhouse", "Condo", "Mobile Home", "Commercial"].map(t => (
                    <Button key={t} size="sm" variant={propertyType === t ? "default" : "outline"}
                      className={propertyType === t ? "bg-[#2B5797]" : ""}
                      onClick={() => setPropertyType(t)}>
                      <span className="text-xs">{t}</span>
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <Button className="w-full bg-[#2B5797] hover:bg-[#1e3f6e]" onClick={() => setStep(1)}>
              Next: Site Photos <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </>
        )}

        {/* ===== STEP 1: Photos & AI Analysis ===== */}
        {step === 1 && (
          <>
            <div className="text-center mb-2">
              <Camera className="h-8 w-8 text-[#2B5797] mx-auto mb-2" />
              <h2 className="text-lg font-bold text-[#2B5797]">Site Photos</h2>
              <p className="text-sm text-muted-foreground">Upload photos of the system — AI will analyze everything</p>
            </div>

            <Card className="border-dashed border-2 border-[#4472C4]/30 bg-[#E8EFF7]/30">
              <CardContent className="p-4">
                <div className="text-center mb-3">
                  <Upload className="h-6 w-6 text-[#4472C4] mx-auto mb-2" />
                  <p className="text-sm font-medium text-[#2B5797]">Add System Photos</p>
                  <p className="text-xs text-muted-foreground">Data plates, outdoor unit, indoor unit, attic, ductwork, electrical panel</p>
                </div>
                <div className="flex gap-2 justify-center">
                  <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoUpload} />
                  <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoUpload} />
                  <Button size="sm" variant="outline" onClick={() => cameraRef.current?.click()}>
                    <Camera className="h-4 w-4 mr-1" /> Camera
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => galleryRef.current?.click()}>
                    <ImagePlus className="h-4 w-4 mr-1" /> Gallery
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Photo grid */}
            {photoThumbs.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photoThumbs.map((thumb, i) => (
                  <div key={i} className="relative aspect-square rounded-lg overflow-hidden border">
                    <img src={thumb} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                    <button onClick={() => removePhoto(i)} className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5">
                      <X className="h-3 w-3" />
                    </button>
                    <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[9px] px-1.5 py-0.5 rounded">{i + 1}</span>
                  </div>
                ))}
              </div>
            )}

            <p className="text-sm text-center text-muted-foreground">{photos.length} photo(s) added</p>

            {/* AI Analysis button */}
            <Button
              className="w-full bg-gradient-to-r from-[#2B5797] to-[#4472C4] hover:from-[#1e3f6e] hover:to-[#3561a3] text-white"
              onClick={runAiAnalysis}
              disabled={analyzing || photos.length === 0}
            >
              {analyzing ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Analyzing {photos.length} photos...</>
              ) : (
                <><img src={LARRY_THINKING} alt="Larry" className="w-4 h-4 rounded-full object-cover mr-2" /> Larry, Analyze Photos</>
              )}
            </Button>

            {/* AI Results Preview */}
            {aiAnalysisResult && (
              <Card className="border-green-200 bg-green-50">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                    <span className="font-semibold text-green-700 text-sm">Larry's Analysis Complete</span>
                  </div>

                  {aiAnalysisResult.observations?.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-green-800 mb-1">Observations:</p>
                      {aiAnalysisResult.observations.map((obs: string, i: number) => (
                        <p key={i} className="text-xs text-green-700 flex items-start gap-1">
                          <Eye className="h-3 w-3 mt-0.5 flex-shrink-0" /> {obs}
                        </p>
                      ))}
                    </div>
                  )}

                  {aiAnalysisResult.concerns?.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-amber-800 mb-1">Concerns:</p>
                      {aiAnalysisResult.concerns.map((c: string, i: number) => (
                        <p key={i} className="text-xs text-amber-700 flex items-start gap-1">
                          <AlertTriangle className="h-3 w-3 mt-0.5 flex-shrink-0" /> {c}
                        </p>
                      ))}
                    </div>
                  )}

                  <Button size="sm" className="w-full bg-green-600 hover:bg-green-700" onClick={() => setStep(2)}>
                    Continue to System Info <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                </CardContent>
              </Card>
            )}

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setStep(0)}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => setStep(2)}>
                Skip AI <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </>
        )}

        {/* ===== STEP 2: System Info ===== */}
        {step === 2 && (
          <>
            <div className="text-center mb-2">
              <Wrench className="h-8 w-8 text-[#2B5797] mx-auto mb-2" />
              <h2 className="text-lg font-bold text-[#2B5797]">System Information</h2>
              <p className="text-sm text-muted-foreground">{aiAnalysisResult ? "AI pre-filled — verify and adjust" : "Enter system details manually"}</p>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium">Brand</Label>
                  <Input value={systemBrand} onChange={e => setSystemBrand(e.target.value)} placeholder="Carrier, Lennox, etc." />
                </div>
                <div>
                  <Label className="text-xs font-medium">Model Number</Label>
                  <Input value={systemModel} onChange={e => setSystemModel(e.target.value)} placeholder="24ACC636A003" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium">Serial Number</Label>
                  <Input value={systemSerial} onChange={e => setSystemSerial(e.target.value)} placeholder="1234567890" />
                </div>
                <div>
                  <Label className="text-xs font-medium">System Age</Label>
                  <Input value={systemAge} onChange={e => setSystemAge(e.target.value)} placeholder="15 years" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium">Tonnage</Label>
                  <Input value={systemTonnage} onChange={e => setSystemTonnage(e.target.value)} placeholder="3.0" />
                </div>
                <div>
                  <Label className="text-xs font-medium">Refrigerant Type</Label>
                  <Input value={refrigerantType} onChange={e => setRefrigerantType(e.target.value)} placeholder="R-410A" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium">System Type</Label>
                  <select className="w-full border rounded-md px-3 py-2 text-sm" value={systemType} onChange={e => setSystemType(e.target.value)}>
                    <option value="">Select...</option>
                    <option>Gas Split</option>
                    <option>Heat Pump Split</option>
                    <option>Package Unit</option>
                    <option>Mini Split</option>
                    <option>Mobile Home</option>
                  </select>
                </div>
                <div>
                  <Label className="text-xs font-medium">Location</Label>
                  <select className="w-full border rounded-md px-3 py-2 text-sm" value={systemLocation} onChange={e => setSystemLocation(e.target.value)}>
                    <option value="">Select...</option>
                    <option>Rooftop</option>
                    <option>Side Yard</option>
                    <option>Backyard</option>
                    <option>Attic</option>
                    <option>Closet</option>
                    <option>Garage</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
              <Button className="flex-1 bg-[#2B5797] hover:bg-[#1e3f6e]" onClick={() => setStep(3)}>
                Next: Condition <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </>
        )}

        {/* ===== STEP 3: Condition Ratings ===== */}
        {step === 3 && (
          <>
            <div className="text-center mb-2">
              <Star className="h-8 w-8 text-[#2B5797] mx-auto mb-2" />
              <h2 className="text-lg font-bold text-[#2B5797]">Condition Assessment</h2>
              <p className="text-sm text-muted-foreground">{aiAnalysisResult ? "AI pre-rated — adjust as needed" : "Rate each component 1-5"}</p>
            </div>

            <div className="space-y-2">
              {CONDITION_COMPONENTS.map(({ key, label, icon: Icon }) => {
                const rating = ratings[key] || 0;
                return (
                  <Card key={key} className={`${rating > 0 ? "border-l-4" : ""} ${
                    rating >= 4 ? "border-l-green-500" : rating >= 3 ? "border-l-amber-500" : rating >= 1 ? "border-l-red-500" : ""
                  }`}>
                    <CardContent className="p-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Icon className="h-4 w-4 text-[#4472C4]" />
                        <span className="text-sm font-medium flex-1">{label}</span>
                        {rating > 0 && (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${RATING_COLORS[rating]}`}>
                            {RATING_LABELS[rating]}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map(v => (
                          <button
                            key={v}
                            onClick={() => setRatings(prev => ({ ...prev, [key]: v }))}
                            className={`flex-1 py-1.5 rounded text-xs font-bold transition-all ${
                              rating === v
                                ? v >= 4 ? "bg-green-500 text-white" : v >= 3 ? "bg-amber-500 text-white" : "bg-red-500 text-white"
                                : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                            }`}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Overall Rating */}
            <Card className="bg-[#E8EFF7]">
              <CardContent className="p-4">
                <h3 className="font-semibold text-[#2B5797] text-sm mb-3">Overall System Assessment</h3>
                <div className="flex gap-2 mb-3">
                  {[
                    { value: "good", label: "Good", icon: CheckCircle2, color: "bg-green-500" },
                    { value: "fair", label: "Fair", icon: AlertTriangle, color: "bg-amber-500" },
                    { value: "poor", label: "Poor", icon: XCircle, color: "bg-red-500" },
                  ].map(o => (
                    <Button
                      key={o.value}
                      variant={overallRating === o.value ? "default" : "outline"}
                      className={`flex-1 ${overallRating === o.value ? o.color : ""}`}
                      onClick={() => setOverallRating(o.value)}
                    >
                      <o.icon className="h-4 w-4 mr-1" /> {o.label}
                    </Button>
                  ))}
                </div>
                <Textarea
                  value={overallNotes}
                  onChange={e => setOverallNotes(e.target.value)}
                  placeholder="Additional notes about the system condition..."
                  rows={3}
                />
              </CardContent>
            </Card>

            {/* Generate AI Analysis */}
            <Button
              className="w-full bg-gradient-to-r from-[#2B5797] to-[#4472C4]"
              onClick={runGenerateAnalysis}
              disabled={generatingAnalysis || !overallRating}
            >
              {generatingAnalysis ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Generating Analysis...</>
              ) : (
                <><img src={LARRY_THINKING} alt="Larry" className="w-4 h-4 rounded-full object-cover mr-2" /> Larry, Generate Analysis</>
              )}
            </Button>

            {aiAnalysis && (() => {
              // Try to parse enriched JSON format
              let enrichedAnalysis: any = null;
              let enrichedRecs: any = null;
              try { enrichedAnalysis = JSON.parse(aiAnalysis); } catch { /* plain text */ }
              try { enrichedRecs = JSON.parse(aiRecommendations); } catch { /* plain text */ }
              const analysisText = enrichedAnalysis?.analysis || aiAnalysis;
              const recsText = enrichedRecs?.recommendations || aiRecommendations;
              return (
                <Card className="border-[#2B5797]/20">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center gap-2 mb-1">
                      <img src={LARRY_AVATAR} alt="Larry" className="w-4 h-4 rounded-full object-cover" />
                      <span className="text-xs font-bold text-[#2B5797]">Larry's Report Preview</span>
                    </div>
                    {enrichedAnalysis?.overallAssessment && (
                      <div className="bg-[#E8EFF7] rounded-lg p-3">
                        <h4 className="text-xs font-bold text-[#2B5797] mb-1">Overall Assessment</h4>
                        <p className="text-xs text-gray-700 leading-relaxed">{enrichedAnalysis.overallAssessment.substring(0, 300)}...</p>
                      </div>
                    )}
                    <div>
                      <h4 className="text-xs font-bold text-[#2B5797] mb-1">Analysis (editable)</h4>
                      <Textarea value={analysisText} onChange={e => {
                        if (enrichedAnalysis) {
                          setAiAnalysis(JSON.stringify({ ...enrichedAnalysis, analysis: e.target.value }));
                        } else {
                          setAiAnalysis(e.target.value);
                        }
                      }} rows={4} className="text-xs" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-green-700 mb-1">Recommendations (editable)</h4>
                      <Textarea value={recsText} onChange={e => {
                        if (enrichedRecs) {
                          setAiRecommendations(JSON.stringify({ ...enrichedRecs, recommendations: e.target.value }));
                        } else {
                          setAiRecommendations(e.target.value);
                        }
                      }} rows={4} className="text-xs" />
                    </div>
                    {enrichedAnalysis?.physicalObservations?.length > 0 && (
                      <p className="text-[10px] text-muted-foreground">+ {enrichedAnalysis.physicalObservations.length} physical observations, {enrichedAnalysis.primaryIssues?.length || 0} primary issues identified</p>
                    )}
                  </CardContent>
                </Card>
              );
            })()}

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setStep(2)}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
              <Button className="flex-1 bg-[#2B5797] hover:bg-[#1e3f6e]" onClick={() => setStep(4)}>
                Review <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </>
        )}

        {/* ===== STEP 4: Review & Save ===== */}
        {step === 4 && (
          <>
            <div className="text-center mb-2">
              <FileText className="h-8 w-8 text-[#2B5797] mx-auto mb-2" />
              <h2 className="text-lg font-bold text-[#2B5797]">Review Report</h2>
            </div>

            {/* Customer Summary */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-2 flex items-center gap-2">
                  <User className="h-4 w-4" /> Customer
                </h3>
                <div className="text-sm space-y-1">
                  {customerName && <p><strong>{customerName}</strong></p>}
                  {customerAddress && <p className="text-muted-foreground">{customerAddress}</p>}
                  {customerPhone && <p className="text-muted-foreground">{customerPhone}</p>}
                </div>
              </CardContent>
            </Card>

            {/* System Summary */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-2 flex items-center gap-2">
                  <Wrench className="h-4 w-4" /> System
                </h3>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  {systemBrand && <><span className="text-muted-foreground">Brand:</span><span>{systemBrand}</span></>}
                  {systemModel && <><span className="text-muted-foreground">Model:</span><span>{systemModel}</span></>}
                  {systemAge && <><span className="text-muted-foreground">Age:</span><span>{systemAge}</span></>}
                  {systemTonnage && <><span className="text-muted-foreground">Tonnage:</span><span>{systemTonnage} tons</span></>}
                  {refrigerantType && <><span className="text-muted-foreground">Refrigerant:</span><span>{refrigerantType}</span></>}
                  {systemType && <><span className="text-muted-foreground">Type:</span><span>{systemType}</span></>}
                  {systemLocation && <><span className="text-muted-foreground">Location:</span><span>{systemLocation}</span></>}
                </div>
              </CardContent>
            </Card>

            {/* Ratings Summary */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-bold text-[#2B5797] mb-2 flex items-center gap-2">
                  <Star className="h-4 w-4" /> Condition Ratings
                </h3>
                <div className="text-center mb-3">
                  <span className={`text-3xl font-extrabold ${
                    overallRating === "good" ? "text-green-600" :
                    overallRating === "fair" ? "text-amber-600" :
                    overallRating === "poor" ? "text-red-600" : "text-gray-400"
                  }`}>{avgRating}/5</span>
                  <span className={`ml-2 text-sm font-bold px-2 py-0.5 rounded ${
                    overallRating === "good" ? "bg-green-100 text-green-700" :
                    overallRating === "fair" ? "bg-amber-100 text-amber-700" :
                    overallRating === "poor" ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-500"
                  }`}>{overallRating ? overallRating.charAt(0).toUpperCase() + overallRating.slice(1) : "Not rated"}</span>
                </div>
                <div className="space-y-1">
                  {Object.entries(ratings).filter(([_, v]) => v > 0).map(([key, val]) => (
                    <div key={key} className="flex items-center gap-2 text-xs">
                      <span className="flex-1 text-muted-foreground capitalize">{key.replace(/([A-Z])/g, " $1").trim()}</span>
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map(i => (
                          <div key={i} className={`w-3 h-3 rounded-full ${i <= val ? (val >= 4 ? "bg-green-500" : val >= 3 ? "bg-amber-500" : "bg-red-500") : "bg-gray-200"}`} />
                        ))}
                      </div>
                      <span className="w-6 text-right font-medium">{val}/5</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* AI Analysis Preview */}
            {aiAnalysis && (() => {
              let enriched: any = null;
              try { enriched = JSON.parse(aiAnalysis); } catch { /* plain text */ }
              const previewText = enriched?.overallAssessment || enriched?.analysis || aiAnalysis;
              return (
                <Card className="border-[#2B5797]/20">
                  <CardContent className="p-4">
                    <h3 className="text-sm font-bold text-[#2B5797] mb-2 flex items-center gap-2">
                      <img src={LARRY_AVATAR} alt="Larry" className="w-4 h-4 rounded-full object-cover" /> Larry's Analysis
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{previewText.substring(0, 300)}...</p>
                    {enriched?.physicalObservations?.length > 0 && (
                      <p className="text-[10px] text-muted-foreground mt-2">Includes {enriched.physicalObservations.length} observations, {enriched.primaryIssues?.length || 0} issues identified</p>
                    )}
                  </CardContent>
                </Card>
              );
            })()}

            {/* Photos count */}
            <p className="text-sm text-center text-muted-foreground">{photos.length} photo(s) attached</p>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setStep(3)}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Back
              </Button>
              <Button
                className="flex-1 bg-[#2B5797] hover:bg-[#1e3f6e]"
                onClick={saveReport}
                disabled={createReportMut.isPending}
              >
                {createReportMut.isPending ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Saving...</>
                ) : (
                  <><CheckCircle2 className="h-4 w-4 mr-2" /> Save Report</>
                )}
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
