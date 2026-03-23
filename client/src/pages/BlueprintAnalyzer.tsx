import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useLocation, useParams } from "wouter";
import {
  ArrowLeft, Upload, FileText, Loader2, CheckCircle2,
  AlertTriangle, ChevronDown, ChevronRight, Zap, Eye,
  X, MapPin, Thermometer, Cable, Wind, Building2,
  Flag, Package, Grid3X3, RefreshCw, Pencil, Save as SaveIcon,
} from "lucide-react";
import { toast } from "sonner";
import { LOGO_WHITE } from "../../../shared/logos";

type AnalysisStatus = "uploading" | "converting" | "tiling" | "analyzing" | "assembling" | "complete" | "error";

const STATUS_LABELS: Record<AnalysisStatus, string> = {
  uploading: "Uploading PDF...",
  converting: "Converting pages to images...",
  tiling: "Slicing into high-res tiles...",
  analyzing: "AI analyzing tiles...",
  assembling: "Assembling HVAC report...",
  complete: "Analysis Complete",
  error: "Error",
};

const STATUS_STEPS: AnalysisStatus[] = ["uploading", "converting", "tiling", "analyzing", "assembling", "complete"];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Strip the data URI prefix
      const base64 = result.split(",")[1] || result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ============ Upload View ============

function UploadView({ onUploadStart }: { onUploadStart: (shareId: string) => void }) {
  const [, navigate] = useLocation();
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadMutation = trpc.blueprint.upload.useMutation();

  const handleFile = useCallback((file: File) => {
    if (file.type !== "application/pdf") {
      setError("Please upload a PDF file");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setError("File too large — max 50MB");
      return;
    }
    setError(null);
    setSelectedFile(file);
  }, []);

  const handleUpload = useCallback(async () => {
    if (!selectedFile) return;
    setIsUploading(true);
    setError(null);
    try {
      const base64 = await fileToBase64(selectedFile);
      const result = await uploadMutation.mutateAsync({
        pdfData: base64,
        filename: selectedFile.name,
      });
      onUploadStart(result.shareId);
    } catch (err: any) {
      setError(err.message || "Upload failed");
      setIsUploading(false);
    }
  }, [selectedFile, uploadMutation, onUploadStart]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  // Also load previous analyses
  const { data: previousAnalyses } = trpc.blueprint.list.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });

  return (
    <div className="space-y-4">
      {/* Upload Area */}
      <Card
        className={`border-2 border-dashed transition-all cursor-pointer ${
          isDragging ? "border-[#2B5797] bg-blue-50" : "border-slate-300 hover:border-[#4472C4]"
        }`}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <CardContent className="py-10 flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-full bg-[#2B5797]/10 flex items-center justify-center mb-3">
            <Upload className="h-7 w-7 text-[#2B5797]" />
          </div>
          <h3 className="font-bold text-sm text-slate-800 mb-1">Upload Blueprint PDF</h3>
          <p className="text-xs text-muted-foreground mb-3">
            Drag & drop or tap to select a blueprint/plan set PDF
          </p>
          <p className="text-[10px] text-muted-foreground">
            Supports multi-page PDFs up to 50MB
          </p>
        </CardContent>
      </Card>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />

      {/* Selected File */}
      {selectedFile && (
        <Card className="bg-white">
          <CardContent className="p-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5 text-red-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{selectedFile.name}</p>
              <p className="text-[10px] text-muted-foreground">
                {(selectedFile.size / 1024 / 1024).toFixed(1)} MB
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={(e) => { e.stopPropagation(); setSelectedFile(null); }}
            >
              <X className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {error && (
        <div className="flex items-center gap-2 text-red-600 text-xs bg-red-50 p-2 rounded-lg">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      {selectedFile && (
        <Button
          className="w-full bg-[#2B5797] hover:bg-[#1e3f6f] text-white"
          onClick={handleUpload}
          disabled={isUploading}
        >
          {isUploading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Uploading & Starting Analysis...
            </>
          ) : (
            <>
              <Zap className="h-4 w-4 mr-2" />
              Analyze Blueprint
            </>
          )}
        </Button>
      )}

      {/* Previous Analyses */}
      {previousAnalyses && previousAnalyses.length > 0 && (
        <div className="space-y-2 pt-2">
          <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Previous Analyses</h3>
          {previousAnalyses.map((a) => (
            <Card
              key={a.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => onUploadStart(a.shareId)}
            >
              <CardContent className="p-3 flex items-center gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  a.status === "complete" ? "bg-green-100" :
                  a.status === "error" ? "bg-red-100" : "bg-blue-100"
                }`}>
                  {a.status === "complete" ? <CheckCircle2 className="h-4 w-4 text-green-600" /> :
                   a.status === "error" ? <AlertTriangle className="h-4 w-4 text-red-600" /> :
                   <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{a.filename}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {a.totalPages} pages · {a.totalTiles} tiles · {new Date(a.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ============ Progress View ============

function ProgressView({ shareId, onComplete }: { shareId: string; onComplete: () => void }) {
  const { data: status, refetch } = trpc.blueprint.status.useQuery(
    { shareId },
    { refetchInterval: 2000 }
  );

  useEffect(() => {
    if (status?.status === "complete" || status?.status === "error") {
      onComplete();
    }
  }, [status?.status, onComplete]);

  if (!status) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-[#2B5797]" />
      </div>
    );
  }

  const currentStepIdx = STATUS_STEPS.indexOf(status.status as AnalysisStatus);
  const progress = (status.totalTiles ?? 0) > 0
    ? Math.round(((status.processedTiles ?? 0) / (status.totalTiles ?? 1)) * 100)
    : 0;

  return (
    <div className="space-y-4">
      <Card className="bg-white">
        <CardContent className="p-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-[#2B5797]/10 flex items-center justify-center">
              <FileText className="h-5 w-5 text-[#2B5797]" />
            </div>
            <div>
              <p className="text-sm font-bold">{status.filename}</p>
              <p className="text-[10px] text-muted-foreground">
                {(status.totalPages ?? 0) > 0 ? `${status.totalPages} pages` : "Processing..."}
                {(status.totalTiles ?? 0) > 0 ? ` · ${status.totalTiles} tiles` : ""}
              </p>
            </div>
          </div>

          {/* Step Progress */}
          <div className="space-y-2">
            {STATUS_STEPS.map((step, idx) => {
              const isActive = idx === currentStepIdx;
              const isComplete = idx < currentStepIdx;
              const isPending = idx > currentStepIdx;
              return (
                <div key={step} className="flex items-center gap-2">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                    isComplete ? "bg-green-500" :
                    isActive ? "bg-[#2B5797]" :
                    "bg-slate-200"
                  }`}>
                    {isComplete ? (
                      <CheckCircle2 className="h-3 w-3 text-white" />
                    ) : isActive ? (
                      <Loader2 className="h-3 w-3 text-white animate-spin" />
                    ) : (
                      <span className="text-[8px] text-slate-400">{idx + 1}</span>
                    )}
                  </div>
                  <span className={`text-xs ${
                    isActive ? "font-bold text-[#2B5797]" :
                    isComplete ? "text-green-700" :
                    "text-muted-foreground"
                  }`}>
                    {STATUS_LABELS[step]}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Tile Progress Bar */}
          {status.status === "analyzing" && (status.totalTiles ?? 0) > 0 && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-muted-foreground">
                  Analyzing tiles: {status.processedTiles} / {status.totalTiles}
                </span>
                <span className="text-[10px] font-bold text-[#2B5797]">{progress}%</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#2B5797] rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {status.status === "error" && (
            <div className="mt-4 p-3 bg-red-50 rounded-lg">
              <div className="flex items-center gap-2 text-red-700 text-xs">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{status.errorMessage || "An error occurred during analysis"}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ============ Report View ============

function ReportView({ shareId }: { shareId: string }) {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { data: status } = trpc.blueprint.status.useQuery({ shareId });
  const { data: tiles } = trpc.blueprint.tiles.useQuery({ shareId });
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(["equipment", "ductwork"]));
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [showTileGrid, setShowTileGrid] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editReport, setEditReport] = useState<any>(null);

  const updateMutation = trpc.blueprint.updateReport.useMutation({
    onSuccess: () => {
      utils.blueprint.status.invalidate({ shareId });
      setIsEditing(false);
      toast.success("Blueprint report updated!");
    },
    onError: () => toast.error("Failed to save changes"),
  });

  const handleStartEdit = () => {
    if (!status?.report) return;
    setEditReport(JSON.parse(JSON.stringify(status.report)));
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    if (!editReport) return;
    updateMutation.mutate({ shareId, report: JSON.stringify(editReport) });
  };

  if (!status || !status.report) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-[#2B5797]" />
      </div>
    );
  }

  const report = status.report as any;
  const toggleSection = (key: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const SectionHeader = ({ id, icon: Icon, title, count }: { id: string; icon: any; title: string; count?: number }) => (
    <button
      className="w-full flex items-center gap-2 p-3 hover:bg-slate-50 transition-colors rounded-t-lg"
      onClick={() => toggleSection(id)}
    >
      <Icon className="h-4 w-4 text-[#2B5797] shrink-0" />
      <span className="text-sm font-bold text-slate-800 flex-1 text-left">{title}</span>
      {count !== undefined && count > 0 && (
        <span className="text-[10px] bg-[#2B5797]/10 text-[#2B5797] px-1.5 py-0.5 rounded-full font-medium">{count}</span>
      )}
      {expandedSections.has(id) ? (
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      ) : (
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      )}
    </button>
  );

  return (
    <div className="space-y-3">
      {/* Edit Controls */}
      <div className="flex gap-2 justify-end">
        {!isEditing ? (
          <Button size="sm" variant="outline" className="text-xs gap-1" onClick={handleStartEdit}>
            <Pencil className="h-3 w-3" /> Edit Report
          </Button>
        ) : (
          <>
            <Button size="sm" className="text-xs gap-1 bg-green-600 hover:bg-green-700" onClick={handleSaveEdit} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <SaveIcon className="h-3 w-3" />} Save
            </Button>
            <Button size="sm" variant="outline" className="text-xs gap-1" onClick={() => setIsEditing(false)}>
              <X className="h-3 w-3" /> Cancel
            </Button>
          </>
        )}
      </div>

      {/* Summary Card */}
      <Card className="bg-gradient-to-r from-[#2B5797] to-[#4472C4] border-0">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle2 className="h-4 w-4 text-green-300" />
            <span className="text-xs font-bold text-white/80 uppercase tracking-wider">Analysis Complete</span>
          </div>
          <h3 className="text-sm font-bold text-white mb-1">{status.filename}</h3>
          {isEditing && editReport ? (
            <textarea
              className="w-full bg-white/20 text-white placeholder-blue-200 rounded-lg px-3 py-2 text-xs mt-1"
              rows={3}
              value={editReport.summary || ""}
              onChange={e => setEditReport({...editReport, summary: e.target.value})}
              placeholder="Summary"
            />
          ) : (
            <p className="text-xs text-blue-200 leading-relaxed">{report.summary}</p>
          )}
          <div className="flex gap-3 mt-3 text-[10px] text-blue-200">
            <span>{report.pagesAnalyzed || status.totalPages} pages</span>
            <span>·</span>
            <span>{report.rawTileCount || status.totalTiles} tiles analyzed</span>
          </div>
        </CardContent>
      </Card>

      {/* Create Estimate Button */}
      {report.equipment && report.equipment.length > 0 && (
        <Button
          className="w-full bg-green-600 hover:bg-green-700 text-white"
          onClick={() => {
            const equip = report.equipment[0];
            const params = new URLSearchParams();
            if (equip.tonnage) params.set("tonnage", equip.tonnage);
            if (equip.type) params.set("systemType", equip.type);
            if (equip.refrigerant) params.set("refrigerant", equip.refrigerant);
            if (equip.brand) params.set("existingBrand", equip.brand);
            if (equip.model) params.set("existingModel", equip.model);
            params.set("fromBlueprint", shareId);
            navigate(`/new?${params.toString()}`);
          }}
        >
          <Package className="h-4 w-4 mr-2" />
          Create Estimate from Blueprint
        </Button>
      )}

      {/* Equipment Section */}
      <Card className={`bg-white overflow-hidden ${isEditing ? "border-[#2B5797] border-2" : ""}`}>
        <SectionHeader id="equipment" icon={Package} title="Equipment" count={(isEditing ? editReport : report).equipment?.length} />
        {expandedSections.has("equipment") && (
          <CardContent className="p-3 pt-0 space-y-2">
            {isEditing && editReport ? (
              <>
                {(editReport.equipment || []).map((equip: any, idx: number) => (
                  <div key={idx} className="p-2.5 bg-blue-50 rounded-lg space-y-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      {["type","brand","model","tonnage","seer","refrigerant","location"].map(field => (
                        <div key={field}>
                          <label className="text-[10px] text-muted-foreground capitalize">{field}</label>
                          <input className="w-full border rounded px-2 py-1 text-xs" value={equip[field] || ""}
                            onChange={e => {
                              const updated = [...editReport.equipment];
                              updated[idx] = {...updated[idx], [field]: e.target.value};
                              setEditReport({...editReport, equipment: updated});
                            }} />
                        </div>
                      ))}
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground">Notes</label>
                      <input className="w-full border rounded px-2 py-1 text-xs" value={equip.notes || ""}
                        onChange={e => {
                          const updated = [...editReport.equipment];
                          updated[idx] = {...updated[idx], notes: e.target.value};
                          setEditReport({...editReport, equipment: updated});
                        }} />
                    </div>
                    <Button size="sm" variant="ghost" className="text-xs text-red-600 h-6 px-2" onClick={() => {
                      const updated = editReport.equipment.filter((_: any, i: number) => i !== idx);
                      setEditReport({...editReport, equipment: updated});
                    }}>Remove</Button>
                  </div>
                ))}
                <Button size="sm" variant="outline" className="text-xs w-full" onClick={() => {
                  setEditReport({...editReport, equipment: [...(editReport.equipment || []), {type:"",brand:"",model:"",tonnage:"",seer:"",refrigerant:"",location:"",notes:""}]});
                }}>+ Add Equipment</Button>
              </>
            ) : (
              report.equipment && report.equipment.length > 0 ? (
                report.equipment.map((equip: any, idx: number) => (
                  <div key={idx} className="p-2.5 bg-slate-50 rounded-lg">
                    <p className="text-xs font-bold text-slate-800">{equip.type || "Unknown Equipment"}</p>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-1.5">
                      {equip.brand && <Detail label="Brand" value={equip.brand} />}
                      {equip.model && <Detail label="Model" value={equip.model} />}
                      {equip.tonnage && <Detail label="Tonnage" value={equip.tonnage} />}
                      {equip.seer && <Detail label="SEER" value={equip.seer} />}
                      {equip.refrigerant && <Detail label="Refrigerant" value={equip.refrigerant} />}
                      {equip.location && <Detail label="Location" value={equip.location} />}
                    </div>
                    {equip.notes && <p className="text-[10px] text-muted-foreground mt-1.5 italic">{equip.notes}</p>}
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground italic">No equipment data found</p>
              )
            )}
          </CardContent>
        )}
      </Card>

      {/* Ductwork Section */}
      <Card className="bg-white overflow-hidden">
        <SectionHeader id="ductwork" icon={Wind} title="Ductwork" count={report.ductwork?.details?.length} />
        {expandedSections.has("ductwork") && (
          <CardContent className="p-3 pt-0">
            {report.ductwork?.summary && (
              <p className="text-xs text-slate-700 mb-2">{report.ductwork.summary}</p>
            )}
            {report.ductwork?.details?.length > 0 ? (
              <ul className="space-y-1">
                {report.ductwork.details.map((d: string, idx: number) => (
                  <li key={idx} className="text-[11px] text-slate-600 flex gap-1.5">
                    <span className="text-[#2B5797] shrink-0">•</span>
                    {d}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground italic">No ductwork details found</p>
            )}
          </CardContent>
        )}
      </Card>

      {/* Electrical Section */}
      <Card className="bg-white overflow-hidden">
        <SectionHeader id="electrical" icon={Cable} title="Electrical" count={report.electrical?.details?.length} />
        {expandedSections.has("electrical") && (
          <CardContent className="p-3 pt-0">
            {report.electrical?.summary && (
              <p className="text-xs text-slate-700 mb-2">{report.electrical.summary}</p>
            )}
            {report.electrical?.details?.length > 0 ? (
              <ul className="space-y-1">
                {report.electrical.details.map((d: string, idx: number) => (
                  <li key={idx} className="text-[11px] text-slate-600 flex gap-1.5">
                    <span className="text-[#2B5797] shrink-0">•</span>
                    {d}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground italic">No electrical details found</p>
            )}
          </CardContent>
        )}
      </Card>

      {/* Registers Section */}
      <Card className="bg-white overflow-hidden">
        <SectionHeader id="registers" icon={Grid3X3} title="Registers" count={report.registers?.details?.length} />
        {expandedSections.has("registers") && (
          <CardContent className="p-3 pt-0">
            <div className="grid grid-cols-2 gap-2 mb-2">
              <div className="p-2 bg-blue-50 rounded-lg">
                <p className="text-[10px] text-muted-foreground">Supply</p>
                <p className="text-xs font-medium text-slate-800">{report.registers?.supply || "Not found"}</p>
              </div>
              <div className="p-2 bg-amber-50 rounded-lg">
                <p className="text-[10px] text-muted-foreground">Return</p>
                <p className="text-xs font-medium text-slate-800">{report.registers?.return || "Not found"}</p>
              </div>
            </div>
            {report.registers?.details?.length > 0 && (
              <ul className="space-y-1">
                {report.registers.details.map((d: string, idx: number) => (
                  <li key={idx} className="text-[11px] text-slate-600 flex gap-1.5">
                    <span className="text-[#2B5797] shrink-0">•</span>
                    {d}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        )}
      </Card>

      {/* Thermostats */}
      {report.thermostats?.length > 0 && (
        <Card className="bg-white overflow-hidden">
          <SectionHeader id="thermostats" icon={Thermometer} title="Thermostats" count={report.thermostats.length} />
          {expandedSections.has("thermostats") && (
            <CardContent className="p-3 pt-0">
              <ul className="space-y-1">
                {report.thermostats.map((t: string, idx: number) => (
                  <li key={idx} className="text-[11px] text-slate-600 flex gap-1.5">
                    <span className="text-[#2B5797] shrink-0">•</span>
                    {t}
                  </li>
                ))}
              </ul>
            </CardContent>
          )}
        </Card>
      )}

      {/* Building Info */}
      <Card className="bg-white overflow-hidden">
        <SectionHeader id="building" icon={Building2} title="Building Info" />
        {expandedSections.has("building") && (
          <CardContent className="p-3 pt-0">
            <div className="grid grid-cols-3 gap-2 mb-2">
              {report.buildingInfo?.squareFootage && (
                <div className="p-2 bg-slate-50 rounded-lg text-center">
                  <p className="text-[10px] text-muted-foreground">Sq. Ft.</p>
                  <p className="text-xs font-bold text-slate-800">{report.buildingInfo.squareFootage}</p>
                </div>
              )}
              {report.buildingInfo?.stories && (
                <div className="p-2 bg-slate-50 rounded-lg text-center">
                  <p className="text-[10px] text-muted-foreground">Stories</p>
                  <p className="text-xs font-bold text-slate-800">{report.buildingInfo.stories}</p>
                </div>
              )}
              {report.buildingInfo?.roomCount && (
                <div className="p-2 bg-slate-50 rounded-lg text-center">
                  <p className="text-[10px] text-muted-foreground">Rooms</p>
                  <p className="text-xs font-bold text-slate-800">{report.buildingInfo.roomCount}</p>
                </div>
              )}
            </div>
            {report.buildingInfo?.details?.length > 0 && (
              <ul className="space-y-1">
                {report.buildingInfo.details.map((d: string, idx: number) => (
                  <li key={idx} className="text-[11px] text-slate-600 flex gap-1.5">
                    <span className="text-[#2B5797] shrink-0">•</span>
                    {d}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        )}
      </Card>

      {/* Flagged Items */}
      {report.flaggedItems?.length > 0 && (
        <Card className="bg-amber-50 border-amber-200 overflow-hidden">
          <SectionHeader id="flagged" icon={Flag} title="Needs Verification" count={report.flaggedItems.length} />
          {expandedSections.has("flagged") && (
            <CardContent className="p-3 pt-0">
              <ul className="space-y-1">
                {report.flaggedItems.map((f: string, idx: number) => (
                  <li key={idx} className="text-[11px] text-amber-800 flex gap-1.5">
                    <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>
            </CardContent>
          )}
        </Card>
      )}

      {/* Tile Grid Viewer */}
      <Card className="bg-white overflow-hidden">
        <button
          className="w-full flex items-center gap-2 p-3 hover:bg-slate-50 transition-colors"
          onClick={() => setShowTileGrid(!showTileGrid)}
        >
          <Eye className="h-4 w-4 text-[#2B5797] shrink-0" />
          <span className="text-sm font-bold text-slate-800 flex-1 text-left">View Tile Analyses</span>
          <span className="text-[10px] text-muted-foreground">{tiles?.length ?? 0} tiles</span>
          {showTileGrid ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          )}
        </button>
        {showTileGrid && tiles && (
          <CardContent className="p-3 pt-0">
            {/* Group tiles by page */}
            {Array.from(new Set(tiles.map(t => t.pageNum))).sort().map(pageNum => {
              const pageTiles = tiles.filter(t => t.pageNum === pageNum);
              return (
                <div key={pageNum} className="mb-4">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
                    Page {pageNum + 1}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {pageTiles.map(tile => (
                      <button
                        key={tile.id}
                        className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                          selectedTile === tile.id ? "border-[#2B5797] ring-2 ring-[#2B5797]/30" :
                          tile.status === "complete" ? "border-green-300" :
                          tile.status === "no_data" ? "border-slate-200" :
                          "border-amber-300"
                        }`}
                        onClick={() => setSelectedTile(selectedTile === tile.id ? null : tile.id)}
                      >
                        <img
                          src={tile.imageUrl}
                          alt={`Tile R${tile.tileRow} C${tile.tileCol}`}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                        <div className={`absolute bottom-0 left-0 right-0 text-[8px] px-1 py-0.5 ${
                          tile.status === "complete" ? "bg-green-500/80 text-white" :
                          tile.status === "no_data" ? "bg-slate-400/80 text-white" :
                          "bg-amber-500/80 text-white"
                        }`}>
                          R{tile.tileRow}C{tile.tileCol}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Selected Tile Detail */}
            {selectedTile && (() => {
              const tile = tiles.find(t => t.id === selectedTile);
              if (!tile) return null;
              return (
                <Card className="mt-3 bg-slate-50 border-[#2B5797]/30">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-[#2B5797]">
                        Page {tile.pageNum + 1}, Row {tile.tileRow}, Col {tile.tileCol}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => setSelectedTile(null)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                    <img
                      src={tile.imageUrl}
                      alt="Tile detail"
                      className="w-full rounded-lg mb-2"
                    />
                    <div className="text-[11px] text-slate-700 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                      {tile.analysisText || "No analysis yet"}
                    </div>
                  </CardContent>
                </Card>
              );
            })()}
          </CardContent>
        )}
      </Card>
    </div>
  );
}

// ============ Detail Helper ============

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-[10px] text-muted-foreground">{label}</span>
      <p className="text-[11px] font-medium text-slate-800">{value}</p>
    </div>
  );
}

// ============ Main Page ============

export default function BlueprintAnalyzer() {
  const [, navigate] = useLocation();
  const params = useParams<{ shareId?: string }>();
  const [activeShareId, setActiveShareId] = useState<string | null>(params.shareId || null);
  const [isComplete, setIsComplete] = useState(false);

  // Check if we have a shareId from route params
  const { data: existingStatus } = trpc.blueprint.status.useQuery(
    { shareId: activeShareId! },
    { enabled: !!activeShareId, refetchOnWindowFocus: false }
  );

  useEffect(() => {
    if (existingStatus?.status === "complete" || existingStatus?.status === "error") {
      setIsComplete(true);
    }
  }, [existingStatus?.status]);

  const handleUploadStart = (shareId: string) => {
    setActiveShareId(shareId);
    setIsComplete(false);
    navigate(`/blueprint/${shareId}`, { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#E8EFF7] to-slate-50">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50 shadow-md">
        <div className="container flex items-center gap-3 py-3 max-w-lg mx-auto">
          <button onClick={() => navigate("/")} className="p-1 hover:bg-white/20 rounded-lg transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex-1">
            <h1 className="font-bold text-sm">Blueprint Analyzer</h1>
            <p className="text-[10px] text-blue-200">Upload plans · AI vision analysis · HVAC report</p>
          </div>
          {activeShareId && (
            <button
              onClick={() => { setActiveShareId(null); setIsComplete(false); navigate("/blueprint"); }}
              className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg transition-colors"
            >
              New
            </button>
          )}
        </div>
      </header>

      <main className="container py-4 flex-1 max-w-lg mx-auto">
        {!activeShareId ? (
          <UploadView onUploadStart={handleUploadStart} />
        ) : isComplete && existingStatus?.status === "complete" ? (
          <ReportView shareId={activeShareId} />
        ) : (
          <ProgressView shareId={activeShareId} onComplete={() => setIsComplete(true)} />
        )}
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>
    </div>
  );
}
