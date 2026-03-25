import { useState, useMemo, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useLocation } from "wouter";
import {
  FileText, Home, CloudHail, Building2, Wrench,
  Plus, Trash2, ArrowLeft, ArrowRight, Save, Download,
  ChevronDown, ChevronUp, Loader2, Eye,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────

type DocType = "replacement" | "duct_cleaning" | "hail_damage" | "new_construction";

interface CustomerInfo {
  name: string;
  address: string;
  phone: string;
  email: string;
}

// ─── Replacement Form State ──────────────────────────────────────

interface ReplacementOption {
  tier: string;
  badge: string;
  brand: string;
  model: string;
  seer2: number;
  tonnage: number;
  refrigerant: string;
  description: string;
  originalPrice: number;
  discountLabel: string;
  discountAmount: number;
  finalPrice: number;
  features: string[];
}

interface ReplacementFormState {
  existingBrand: string;
  existingModel: string;
  existingTonnage: string;
  existingRefrigerant: string;
  existingAge: string;
  existingLocation: string;
  options: ReplacementOption[];
  complimentaryAddOns: string[];
  taxCreditNote: string;
  scopeItems: string[];
  exclusions: string[];
  terms: string[];
  referredBy: string;
}

// ─── Duct Cleaning Form State ────────────────────────────────────

interface DuctCleaningTier {
  name: string;
  badge: string;
  price: number;
  scopeItems: string[];
  description: string;
}

interface DuctCleaningAddOn {
  name: string;
  price: number;
  description: string;
}

interface DuctCleaningFormState {
  squareFootage: string;
  numSystems: string;
  numStories: string;
  numBedrooms: string;
  propertyType: string;
  tiers: DuctCleaningTier[];
  addOnRecommendations: DuctCleaningAddOn[];
  exclusions: string[];
  warrantyInfo: string;
  referredBy: string;
}

// ─── Hail Damage Form State ─────────────────────────────────────

interface HailEquipment {
  unitLabel: string;
  manufacturer: string;
  model: string;
  serial: string;
  type: string;
  size: string;
  refrigerant: string;
  electricalSpecs: string;
  approxAge: string;
  location: string;
}

interface HailMeasurement {
  parameter: string;
  value: string;
  normalRange: string;
  status: string;
}

interface HailDamageFormState {
  referredBy: string;
  referredByCompany: string;
  equipment: HailEquipment[];
  findings: string[];
  measurements: HailMeasurement[];
  repairAttemptNotes: string;
  recommendations: string[];
  causeOfDamage: string;
  disclaimer: string;
}

// ─── New Construction Form State ─────────────────────────────────

interface ConstructionEquipmentSpec {
  label: string;
  brand: string;
  model: string;
  specs: string;
}

interface ConstructionLineItem {
  description: string;
  amount: number;
}

interface NewConstructionFormState {
  projectName: string;
  projectAddress: string;
  lotNumber: string;
  builder: string;
  equipmentSpecs: ConstructionEquipmentSpec[];
  roughInScope: string[];
  trimOutScope: string[];
  startupScope: string[];
  testingScope: string[];
  materialsIncluded: string[];
  totalPrice: number;
  lineItems: ConstructionLineItem[];
  exclusions: string[];
  terms: string[];
}

// ─── Defaults ────────────────────────────────────────────────────

const DEFAULT_EXCLUSIONS_REPLACEMENT = [
  "Ductwork modifications beyond existing connections",
  "Electrical panel upgrades or rewiring",
  "Structural modifications to accommodate new equipment",
  "Permit fees (if required by local jurisdiction)",
  "Asbestos or hazardous material abatement",
];

const DEFAULT_TERMS_REPLACEMENT = [
  "50% deposit required to schedule installation",
  "Balance due upon completion of installation",
  "Estimate valid for 30 days from date of issue",
  "All work performed in accordance with Arizona state licensing requirements",
  "Manufacturer warranty applies to all equipment installed",
];

const DEFAULT_SCOPE_REPLACEMENT = [
  "Remove and dispose of existing HVAC equipment",
  "Install new condenser unit on existing pad/stand",
  "Install new indoor unit (air handler, coil, or furnace)",
  "Connect refrigerant lines and perform vacuum/charge",
  "Connect electrical and thermostat wiring",
  "System startup, testing, and calibration",
  "Clean up work area and haul away old equipment",
  "Register manufacturer warranty",
];

const DEFAULT_DUCT_TIERS: DuctCleaningTier[] = [
  {
    name: "Basic",
    badge: "Not Recommended",
    price: 299,
    description: "Standard air duct cleaning for basic maintenance.",
    scopeItems: [
      "Clean all supply and return air ducts",
      "Clean all registers and grilles",
      "Basic HVAC system inspection",
    ],
  },
  {
    name: "Standard",
    badge: "Recommended",
    price: 499,
    description: "Comprehensive cleaning with sanitization for improved air quality.",
    scopeItems: [
      "Everything in Basic, plus:",
      "Sanitize all ductwork with EPA-approved antimicrobial",
      "Clean blower motor and housing",
      "Clean evaporator coil (accessible)",
      "Replace standard air filter",
    ],
  },
  {
    name: "Premium",
    badge: "Best Value",
    price: 799,
    description: "Complete duct system overhaul with maximum air quality improvement.",
    scopeItems: [
      "Everything in Standard, plus:",
      "UV light sanitization treatment",
      "Dryer vent cleaning",
      "Complete HVAC system inspection and tune-up",
      "HEPA air filter upgrade",
      "Before/after air quality documentation",
    ],
  },
];

const DEFAULT_EXCLUSIONS_DUCT = [
  "Ductwork repair or replacement",
  "Mold remediation (if discovered)",
  "Asbestos abatement",
  "Access panel installation",
];

const DEFAULT_HAIL_DISCLAIMER = "This report documents the operational status and physical condition of the HVAC equipment at the time of inspection. Findings are based on visual observation and standard field measurements. This report does not constitute a guarantee of future performance or a warranty of any kind. Recommendations are provided as professional guidance and should be reviewed with the property owner before any work is authorized.";

const DEFAULT_CONSTRUCTION_ROUGH_IN = [
  "Install all supply and return ductwork per mechanical plan",
  "Install refrigerant line sets with proper insulation",
  "Install condensate drain lines with proper pitch",
  "Install gas piping (if applicable)",
  "Install electrical whips and disconnects",
  "Install thermostat wiring",
  "Coordinate with framing and electrical trades",
];

const DEFAULT_CONSTRUCTION_TRIM_OUT = [
  "Set and secure indoor equipment",
  "Set and secure outdoor condenser unit",
  "Connect all refrigerant lines and perform pressure test",
  "Connect all electrical connections",
  "Install and program thermostat",
  "Install all registers, grilles, and return air grilles",
];

const DEFAULT_CONSTRUCTION_STARTUP = [
  "Evacuate and charge refrigerant system",
  "Verify proper airflow at all registers",
  "Calibrate thermostat and verify operation",
  "Test all safety controls and switches",
  "Document system performance readings",
];

const DEFAULT_CONSTRUCTION_EXCLUSIONS = [
  "Ductwork modifications after rough-in inspection",
  "Electrical panel or service upgrades",
  "Gas line from meter to equipment (unless specified)",
  "Structural modifications or framing",
  "Permit fees",
];

const DEFAULT_CONSTRUCTION_TERMS = [
  "Progress payments: 40% at rough-in, 40% at trim-out, 20% at startup",
  "Estimate valid for 30 days from date of issue",
  "Schedule subject to availability and weather conditions",
  "All work per Arizona mechanical code and manufacturer specifications",
];

// ─── Helper Components ───────────────────────────────────────────

function StringListEditor({ items, onChange, placeholder, label }: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
  label?: string;
}) {
  const [newItem, setNewItem] = useState("");
  return (
    <div className="space-y-2">
      {label && <label className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</label>}
      {items.map((item, i) => (
        <div key={i} className="flex gap-2 items-start">
          <Textarea
            value={item}
            onChange={e => {
              const updated = [...items];
              updated[i] = e.target.value;
              onChange(updated);
            }}
            className="min-h-[36px] text-sm flex-1"
            rows={1}
          />
          <Button variant="ghost" size="icon" className="shrink-0 text-red-400 hover:text-red-600 h-9 w-9" onClick={() => onChange(items.filter((_, j) => j !== i))}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
      <div className="flex gap-2">
        <Input
          value={newItem}
          onChange={e => setNewItem(e.target.value)}
          placeholder={placeholder || "Add item..."}
          className="text-sm"
          onKeyDown={e => {
            if (e.key === "Enter" && newItem.trim()) {
              e.preventDefault();
              onChange([...items, newItem.trim()]);
              setNewItem("");
            }
          }}
        />
        <Button variant="outline" size="sm" className="shrink-0" onClick={() => {
          if (newItem.trim()) { onChange([...items, newItem.trim()]); setNewItem(""); }
        }}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add
        </Button>
      </div>
    </div>
  );
}

function FormSection({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <span className="text-sm font-semibold text-slate-700">{title}</span>
        {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>
      {open && <div className="p-4 space-y-4">{children}</div>}
    </div>
  );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-start">
      <label className="text-sm font-medium text-slate-600 pt-2">{label}</label>
      <div className="sm:col-span-2">{children}</div>
    </div>
  );
}

// ─── Document Type Selector ──────────────────────────────────────

const DOC_TYPES: { type: DocType; label: string; description: string; icon: React.ReactNode; color: string }[] = [
  { type: "replacement", label: "Replacement Estimate", description: "Good/Better/Best equipment options with pricing", icon: <Home className="h-6 w-6" />, color: "bg-blue-50 border-blue-200 hover:border-blue-400 text-blue-700" },
  { type: "duct_cleaning", label: "Duct Cleaning Estimate", description: "Tiered service options with add-ons", icon: <Wrench className="h-6 w-6" />, color: "bg-emerald-50 border-emerald-200 hover:border-emerald-400 text-emerald-700" },
  { type: "hail_damage", label: "Hail Damage Inspection", description: "Equipment ID, findings, measurements, recommendations", icon: <CloudHail className="h-6 w-6" />, color: "bg-amber-50 border-amber-200 hover:border-amber-400 text-amber-700" },
  { type: "new_construction", label: "New Construction Bid", description: "Equipment specs, scope phases, materials, pricing", icon: <Building2 className="h-6 w-6" />, color: "bg-purple-50 border-purple-200 hover:border-purple-400 text-purple-700" },
];

// ─── Main Component ──────────────────────────────────────────────

export default function DocumentGenerator() {
  const [, navigate] = useLocation();
  const [docType, setDocType] = useState<DocType | null>(null);
  const [step, setStep] = useState<"type" | "form">("type");

  // Customer info (shared across all types)
  const [customer, setCustomer] = useState<CustomerInfo>({ name: "", address: "", phone: "", email: "" });

  // Form states
  const [replacementForm, setReplacementForm] = useState<ReplacementFormState>({
    existingBrand: "", existingModel: "", existingTonnage: "", existingRefrigerant: "",
    existingAge: "", existingLocation: "",
    options: [{ tier: "Good", badge: "Budget Friendly", brand: "", model: "", seer2: 16, tonnage: 3, refrigerant: "R-454B", description: "", originalPrice: 0, discountLabel: "", discountAmount: 0, finalPrice: 0, features: [] }],
    complimentaryAddOns: [], taxCreditNote: "",
    scopeItems: [...DEFAULT_SCOPE_REPLACEMENT],
    exclusions: [...DEFAULT_EXCLUSIONS_REPLACEMENT],
    terms: [...DEFAULT_TERMS_REPLACEMENT],
    referredBy: "",
  });

  const [ductForm, setDuctForm] = useState<DuctCleaningFormState>({
    squareFootage: "", numSystems: "", numStories: "", numBedrooms: "",
    propertyType: "Single Family",
    tiers: DEFAULT_DUCT_TIERS.map(t => ({ ...t, scopeItems: [...t.scopeItems] })),
    addOnRecommendations: [],
    exclusions: [...DEFAULT_EXCLUSIONS_DUCT],
    warrantyInfo: "All duct cleaning services include a 30-day satisfaction guarantee.",
    referredBy: "",
  });

  const [hailForm, setHailForm] = useState<HailDamageFormState>({
    referredBy: "", referredByCompany: "",
    equipment: [{ unitLabel: "", manufacturer: "", model: "", serial: "", type: "", size: "", refrigerant: "", electricalSpecs: "", approxAge: "", location: "" }],
    findings: [""],
    measurements: [],
    repairAttemptNotes: "",
    recommendations: [""],
    causeOfDamage: "",
    disclaimer: DEFAULT_HAIL_DISCLAIMER,
  });

  const [constructionForm, setConstructionForm] = useState<NewConstructionFormState>({
    projectName: "", projectAddress: "", lotNumber: "", builder: "",
    equipmentSpecs: [],
    roughInScope: [...DEFAULT_CONSTRUCTION_ROUGH_IN],
    trimOutScope: [...DEFAULT_CONSTRUCTION_TRIM_OUT],
    startupScope: [...DEFAULT_CONSTRUCTION_STARTUP],
    testingScope: [],
    materialsIncluded: [],
    totalPrice: 0,
    lineItems: [],
    exclusions: [...DEFAULT_CONSTRUCTION_EXCLUSIONS],
    terms: [...DEFAULT_CONSTRUCTION_TERMS],
  });

  // Mutations
  const createMutation = trpc.docDrafts.create.useMutation();
  const generatePdfMutation = trpc.docDrafts.generatePdf.useMutation();

  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Build formData based on docType
  const buildFormData = useCallback(() => {
    if (!docType) return null;
    switch (docType) {
      case "replacement":
        return {
          ...replacementForm,
          options: replacementForm.options.map(o => ({
            ...o,
            originalPrice: o.originalPrice || undefined,
            discountAmount: o.discountAmount || undefined,
            discountLabel: o.discountLabel || undefined,
          })),
        };
      case "duct_cleaning":
        return {
          ...ductForm,
          squareFootage: ductForm.squareFootage ? parseInt(ductForm.squareFootage) : undefined,
          numSystems: ductForm.numSystems ? parseInt(ductForm.numSystems) : undefined,
          numStories: ductForm.numStories ? parseInt(ductForm.numStories) : undefined,
          numBedrooms: ductForm.numBedrooms ? parseInt(ductForm.numBedrooms) : undefined,
        };
      case "hail_damage":
        return {
          ...hailForm,
          findings: hailForm.findings.filter(f => f.trim()),
          recommendations: hailForm.recommendations.filter(r => r.trim()),
        };
      case "new_construction":
        return constructionForm;
    }
  }, [docType, replacementForm, ductForm, hailForm, constructionForm]);

  const handleSaveDraft = async () => {
    if (!docType) return;
    setSaving(true);
    try {
      const formData = buildFormData();
      const result = await createMutation.mutateAsync({
        docType,
        customerName: customer.name || undefined,
        customerAddress: customer.address || undefined,
        customerPhone: customer.phone || undefined,
        customerEmail: customer.email || undefined,
        formData,
        label: `${DOC_TYPES.find(d => d.type === docType)?.label} — ${customer.name || "Draft"}`,
      });
      toast.success("Draft saved successfully");
      return result.shareId;
    } catch (err) {
      toast.error("Failed to save draft");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleGeneratePdf = async () => {
    setGenerating(true);
    try {
      const shareId = await handleSaveDraft();
      if (!shareId) { setGenerating(false); return; }
      const result = await generatePdfMutation.mutateAsync({ shareId });
      toast.success("PDF generated successfully");
      window.open(result.url, "_blank");
    } catch (err) {
      toast.error("Failed to generate PDF");
    } finally {
      setGenerating(false);
    }
  };

  // ─── Type Selector View ────────────────────────────────────────

  if (step === "type") {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-800">Create Document</h1>
          <p className="text-sm text-slate-500 mt-1">Select a document type to get started</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {DOC_TYPES.map(dt => (
            <button
              key={dt.type}
              className={`border-2 rounded-xl p-5 text-left transition-all ${dt.color} cursor-pointer`}
              onClick={() => { setDocType(dt.type); setStep("form"); }}
            >
              <div className="flex items-center gap-3 mb-2">
                {dt.icon}
                <span className="font-semibold text-base">{dt.label}</span>
              </div>
              <p className="text-xs opacity-70">{dt.description}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ─── Form View ─────────────────────────────────────────────────

  const selectedType = DOC_TYPES.find(d => d.type === docType)!;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-32">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="icon" onClick={() => setStep("type")} className="shrink-0">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            {selectedType.icon}
            {selectedType.label}
          </h1>
          <p className="text-xs text-slate-500">{selectedType.description}</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Customer Info (shared) */}
        <FormSection title="Customer Information">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-500">Customer Name</label>
              <Input value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} placeholder="John Smith" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">Phone</label>
              <Input value={customer.phone} onChange={e => setCustomer({ ...customer, phone: e.target.value })} placeholder="(480) 555-1234" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-slate-500">Address</label>
              <Input value={customer.address} onChange={e => setCustomer({ ...customer, address: e.target.value })} placeholder="123 Main St, Phoenix, AZ 85001" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-slate-500">Email</label>
              <Input value={customer.email} onChange={e => setCustomer({ ...customer, email: e.target.value })} placeholder="john@example.com" />
            </div>
          </div>
        </FormSection>

        {/* Type-specific form */}
        {docType === "replacement" && <ReplacementForm form={replacementForm} setForm={setReplacementForm} />}
        {docType === "duct_cleaning" && <DuctCleaningForm form={ductForm} setForm={setDuctForm} />}
        {docType === "hail_damage" && <HailDamageForm form={hailForm} setForm={setHailForm} />}
        {docType === "new_construction" && <NewConstructionForm form={constructionForm} setForm={setConstructionForm} />}
      </div>

      {/* Sticky bottom action bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-3 flex gap-3 justify-end z-50" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.75rem)" }}>
        <Button variant="outline" onClick={handleSaveDraft} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Save Draft
        </Button>
        <Button onClick={handleGeneratePdf} disabled={generating} className="bg-[#3D5A80] hover:bg-[#2C4A6E] text-white">
          {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
          Generate PDF
        </Button>
      </div>
    </div>
  );
}

// ─── Replacement Estimate Form ───────────────────────────────────

function ReplacementForm({ form, setForm }: { form: ReplacementFormState; setForm: (f: ReplacementFormState) => void }) {
  const updateOption = (idx: number, field: string, value: any) => {
    const updated = [...form.options];
    (updated[idx] as any)[field] = value;
    setForm({ ...form, options: updated });
  };

  const addOption = () => {
    setForm({
      ...form,
      options: [...form.options, {
        tier: form.options.length === 1 ? "Better" : form.options.length === 2 ? "Best" : `Option ${form.options.length + 1}`,
        badge: "", brand: "", model: "", seer2: 16, tonnage: 3, refrigerant: "R-454B",
        description: "", originalPrice: 0, discountLabel: "", discountAmount: 0, finalPrice: 0, features: [],
      }],
    });
  };

  return (
    <>
      <FormSection title="Current Equipment">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-500">Brand</label>
            <Input value={form.existingBrand} onChange={e => setForm({ ...form, existingBrand: e.target.value })} placeholder="Carrier" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Model</label>
            <Input value={form.existingModel} onChange={e => setForm({ ...form, existingModel: e.target.value })} placeholder="24ACC636A003" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Tonnage</label>
            <Input value={form.existingTonnage} onChange={e => setForm({ ...form, existingTonnage: e.target.value })} placeholder="3 Ton" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Refrigerant</label>
            <Input value={form.existingRefrigerant} onChange={e => setForm({ ...form, existingRefrigerant: e.target.value })} placeholder="R-410A" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Approximate Age</label>
            <Input value={form.existingAge} onChange={e => setForm({ ...form, existingAge: e.target.value })} placeholder="15 years" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Location</label>
            <Input value={form.existingLocation} onChange={e => setForm({ ...form, existingLocation: e.target.value })} placeholder="Rooftop" />
          </div>
        </div>
      </FormSection>

      <FormSection title="Equipment Options (Good / Better / Best)">
        {form.options.map((opt, i) => (
          <Card key={i} className="border-slate-200">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">{opt.tier || `Option ${i + 1}`}</Badge>
                {form.options.length > 1 && (
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400" onClick={() => setForm({ ...form, options: form.options.filter((_, j) => j !== i) })}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-500">Tier Name</label>
                  <Input value={opt.tier} onChange={e => updateOption(i, "tier", e.target.value)} placeholder="Good" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Badge</label>
                  <Input value={opt.badge} onChange={e => updateOption(i, "badge", e.target.value)} placeholder="Recommended" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Brand</label>
                  <Input value={opt.brand} onChange={e => updateOption(i, "brand", e.target.value)} placeholder="ICP/Carrier" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Model</label>
                  <Input value={opt.model} onChange={e => updateOption(i, "model", e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">SEER2</label>
                  <Input type="number" value={opt.seer2} onChange={e => updateOption(i, "seer2", parseFloat(e.target.value) || 0)} />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Tonnage</label>
                  <Input type="number" value={opt.tonnage} onChange={e => updateOption(i, "tonnage", parseFloat(e.target.value) || 0)} />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Refrigerant</label>
                  <Input value={opt.refrigerant} onChange={e => updateOption(i, "refrigerant", e.target.value)} />
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-medium text-slate-500">Description</label>
                  <Input value={opt.description} onChange={e => updateOption(i, "description", e.target.value)} placeholder="16 SEER2 Gas Split System" />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-500">Final Price ($)</label>
                  <Input type="number" value={opt.finalPrice || ""} onChange={e => updateOption(i, "finalPrice", parseFloat(e.target.value) || 0)} placeholder="8500" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Original Price ($)</label>
                  <Input type="number" value={opt.originalPrice || ""} onChange={e => updateOption(i, "originalPrice", parseFloat(e.target.value) || 0)} placeholder="Optional" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Discount Amount ($)</label>
                  <Input type="number" value={opt.discountAmount || ""} onChange={e => updateOption(i, "discountAmount", parseFloat(e.target.value) || 0)} placeholder="Optional" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500">Discount Label</label>
                <Input value={opt.discountLabel} onChange={e => updateOption(i, "discountLabel", e.target.value)} placeholder="Seasonal Discount" />
              </div>
              <StringListEditor items={opt.features} onChange={features => updateOption(i, "features", features)} placeholder="Add feature..." label="Features" />
            </CardContent>
          </Card>
        ))}
        <Button variant="outline" onClick={addOption} className="w-full">
          <Plus className="h-4 w-4 mr-2" /> Add Option
        </Button>
      </FormSection>

      <FormSection title="Complimentary Add-Ons" defaultOpen={false}>
        <StringListEditor items={form.complimentaryAddOns} onChange={items => setForm({ ...form, complimentaryAddOns: items })} placeholder="e.g. Free duct cleaning with install" />
      </FormSection>

      <FormSection title="Tax Credit Note" defaultOpen={false}>
        <Textarea value={form.taxCreditNote} onChange={e => setForm({ ...form, taxCreditNote: e.target.value })} placeholder="e.g. This system may qualify for a $2,000 federal tax credit under the Inflation Reduction Act." rows={2} />
      </FormSection>

      <FormSection title="Scope of Work" defaultOpen={false}>
        <StringListEditor items={form.scopeItems} onChange={items => setForm({ ...form, scopeItems: items })} placeholder="Add scope item..." />
      </FormSection>

      <FormSection title="Exclusions" defaultOpen={false}>
        <StringListEditor items={form.exclusions} onChange={items => setForm({ ...form, exclusions: items })} placeholder="Add exclusion..." />
      </FormSection>

      <FormSection title="Terms & Conditions" defaultOpen={false}>
        <StringListEditor items={form.terms} onChange={items => setForm({ ...form, terms: items })} placeholder="Add term..." />
      </FormSection>

      <FormSection title="Referred By" defaultOpen={false}>
        <Input value={form.referredBy} onChange={e => setForm({ ...form, referredBy: e.target.value })} placeholder="Referral source" />
      </FormSection>
    </>
  );
}

// ─── Duct Cleaning Estimate Form ─────────────────────────────────

function DuctCleaningForm({ form, setForm }: { form: DuctCleaningFormState; setForm: (f: DuctCleaningFormState) => void }) {
  const updateTier = (idx: number, field: string, value: any) => {
    const updated = [...form.tiers];
    (updated[idx] as any)[field] = value;
    setForm({ ...form, tiers: updated });
  };

  return (
    <>
      <FormSection title="Property Details">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-500">Property Type</label>
            <Select value={form.propertyType} onValueChange={v => setForm({ ...form, propertyType: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Single Family">Single Family</SelectItem>
                <SelectItem value="Townhome">Townhome</SelectItem>
                <SelectItem value="Condo">Condo</SelectItem>
                <SelectItem value="Multi-Family">Multi-Family</SelectItem>
                <SelectItem value="Commercial">Commercial</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Square Footage</label>
            <Input value={form.squareFootage} onChange={e => setForm({ ...form, squareFootage: e.target.value })} placeholder="2000" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">HVAC Systems</label>
            <Input value={form.numSystems} onChange={e => setForm({ ...form, numSystems: e.target.value })} placeholder="1" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Stories</label>
            <Input value={form.numStories} onChange={e => setForm({ ...form, numStories: e.target.value })} placeholder="1" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Bedrooms</label>
            <Input value={form.numBedrooms} onChange={e => setForm({ ...form, numBedrooms: e.target.value })} placeholder="3" />
          </div>
        </div>
      </FormSection>

      <FormSection title="Service Tiers">
        {form.tiers.map((tier, i) => (
          <Card key={i} className="border-slate-200">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{tier.name}</Badge>
                  {tier.badge && <Badge variant="secondary" className="text-xs">{tier.badge}</Badge>}
                </div>
                {form.tiers.length > 1 && (
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400" onClick={() => setForm({ ...form, tiers: form.tiers.filter((_, j) => j !== i) })}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-500">Tier Name</label>
                  <Input value={tier.name} onChange={e => updateTier(i, "name", e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Badge</label>
                  <Input value={tier.badge} onChange={e => updateTier(i, "badge", e.target.value)} placeholder="Recommended" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Price ($)</label>
                  <Input type="number" value={tier.price || ""} onChange={e => updateTier(i, "price", parseFloat(e.target.value) || 0)} />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500">Description</label>
                <Textarea value={tier.description} onChange={e => updateTier(i, "description", e.target.value)} rows={2} />
              </div>
              <StringListEditor
                items={tier.scopeItems}
                onChange={items => updateTier(i, "scopeItems", items)}
                placeholder="Add scope item..."
                label="Scope Items"
              />
            </CardContent>
          </Card>
        ))}
        <Button variant="outline" onClick={() => setForm({ ...form, tiers: [...form.tiers, { name: `Tier ${form.tiers.length + 1}`, badge: "", price: 0, scopeItems: [], description: "" }] })} className="w-full">
          <Plus className="h-4 w-4 mr-2" /> Add Tier
        </Button>
      </FormSection>

      <FormSection title="Add-On Recommendations" defaultOpen={false}>
        {form.addOnRecommendations.map((addon, i) => (
          <div key={i} className="flex gap-2 items-start border border-slate-100 rounded-lg p-3">
            <div className="flex-1 grid grid-cols-2 gap-2">
              <Input value={addon.name} onChange={e => {
                const updated = [...form.addOnRecommendations];
                updated[i] = { ...updated[i], name: e.target.value };
                setForm({ ...form, addOnRecommendations: updated });
              }} placeholder="Service name" />
              <Input type="number" value={addon.price || ""} onChange={e => {
                const updated = [...form.addOnRecommendations];
                updated[i] = { ...updated[i], price: parseFloat(e.target.value) || 0 };
                setForm({ ...form, addOnRecommendations: updated });
              }} placeholder="Price" />
              <Input className="col-span-2" value={addon.description} onChange={e => {
                const updated = [...form.addOnRecommendations];
                updated[i] = { ...updated[i], description: e.target.value };
                setForm({ ...form, addOnRecommendations: updated });
              }} placeholder="Description (optional)" />
            </div>
            <Button variant="ghost" size="icon" className="shrink-0 text-red-400 h-9 w-9" onClick={() => setForm({ ...form, addOnRecommendations: form.addOnRecommendations.filter((_, j) => j !== i) })}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        <Button variant="outline" onClick={() => setForm({ ...form, addOnRecommendations: [...form.addOnRecommendations, { name: "", price: 0, description: "" }] })} className="w-full">
          <Plus className="h-4 w-4 mr-2" /> Add Add-On
        </Button>
      </FormSection>

      <FormSection title="Exclusions" defaultOpen={false}>
        <StringListEditor items={form.exclusions} onChange={items => setForm({ ...form, exclusions: items })} />
      </FormSection>

      <FormSection title="Warranty" defaultOpen={false}>
        <Textarea value={form.warrantyInfo} onChange={e => setForm({ ...form, warrantyInfo: e.target.value })} rows={2} />
      </FormSection>

      <FormSection title="Referred By" defaultOpen={false}>
        <Input value={form.referredBy} onChange={e => setForm({ ...form, referredBy: e.target.value })} placeholder="Referral source" />
      </FormSection>
    </>
  );
}

// ─── Hail Damage Inspection Form ─────────────────────────────────

function HailDamageForm({ form, setForm }: { form: HailDamageFormState; setForm: (f: HailDamageFormState) => void }) {
  const updateEquipment = (idx: number, field: string, value: string) => {
    const updated = [...form.equipment];
    (updated[idx] as any)[field] = value;
    setForm({ ...form, equipment: updated });
  };

  const updateMeasurement = (idx: number, field: string, value: string) => {
    const updated = [...form.measurements];
    (updated[idx] as any)[field] = value;
    setForm({ ...form, measurements: updated });
  };

  return (
    <>
      <FormSection title="Referral Information" defaultOpen={false}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-500">Referred By</label>
            <Input value={form.referredBy} onChange={e => setForm({ ...form, referredBy: e.target.value })} placeholder="Name" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Company</label>
            <Input value={form.referredByCompany} onChange={e => setForm({ ...form, referredByCompany: e.target.value })} placeholder="Insurance company" />
          </div>
        </div>
      </FormSection>

      <FormSection title="Equipment Identification">
        {form.equipment.map((eq, i) => (
          <Card key={i} className="border-slate-200">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <Badge variant="outline">Unit {i + 1}</Badge>
              {form.equipment.length > 1 && (
                <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400" onClick={() => setForm({ ...form, equipment: form.equipment.filter((_, j) => j !== i) })}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-500">Unit Label</label>
                  <Input value={eq.unitLabel} onChange={e => updateEquipment(i, "unitLabel", e.target.value)} placeholder="Rooftop Package" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Manufacturer</label>
                  <Input value={eq.manufacturer} onChange={e => updateEquipment(i, "manufacturer", e.target.value)} placeholder="Carrier" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Model</label>
                  <Input value={eq.model} onChange={e => updateEquipment(i, "model", e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Serial</label>
                  <Input value={eq.serial} onChange={e => updateEquipment(i, "serial", e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Type</label>
                  <Input value={eq.type} onChange={e => updateEquipment(i, "type", e.target.value)} placeholder="Split System" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Size</label>
                  <Input value={eq.size} onChange={e => updateEquipment(i, "size", e.target.value)} placeholder="3 Ton" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Refrigerant</label>
                  <Input value={eq.refrigerant} onChange={e => updateEquipment(i, "refrigerant", e.target.value)} placeholder="R-410A" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Electrical</label>
                  <Input value={eq.electricalSpecs} onChange={e => updateEquipment(i, "electricalSpecs", e.target.value)} placeholder="208-230V/1Ph/60Hz" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Approx Age</label>
                  <Input value={eq.approxAge} onChange={e => updateEquipment(i, "approxAge", e.target.value)} placeholder="10 years" />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-500">Location</label>
                  <Input value={eq.location} onChange={e => updateEquipment(i, "location", e.target.value)} placeholder="Backyard" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        <Button variant="outline" onClick={() => setForm({ ...form, equipment: [...form.equipment, { unitLabel: "", manufacturer: "", model: "", serial: "", type: "", size: "", refrigerant: "", electricalSpecs: "", approxAge: "", location: "" }] })} className="w-full">
          <Plus className="h-4 w-4 mr-2" /> Add Equipment
        </Button>
      </FormSection>

      <FormSection title="Inspection Findings">
        {form.findings.map((finding, i) => (
          <div key={i} className="flex gap-2 items-start">
            <span className="text-sm font-medium text-slate-400 pt-2 w-6 text-right shrink-0">{i + 1}.</span>
            <Textarea
              value={finding}
              onChange={e => {
                const updated = [...form.findings];
                updated[i] = e.target.value;
                setForm({ ...form, findings: updated });
              }}
              className="flex-1 min-h-[36px]"
              rows={2}
              placeholder="Describe finding..."
            />
            <Button variant="ghost" size="icon" className="shrink-0 text-red-400 h-9 w-9" onClick={() => setForm({ ...form, findings: form.findings.filter((_, j) => j !== i) })}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        <Button variant="outline" onClick={() => setForm({ ...form, findings: [...form.findings, ""] })} className="w-full">
          <Plus className="h-4 w-4 mr-2" /> Add Finding
        </Button>
      </FormSection>

      <FormSection title="Field Measurements" defaultOpen={false}>
        {form.measurements.map((m, i) => (
          <div key={i} className="flex gap-2 items-start border border-slate-100 rounded-lg p-3">
            <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Input value={m.parameter} onChange={e => updateMeasurement(i, "parameter", e.target.value)} placeholder="Parameter" />
              <Input value={m.value} onChange={e => updateMeasurement(i, "value", e.target.value)} placeholder="Value" />
              <Input value={m.normalRange} onChange={e => updateMeasurement(i, "normalRange", e.target.value)} placeholder="Normal range" />
              <Select value={m.status || "OK"} onValueChange={v => updateMeasurement(i, "status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="OK">OK</SelectItem>
                  <SelectItem value="ELEVATED">ELEVATED</SelectItem>
                  <SelectItem value="LOW">LOW</SelectItem>
                  <SelectItem value="CRITICAL">CRITICAL</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="ghost" size="icon" className="shrink-0 text-red-400 h-9 w-9" onClick={() => setForm({ ...form, measurements: form.measurements.filter((_, j) => j !== i) })}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        <Button variant="outline" onClick={() => setForm({ ...form, measurements: [...form.measurements, { parameter: "", value: "", normalRange: "", status: "OK" }] })} className="w-full">
          <Plus className="h-4 w-4 mr-2" /> Add Measurement
        </Button>
      </FormSection>

      <FormSection title="Repair Attempt Notes" defaultOpen={false}>
        <Textarea value={form.repairAttemptNotes} onChange={e => setForm({ ...form, repairAttemptNotes: e.target.value })} rows={4} placeholder="Describe any repair attempts made..." />
      </FormSection>

      <FormSection title="Recommendations">
        {form.recommendations.map((rec, i) => (
          <div key={i} className="flex gap-2 items-start">
            <span className="text-sm font-medium text-slate-400 pt-2 w-6 text-right shrink-0">{i + 1}.</span>
            <Textarea
              value={rec}
              onChange={e => {
                const updated = [...form.recommendations];
                updated[i] = e.target.value;
                setForm({ ...form, recommendations: updated });
              }}
              className="flex-1 min-h-[36px]"
              rows={2}
              placeholder="Recommendation..."
            />
            <Button variant="ghost" size="icon" className="shrink-0 text-red-400 h-9 w-9" onClick={() => setForm({ ...form, recommendations: form.recommendations.filter((_, j) => j !== i) })}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        <Button variant="outline" onClick={() => setForm({ ...form, recommendations: [...form.recommendations, ""] })} className="w-full">
          <Plus className="h-4 w-4 mr-2" /> Add Recommendation
        </Button>
      </FormSection>

      <FormSection title="Cause of Damage — Professional Opinion" defaultOpen={false}>
        <Textarea value={form.causeOfDamage} onChange={e => setForm({ ...form, causeOfDamage: e.target.value })} rows={4} placeholder="Professional opinion on the cause of damage..." />
      </FormSection>

      <FormSection title="Disclaimer" defaultOpen={false}>
        <Textarea value={form.disclaimer} onChange={e => setForm({ ...form, disclaimer: e.target.value })} rows={4} />
      </FormSection>
    </>
  );
}

// ─── New Construction Bid Form ───────────────────────────────────

function NewConstructionForm({ form, setForm }: { form: NewConstructionFormState; setForm: (f: NewConstructionFormState) => void }) {
  const updateEquipSpec = (idx: number, field: string, value: string) => {
    const updated = [...form.equipmentSpecs];
    (updated[idx] as any)[field] = value;
    setForm({ ...form, equipmentSpecs: updated });
  };

  const updateLineItem = (idx: number, field: string, value: any) => {
    const updated = [...form.lineItems];
    (updated[idx] as any)[field] = value;
    setForm({ ...form, lineItems: updated });
  };

  return (
    <>
      <FormSection title="Project Information">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-500">Project Name</label>
            <Input value={form.projectName} onChange={e => setForm({ ...form, projectName: e.target.value })} placeholder="Smith Residence" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Builder</label>
            <Input value={form.builder} onChange={e => setForm({ ...form, builder: e.target.value })} placeholder="ABC Homes" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Project Address</label>
            <Input value={form.projectAddress} onChange={e => setForm({ ...form, projectAddress: e.target.value })} placeholder="123 New St, Phoenix, AZ" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500">Lot Number</label>
            <Input value={form.lotNumber} onChange={e => setForm({ ...form, lotNumber: e.target.value })} placeholder="Lot 42" />
          </div>
        </div>
      </FormSection>

      <FormSection title="Equipment Specifications" defaultOpen={true}>
        {form.equipmentSpecs.map((eq, i) => (
          <div key={i} className="flex gap-2 items-start border border-slate-100 rounded-lg p-3">
            <div className="flex-1 grid grid-cols-2 gap-2">
              <Input value={eq.label} onChange={e => updateEquipSpec(i, "label", e.target.value)} placeholder="Label (e.g. System 1)" />
              <Input value={eq.brand} onChange={e => updateEquipSpec(i, "brand", e.target.value)} placeholder="Brand" />
              <Input value={eq.model} onChange={e => updateEquipSpec(i, "model", e.target.value)} placeholder="Model" />
              <Input value={eq.specs} onChange={e => updateEquipSpec(i, "specs", e.target.value)} placeholder="Specs (e.g. 3 Ton, 16 SEER2)" />
            </div>
            <Button variant="ghost" size="icon" className="shrink-0 text-red-400 h-9 w-9" onClick={() => setForm({ ...form, equipmentSpecs: form.equipmentSpecs.filter((_, j) => j !== i) })}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        <Button variant="outline" onClick={() => setForm({ ...form, equipmentSpecs: [...form.equipmentSpecs, { label: "", brand: "", model: "", specs: "" }] })} className="w-full">
          <Plus className="h-4 w-4 mr-2" /> Add Equipment
        </Button>
      </FormSection>

      <FormSection title="Scope of Work — Rough-In" defaultOpen={false}>
        <StringListEditor items={form.roughInScope} onChange={items => setForm({ ...form, roughInScope: items })} />
      </FormSection>

      <FormSection title="Scope of Work — Trim-Out" defaultOpen={false}>
        <StringListEditor items={form.trimOutScope} onChange={items => setForm({ ...form, trimOutScope: items })} />
      </FormSection>

      <FormSection title="Scope of Work — Startup & Testing" defaultOpen={false}>
        <StringListEditor items={form.startupScope} onChange={items => setForm({ ...form, startupScope: items })} />
      </FormSection>

      <FormSection title="Materials Included" defaultOpen={false}>
        <StringListEditor items={form.materialsIncluded} onChange={items => setForm({ ...form, materialsIncluded: items })} placeholder="Add material..." />
      </FormSection>

      <FormSection title="Pricing">
        <div className="mb-4">
          <label className="text-xs font-medium text-slate-500">Total Project Price ($)</label>
          <Input type="number" value={form.totalPrice || ""} onChange={e => setForm({ ...form, totalPrice: parseFloat(e.target.value) || 0 })} placeholder="15000" className="text-lg font-bold" />
        </div>
        <label className="text-xs font-medium text-slate-500 mb-2 block">Line Items (optional — for itemized breakdown)</label>
        {form.lineItems.map((li, i) => (
          <div key={i} className="flex gap-2 items-center">
            <Input value={li.description} onChange={e => updateLineItem(i, "description", e.target.value)} placeholder="Description" className="flex-1" />
            <Input type="number" value={li.amount || ""} onChange={e => updateLineItem(i, "amount", parseFloat(e.target.value) || 0)} placeholder="Amount" className="w-28" />
            <Button variant="ghost" size="icon" className="shrink-0 text-red-400 h-9 w-9" onClick={() => setForm({ ...form, lineItems: form.lineItems.filter((_, j) => j !== i) })}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        <Button variant="outline" onClick={() => setForm({ ...form, lineItems: [...form.lineItems, { description: "", amount: 0 }] })} className="w-full">
          <Plus className="h-4 w-4 mr-2" /> Add Line Item
        </Button>
      </FormSection>

      <FormSection title="Exclusions" defaultOpen={false}>
        <StringListEditor items={form.exclusions} onChange={items => setForm({ ...form, exclusions: items })} />
      </FormSection>

      <FormSection title="Terms & Conditions" defaultOpen={false}>
        <StringListEditor items={form.terms} onChange={items => setForm({ ...form, terms: items })} />
      </FormSection>
    </>
  );
}
