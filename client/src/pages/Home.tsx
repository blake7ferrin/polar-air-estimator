import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {
  Plus, FileText, Clock, DollarSign, Loader2, ClipboardCheck,
  Trash2, ArrowRight, CheckCircle2, AlertTriangle, XCircle, Star,
  Send, ThumbsUp, ThumbsDown, Wrench, Wind, FolderOpen
} from "lucide-react";
import type { Estimate, InspectionReport, DuctCleaningEstimate } from "../../../drizzle/schema";
import { LOGO_WHITE } from "../../../shared/logos";

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  draft: { label: "Draft", color: "text-gray-600", bg: "bg-gray-100", icon: <FileText className="h-3 w-3" /> },
  sent: { label: "Sent", color: "text-blue-700", bg: "bg-blue-100", icon: <Send className="h-3 w-3" /> },
  accepted: { label: "Accepted", color: "text-green-700", bg: "bg-green-100", icon: <ThumbsUp className="h-3 w-3" /> },
  declined: { label: "Declined", color: "text-red-700", bg: "bg-red-100", icon: <ThumbsDown className="h-3 w-3" /> },
};

export default function Home() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { data: estimates, isLoading: estimatesLoading } = trpc.estimates.list.useQuery();
  const { data: inspections, isLoading: inspectionsLoading } = trpc.inspection.list.useQuery();
  const { data: ductCleaningEstimates, isLoading: ductCleaningLoading } = trpc.ductCleaning.list.useQuery();

  const deleteEstimate = trpc.estimates.delete.useMutation({
    onSuccess: () => utils.estimates.list.invalidate(),
  });
  const deleteInspection = trpc.inspection.delete.useMutation({
    onSuccess: () => utils.inspection.list.invalidate(),
  });
  const deleteDuctCleaning = trpc.ductCleaning.delete.useMutation({
    onSuccess: () => utils.ductCleaning.list.invalidate(),
  });

  const [deleteTarget, setDeleteTarget] = useState<{ type: "estimate" | "inspection" | "ductCleaning"; id: number; name: string } | null>(null);

  const handleDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === "estimate") {
      deleteEstimate.mutate({ id: deleteTarget.id });
    } else if (deleteTarget.type === "inspection") {
      deleteInspection.mutate({ id: deleteTarget.id });
    } else if (deleteTarget.type === "ductCleaning") {
      deleteDuctCleaning.mutate({ id: deleteTarget.id });
    }
    setDeleteTarget(null);
  };

  const isLoading = estimatesLoading || inspectionsLoading || ductCleaningLoading;

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#E8EFF7] to-white">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50 shadow-md">
        <div className="container flex items-center justify-between py-3">
          <div className="flex items-center gap-2">
            <img src={LOGO_WHITE} alt="Polar Air" className="h-8 w-auto" />
            <div>
              <span className="font-bold text-sm block leading-tight">Polar Air</span>
              <span className="text-[10px] opacity-70">Field Tools</span>
            </div>
          </div>
          <button
            onClick={() => navigate("/documents")}
            className="flex items-center gap-1.5 text-xs bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg transition-colors"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Docs
          </button>
        </div>
      </header>

      <main className="container py-6 flex-1 max-w-lg mx-auto">
        {/* Quick Actions */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          <Card
            className="cursor-pointer hover:shadow-lg transition-all border-2 border-transparent hover:border-[#4472C4] group"
            onClick={() => navigate("/new-inspection")}
          >
            <CardContent className="p-3 text-center">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#2B5797] to-[#4472C4] flex items-center justify-center mx-auto mb-1.5 group-hover:scale-110 transition-transform">
                <ClipboardCheck className="h-4 w-4 text-white" />
              </div>
              <h3 className="font-bold text-[10px] text-[#2B5797]">Inspect</h3>
              <p className="text-[9px] text-muted-foreground mt-0.5">Eval report</p>
            </CardContent>
          </Card>

          <Card
            className="cursor-pointer hover:shadow-lg transition-all border-2 border-transparent hover:border-[#4472C4] group"
            onClick={() => navigate("/new")}
          >
            <CardContent className="p-3 text-center">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#4472C4] to-[#2B5797] flex items-center justify-center mx-auto mb-1.5 group-hover:scale-110 transition-transform">
                <DollarSign className="h-4 w-4 text-white" />
              </div>
              <h3 className="font-bold text-[10px] text-[#2B5797]">Install</h3>
              <p className="text-[9px] text-muted-foreground mt-0.5">New system</p>
            </CardContent>
          </Card>

          <Card
            className="cursor-pointer hover:shadow-lg transition-all border-2 border-transparent hover:border-[#4472C4] group"
            onClick={() => navigate("/repair-select")}
          >
            <CardContent className="p-3 text-center">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center mx-auto mb-1.5 group-hover:scale-110 transition-transform">
                <Wrench className="h-4 w-4 text-white" />
              </div>
              <h3 className="font-bold text-[10px] text-[#2B5797]">Repair</h3>
              <p className="text-[9px] text-muted-foreground mt-0.5">Service quote</p>
            </CardContent>
          </Card>

          <Card
            className="cursor-pointer hover:shadow-lg transition-all border-2 border-transparent hover:border-[#4472C4] group"
            onClick={() => navigate("/duct-cleaning")}
          >
            <CardContent className="p-3 text-center">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center mx-auto mb-1.5 group-hover:scale-110 transition-transform">
                <Wind className="h-4 w-4 text-white" />
              </div>
              <h3 className="font-bold text-[10px] text-[#2B5797]">Duct Clean</h3>
              <p className="text-[9px] text-muted-foreground mt-0.5">Cleaning est.</p>
            </CardContent>
          </Card>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[#2B5797]" />
          </div>
        ) : (
          <>
            {/* Recent Inspection Reports */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[#2B5797] flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4" /> Inspection Reports
                </h2>
                {inspections && inspections.length > 0 && (
                  <span className="text-xs text-muted-foreground">{inspections.length} total</span>
                )}
              </div>

              {!inspections || inspections.length === 0 ? (
                <Card className="border-dashed border-2 bg-white/50">
                  <CardContent className="flex flex-col items-center py-6 text-center">
                    <ClipboardCheck className="h-8 w-8 text-muted-foreground/30 mb-2" />
                    <p className="text-xs text-muted-foreground mb-3">No inspection reports yet</p>
                    <Button size="sm" variant="outline" onClick={() => navigate("/new-inspection")} className="text-xs">
                      <Plus className="h-3 w-3 mr-1" /> Create First Report
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  {(inspections as InspectionReport[]).map((report) => (
                    <Card key={report.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 cursor-pointer ${
                              report.overallRating === "good" ? "bg-green-100" :
                              report.overallRating === "fair" ? "bg-amber-100" :
                              report.overallRating === "poor" ? "bg-red-100" : "bg-gray-100"
                            }`}
                            onClick={() => navigate(`/inspection/${report.shareId}`)}
                          >
                            {report.overallRating === "good" ? <CheckCircle2 className="h-4 w-4 text-green-600" /> :
                             report.overallRating === "fair" ? <AlertTriangle className="h-4 w-4 text-amber-600" /> :
                             report.overallRating === "poor" ? <XCircle className="h-4 w-4 text-red-600" /> :
                             <Star className="h-4 w-4 text-gray-400" />}
                          </div>
                          <div
                            className="flex-1 min-w-0 cursor-pointer"
                            onClick={() => navigate(`/inspection/${report.shareId}`)}
                          >
                            <h4 className="text-sm font-semibold truncate">{report.customerName || "Unnamed"}</h4>
                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                              <span className="flex items-center gap-0.5">
                                <Clock className="h-2.5 w-2.5" />
                                {new Date(report.createdAt).toLocaleDateString()}
                              </span>
                              {report.systemBrand && <span>{report.systemBrand}</span>}
                              {report.systemTonnage && <span>{report.systemTonnage}T</span>}
                            </div>
                          </div>
                          <button
                            className="p-2 rounded-full hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors flex-shrink-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget({ type: "inspection", id: report.id, name: report.customerName || "this report" });
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {/* Duct Cleaning Estimates */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[#2B5797] flex items-center gap-2">
                  <Wind className="h-4 w-4" /> Duct Cleaning
                </h2>
                {ductCleaningEstimates && ductCleaningEstimates.length > 0 && (
                  <span className="text-xs text-muted-foreground">{ductCleaningEstimates.length} total</span>
                )}
              </div>

              {!ductCleaningEstimates || ductCleaningEstimates.length === 0 ? (
                <Card className="border-dashed border-2 bg-white/50">
                  <CardContent className="flex flex-col items-center py-6 text-center">
                    <Wind className="h-8 w-8 text-muted-foreground/30 mb-2" />
                    <p className="text-xs text-muted-foreground mb-3">No duct cleaning estimates yet</p>
                    <Button size="sm" variant="outline" onClick={() => navigate("/duct-cleaning")} className="text-xs">
                      <Plus className="h-3 w-3 mr-1" /> Create First Duct Cleaning Est.
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  {(ductCleaningEstimates as DuctCleaningEstimate[]).map((dc) => {
                    const statusKey = dc.status || "draft";
                    const statusInfo = STATUS_CONFIG[statusKey] || STATUS_CONFIG.draft;
                    return (
                      <Card key={dc.id} className="hover:shadow-md transition-shadow">
                        <CardContent className="p-3">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 cursor-pointer bg-teal-100"
                              onClick={() => navigate(`/duct-cleaning/${dc.shareId}`)}
                            >
                              <Wind className="h-4 w-4 text-teal-600" />
                            </div>
                            <div
                              className="flex-1 min-w-0 cursor-pointer"
                              onClick={() => navigate(`/duct-cleaning/${dc.shareId}`)}
                            >
                              <div className="flex items-center gap-2 mb-0.5">
                                <h4 className="text-sm font-semibold truncate">{dc.customerName || "Unnamed"}</h4>
                                <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${statusInfo.bg} ${statusInfo.color} flex-shrink-0`}>
                                  {statusInfo.icon}
                                  {statusInfo.label}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                                <span className="flex items-center gap-0.5">
                                  <Clock className="h-2.5 w-2.5" />
                                  {new Date(dc.createdAt).toLocaleDateString()}
                                </span>
                                <span>{dc.numSystems} system{(dc.numSystems || 1) > 1 ? 's' : ''}</span>
                                <span>{dc.selectedTier ? dc.selectedTier.charAt(0).toUpperCase() + dc.selectedTier.slice(1) : ''}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              {dc.customerPrice ? (
                                <span className="text-sm font-bold text-[#2B5797]">
                                  ${dc.customerPrice.toLocaleString()}
                                </span>
                              ) : null}
                              <button
                                className="p-2 rounded-full hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteTarget({ type: "ductCleaning", id: dc.id, name: dc.customerName || "this estimate" });
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Estimates */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[#2B5797] flex items-center gap-2">
                  <FileText className="h-4 w-4" /> Estimates
                </h2>
                {estimates && estimates.length > 0 && (
                  <span className="text-xs text-muted-foreground">{estimates.length} total</span>
                )}
              </div>

              {!estimates || estimates.length === 0 ? (
                <Card className="border-dashed border-2 bg-white/50">
                  <CardContent className="flex flex-col items-center py-6 text-center">
                    <FileText className="h-8 w-8 text-muted-foreground/30 mb-2" />
                    <p className="text-xs text-muted-foreground mb-3">No estimates yet</p>
                    <Button size="sm" variant="outline" onClick={() => navigate("/new")} className="text-xs">
                      <Plus className="h-3 w-3 mr-1" /> Create First Estimate
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-2">
                  {(estimates as Estimate[]).map((est) => {
                    const statusKey = est.status || "draft";
                    const statusInfo = STATUS_CONFIG[statusKey] || STATUS_CONFIG.draft;
                    const isRepair = est.installType === "repair" || est.systemType === "Repair";
                    const viewPath = isRepair ? `/repair/${est.shareId}` : `/estimate/${est.shareId}`;

                    return (
                      <Card key={est.id} className="hover:shadow-md transition-shadow">
                        <CardContent className="p-3">
                          <div className="flex items-center gap-3">
                            {isRepair && (
                              <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 bg-amber-100 cursor-pointer" onClick={() => navigate(viewPath)}>
                                <Wrench className="h-3.5 w-3.5 text-amber-600" />
                              </div>
                            )}
                            <div
                              className="flex-1 min-w-0 cursor-pointer"
                              onClick={() => navigate(viewPath)}
                            >
                              <div className="flex items-center gap-2 mb-0.5">
                                <h4 className="text-sm font-semibold truncate">{est.customerName || "Unnamed"}</h4>
                                <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${statusInfo.bg} ${statusInfo.color} flex-shrink-0`}>
                                  {statusInfo.icon}
                                  {statusInfo.label}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                                <span className="flex items-center gap-0.5">
                                  <Clock className="h-2.5 w-2.5" />
                                  {new Date(est.createdAt).toLocaleDateString()}
                                </span>
                                {est.systemType && <span>{est.systemType}</span>}
                                {est.tonnage && <span>{est.tonnage}T</span>}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              {est.customerPrice ? (
                                <span className="text-sm font-bold text-[#2B5797]">
                                  ${est.customerPrice.toLocaleString()}
                                </span>
                              ) : null}
                              <button
                                className="p-2 rounded-full hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteTarget({ type: "estimate", id: est.id, name: est.customerName || "this estimate" });
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.type === "estimate" ? "Estimate" : deleteTarget?.type === "ductCleaning" ? "Duct Cleaning Estimate" : "Report"}?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the {deleteTarget?.type} for <strong>{deleteTarget?.name}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              <Trash2 className="h-4 w-4 mr-1" /> Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
