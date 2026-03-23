import { useState, useMemo } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {
  Plus, FileText, Clock, DollarSign, Loader2, ClipboardCheck,
  Trash2, CheckCircle2, AlertTriangle, XCircle, Star,
  Send, ThumbsUp, ThumbsDown, Wrench, Wind, FolderOpen,
  Search, Filter, X, Settings, Sparkles, MessageCircle
} from "lucide-react";
import type { Estimate, InspectionReport, DuctCleaningEstimate } from "../../../drizzle/schema";
import { LOGO_WHITE } from "../../../shared/logos";

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  draft: { label: "Draft", color: "text-gray-600", bg: "bg-gray-100", icon: <FileText className="h-3 w-3" /> },
  sent: { label: "Sent", color: "text-blue-700", bg: "bg-blue-100", icon: <Send className="h-3 w-3" /> },
  accepted: { label: "Accepted", color: "text-green-700", bg: "bg-green-100", icon: <ThumbsUp className="h-3 w-3" /> },
  declined: { label: "Declined", color: "text-red-700", bg: "bg-red-100", icon: <ThumbsDown className="h-3 w-3" /> },
};

type UnifiedItem = {
  id: number;
  type: "install" | "repair" | "duct_cleaning" | "inspection";
  customerName: string;
  status: string;
  createdAt: Date;
  shareId: string;
  viewPath: string;
  price?: number | null;
  subtitle?: string;
  icon: React.ReactNode;
  iconBg: string;
};

export default function Home() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { data: estimates, isLoading: estimatesLoading, error: estimatesError } = trpc.estimates.list.useQuery(undefined, { retry: 1, retryDelay: 2000 });
  const { data: inspections, isLoading: inspectionsLoading, error: inspectionsError } = trpc.inspection.list.useQuery(undefined, { retry: 1, retryDelay: 2000 });
  const { data: ductCleaningEstimates, isLoading: ductCleaningLoading, error: ductCleaningError } = trpc.ductCleaning.list.useQuery(undefined, { retry: 1, retryDelay: 2000 });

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
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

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
  const hasError = !isLoading && (estimatesError || inspectionsError || ductCleaningError);

  // Build unified list of all items
  const allItems: UnifiedItem[] = useMemo(() => {
    const items: UnifiedItem[] = [];

    // Install & Repair estimates
    if (estimates) {
      for (const est of estimates as Estimate[]) {
        const isRepair = est.installType === "repair" || est.systemType === "Repair";
        items.push({
          id: est.id,
          type: isRepair ? "repair" : "install",
          customerName: est.customerName || "Unnamed",
          status: est.status || "draft",
          createdAt: new Date(est.createdAt),
          shareId: est.shareId,
          viewPath: isRepair ? `/repair/${est.shareId}` : `/estimate/${est.shareId}`,
          price: est.customerPrice,
          subtitle: isRepair ? "Repair" : [est.systemType, est.tonnage ? `${est.tonnage}T` : null].filter(Boolean).join(" · "),
          icon: isRepair ? <Wrench className="h-3.5 w-3.5 text-amber-600" /> : <DollarSign className="h-3.5 w-3.5 text-[#2B5797]" />,
          iconBg: isRepair ? "bg-amber-100" : "bg-blue-100",
        });
      }
    }

    // Inspections
    if (inspections) {
      for (const report of inspections as InspectionReport[]) {
        const ratingIcon = report.overallRating === "good" ? <CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> :
          report.overallRating === "fair" ? <AlertTriangle className="h-3.5 w-3.5 text-amber-600" /> :
          report.overallRating === "poor" ? <XCircle className="h-3.5 w-3.5 text-red-600" /> :
          <Star className="h-3.5 w-3.5 text-gray-400" />;
        const ratingBg = report.overallRating === "good" ? "bg-green-100" :
          report.overallRating === "fair" ? "bg-amber-100" :
          report.overallRating === "poor" ? "bg-red-100" : "bg-gray-100";
        items.push({
          id: report.id,
          type: "inspection",
          customerName: report.customerName || "Unnamed",
          status: "draft", // inspections don't have a status field like estimates
          createdAt: new Date(report.createdAt),
          shareId: report.shareId,
          viewPath: `/inspection/${report.shareId}`,
          price: null,
          subtitle: [report.systemBrand, report.systemTonnage ? `${report.systemTonnage}T` : null].filter(Boolean).join(" · ") || "Inspection",
          icon: ratingIcon,
          iconBg: ratingBg,
        });
      }
    }

    // Duct cleaning
    if (ductCleaningEstimates) {
      for (const dc of ductCleaningEstimates as DuctCleaningEstimate[]) {
        items.push({
          id: dc.id,
          type: "duct_cleaning",
          customerName: dc.customerName || "Unnamed",
          status: dc.status || "draft",
          createdAt: new Date(dc.createdAt),
          shareId: dc.shareId,
          viewPath: `/duct-cleaning/${dc.shareId}`,
          price: dc.customerPrice,
          subtitle: `${dc.numSystems} system${(dc.numSystems || 1) > 1 ? "s" : ""}${dc.selectedTier ? ` · ${dc.selectedTier.charAt(0).toUpperCase() + dc.selectedTier.slice(1)}` : ""}`,
          icon: <Wind className="h-3.5 w-3.5 text-teal-600" />,
          iconBg: "bg-teal-100",
        });
      }
    }

    // Sort by most recent first
    items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return items;
  }, [estimates, inspections, ductCleaningEstimates]);

  // Apply filters
  const filteredItems = useMemo(() => {
    let result = allItems;

    // Search by customer name
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(item => item.customerName.toLowerCase().includes(q));
    }

    // Status filter
    if (statusFilter !== "all") {
      result = result.filter(item => item.status === statusFilter);
    }

    // Type filter
    if (typeFilter !== "all") {
      result = result.filter(item => item.type === typeFilter);
    }

    return result;
  }, [allItems, searchQuery, statusFilter, typeFilter]);

  const hasActiveFilters = searchQuery.trim() !== "" || statusFilter !== "all" || typeFilter !== "all";

  const TYPE_LABELS: Record<string, string> = {
    install: "Install",
    repair: "Repair",
    duct_cleaning: "Duct Cleaning",
    inspection: "Inspection",
  };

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
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("/settings/integrations")}
              className="flex items-center gap-1.5 text-xs bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg transition-colors"
            >
              <Settings className="h-3.5 w-3.5" />
              HCP
            </button>
            <button
              onClick={() => navigate("/documents")}
              className="flex items-center gap-1.5 text-xs bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg transition-colors"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Docs
            </button>
          </div>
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

        {/* AI Assistant Banner */}
        <Card
          className="cursor-pointer mb-4 bg-gradient-to-r from-[#2B5797] to-[#4472C4] border-0 hover:shadow-lg transition-all group"
          onClick={() => navigate("/ai-chat")}
        >
          <CardContent className="p-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-sm text-white">AI Assistant</h3>
              <p className="text-[11px] text-blue-200 leading-tight">Search pricebook, find estimates, calculate pricing, build custom PDFs</p>
            </div>
            <MessageCircle className="h-5 w-5 text-white/60 shrink-0" />
          </CardContent>
        </Card>

        {/* Search & Filters */}
        <div className="mb-4 space-y-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by customer name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-8 h-10 text-sm bg-white"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-8 text-xs bg-white flex-1">
                <Filter className="h-3 w-3 mr-1 text-muted-foreground" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="accepted">Accepted</SelectItem>
                <SelectItem value="declined">Declined</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-8 text-xs bg-white flex-1">
                <Filter className="h-3 w-3 mr-1 text-muted-foreground" />
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="install">Install</SelectItem>
                <SelectItem value="repair">Repair</SelectItem>
                <SelectItem value="duct_cleaning">Duct Cleaning</SelectItem>
                <SelectItem value="inspection">Inspection</SelectItem>
              </SelectContent>
            </Select>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => { setSearchQuery(""); setStatusFilter("all"); setTypeFilter("all"); }}
              >
                <X className="h-3 w-3 mr-1" /> Clear
              </Button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center py-12 gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-[#2B5797]" />
            <p className="text-xs text-muted-foreground">Loading estimates...</p>
          </div>
        ) : hasError ? (
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="flex flex-col items-center py-8 text-center gap-3">
              <AlertTriangle className="h-8 w-8 text-amber-500" />
              <div>
                <p className="text-sm font-medium text-amber-800">Unable to load estimates</p>
                <p className="text-xs text-amber-600 mt-1">The database is temporarily unavailable. Your data is safe — please try again in a moment.</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="text-xs border-amber-300 text-amber-700 hover:bg-amber-100"
                onClick={() => {
                  utils.estimates.list.invalidate();
                  utils.inspection.list.invalidate();
                  utils.ductCleaning.list.invalidate();
                }}
              >
                Try Again
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Results Count */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-muted-foreground">
                {hasActiveFilters
                  ? `Showing ${filteredItems.length} of ${allItems.length}`
                  : `${allItems.length} total`}
              </span>
            </div>

            {allItems.length === 0 ? (
              <Card className="border-dashed border-2 bg-white/50">
                <CardContent className="flex flex-col items-center py-10 text-center">
                  <FileText className="h-10 w-10 text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground mb-4">No estimates or reports yet</p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => navigate("/new")} className="text-xs">
                      <Plus className="h-3 w-3 mr-1" /> Install Estimate
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => navigate("/repair-select")} className="text-xs">
                      <Plus className="h-3 w-3 mr-1" /> Repair Estimate
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : filteredItems.length === 0 ? (
              <Card className="border-dashed border-2 bg-white/50">
                <CardContent className="flex flex-col items-center py-8 text-center">
                  <Search className="h-8 w-8 text-muted-foreground/30 mb-2" />
                  <p className="text-sm text-muted-foreground">No results match your filters</p>
                  <Button
                    variant="link"
                    size="sm"
                    className="text-xs mt-2"
                    onClick={() => { setSearchQuery(""); setStatusFilter("all"); setTypeFilter("all"); }}
                  >
                    Clear all filters
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {filteredItems.map((item) => {
                  const statusKey = item.status || "draft";
                  const statusInfo = STATUS_CONFIG[statusKey] || STATUS_CONFIG.draft;
                  const deleteType = item.type === "duct_cleaning" ? "ductCleaning" as const :
                    item.type === "inspection" ? "inspection" as const : "estimate" as const;

                  return (
                    <Card key={`${item.type}-${item.id}`} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 cursor-pointer ${item.iconBg}`}
                            onClick={() => navigate(item.viewPath)}
                          >
                            {item.icon}
                          </div>
                          <div
                            className="flex-1 min-w-0 cursor-pointer"
                            onClick={() => navigate(item.viewPath)}
                          >
                            <div className="flex items-center gap-2 mb-0.5">
                              <h4 className="text-sm font-semibold truncate">{item.customerName}</h4>
                              {item.type !== "inspection" && (
                                <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${statusInfo.bg} ${statusInfo.color} flex-shrink-0`}>
                                  {statusInfo.icon}
                                  {statusInfo.label}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                              <span className="flex items-center gap-0.5">
                                <Clock className="h-2.5 w-2.5" />
                                {item.createdAt.toLocaleDateString()}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-medium ${
                                item.type === "install" ? "bg-blue-50 text-blue-600" :
                                item.type === "repair" ? "bg-amber-50 text-amber-600" :
                                item.type === "duct_cleaning" ? "bg-teal-50 text-teal-600" :
                                "bg-gray-50 text-gray-600"
                              }`}>
                                {TYPE_LABELS[item.type]}
                              </span>
                              {item.subtitle && <span className="truncate">{item.subtitle}</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {item.price ? (
                              <span className="text-sm font-bold text-[#2B5797]">
                                ${item.price.toLocaleString()}
                              </span>
                            ) : null}
                            <button
                              className="p-2 rounded-full hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTarget({ type: deleteType, id: item.id, name: item.customerName });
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
              Are you sure you want to delete the item for <strong>{deleteTarget?.name}</strong>? This action cannot be undone.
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
