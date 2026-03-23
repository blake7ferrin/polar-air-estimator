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
import { useLocation, useRoute } from "wouter";
import {
  ArrowLeft,
  Plus,
  FileText,
  Clock,
  DollarSign,
  Loader2,
  ClipboardCheck,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Star,
  Send,
  ThumbsUp,
  ThumbsDown,
  Wrench,
  Wind,
  Search,
  Filter,
  X,
} from "lucide-react";
import type { Estimate, InspectionReport, DuctCleaningEstimate } from "../../../drizzle/schema";
import { LOGO_WHITE } from "../../../shared/logos";

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  draft: { label: "Draft", color: "text-gray-600", bg: "bg-gray-100", icon: <FileText className="h-3 w-3" /> },
  sent: { label: "Sent", color: "text-blue-700", bg: "bg-blue-100", icon: <Send className="h-3 w-3" /> },
  accepted: { label: "Accepted", color: "text-green-700", bg: "bg-green-100", icon: <ThumbsUp className="h-3 w-3" /> },
  declined: { label: "Declined", color: "text-red-700", bg: "bg-red-100", icon: <ThumbsDown className="h-3 w-3" /> },
};

type ListType = "installs" | "repairs" | "duct-cleaning" | "inspections";

const TYPE_CONFIG: Record<ListType, {
  title: string;
  newPath: string;
  newLabel: string;
  icon: React.ReactNode;
  iconBg: string;
  accentColor: string;
}> = {
  installs: {
    title: "Install Estimates",
    newPath: "/new",
    newLabel: "New Install",
    icon: <DollarSign className="h-4 w-4 text-white" />,
    iconBg: "bg-gradient-to-br from-[#2B5797] to-[#4472C4]",
    accentColor: "text-[#2B5797]",
  },
  repairs: {
    title: "Repair Estimates",
    newPath: "/repair-select",
    newLabel: "New Repair",
    icon: <Wrench className="h-4 w-4 text-white" />,
    iconBg: "bg-gradient-to-br from-amber-500 to-orange-600",
    accentColor: "text-amber-600",
  },
  "duct-cleaning": {
    title: "Duct Cleaning",
    newPath: "/duct-cleaning",
    newLabel: "New Duct Clean",
    icon: <Wind className="h-4 w-4 text-white" />,
    iconBg: "bg-gradient-to-br from-teal-500 to-cyan-600",
    accentColor: "text-teal-600",
  },
  inspections: {
    title: "Inspections",
    newPath: "/new-inspection",
    newLabel: "New Inspection",
    icon: <ClipboardCheck className="h-4 w-4 text-white" />,
    iconBg: "bg-gradient-to-br from-[#2B5797] to-[#4472C4]",
    accentColor: "text-[#2B5797]",
  },
};

export default function EstimateList() {
  const [, navigate] = useLocation();
  const [, params] = useRoute("/list/:type");
  const listType = (params?.type || "installs") as ListType;
  const config = TYPE_CONFIG[listType] || TYPE_CONFIG.installs;

  const utils = trpc.useUtils();
  const { data: estimates, isLoading: estimatesLoading } = trpc.estimates.list.useQuery(undefined, { retry: 1 });
  const { data: inspections, isLoading: inspectionsLoading } = trpc.inspection.list.useQuery(undefined, {
    retry: 1,
    enabled: listType === "inspections",
  });
  const { data: ductCleaningEstimates, isLoading: ductCleaningLoading } = trpc.ductCleaning.list.useQuery(undefined, {
    retry: 1,
    enabled: listType === "duct-cleaning",
  });

  const deleteEstimate = trpc.estimates.delete.useMutation({
    onSuccess: () => utils.estimates.list.invalidate(),
  });
  const deleteInspection = trpc.inspection.delete.useMutation({
    onSuccess: () => utils.inspection.list.invalidate(),
  });
  const deleteDuctCleaning = trpc.ductCleaning.delete.useMutation({
    onSuccess: () => utils.ductCleaning.list.invalidate(),
  });

  const [deleteTarget, setDeleteTarget] = useState<{ type: string; id: number; name: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const handleDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === "estimate") deleteEstimate.mutate({ id: deleteTarget.id });
    else if (deleteTarget.type === "inspection") deleteInspection.mutate({ id: deleteTarget.id });
    else if (deleteTarget.type === "ductCleaning") deleteDuctCleaning.mutate({ id: deleteTarget.id });
    setDeleteTarget(null);
  };

  const isLoading = listType === "inspections" ? inspectionsLoading : listType === "duct-cleaning" ? ductCleaningLoading : estimatesLoading;

  type ListItem = {
    id: number;
    customerName: string;
    status: string;
    createdAt: Date;
    viewPath: string;
    price?: number | null;
    subtitle?: string;
    deleteType: string;
  };

  const items: ListItem[] = useMemo(() => {
    const result: ListItem[] = [];

    if (listType === "installs" && estimates) {
      for (const est of estimates as Estimate[]) {
        if (est.installType === "repair" || est.systemType === "Repair") continue;
        result.push({
          id: est.id,
          customerName: est.customerName || "Unnamed",
          status: est.status || "draft",
          createdAt: new Date(est.createdAt),
          viewPath: `/estimate/${est.shareId}`,
          price: est.customerPrice,
          subtitle: [est.systemType, est.tonnage ? `${est.tonnage}T` : null].filter(Boolean).join(" · "),
          deleteType: "estimate",
        });
      }
    } else if (listType === "repairs" && estimates) {
      for (const est of estimates as Estimate[]) {
        if (est.installType !== "repair" && est.systemType !== "Repair") continue;
        result.push({
          id: est.id,
          customerName: est.customerName || "Unnamed",
          status: est.status || "draft",
          createdAt: new Date(est.createdAt),
          viewPath: `/repair/${est.shareId}`,
          price: est.customerPrice,
          subtitle: "Repair",
          deleteType: "estimate",
        });
      }
    } else if (listType === "duct-cleaning" && ductCleaningEstimates) {
      for (const dc of ductCleaningEstimates as DuctCleaningEstimate[]) {
        result.push({
          id: dc.id,
          customerName: dc.customerName || "Unnamed",
          status: dc.status || "draft",
          createdAt: new Date(dc.createdAt),
          viewPath: `/duct-cleaning/${dc.shareId}`,
          price: dc.customerPrice,
          subtitle: `${dc.numSystems} system${(dc.numSystems || 1) > 1 ? "s" : ""}`,
          deleteType: "ductCleaning",
        });
      }
    } else if (listType === "inspections" && inspections) {
      for (const report of inspections as InspectionReport[]) {
        result.push({
          id: report.id,
          customerName: report.customerName || "Unnamed",
          status: report.overallRating || "pending",
          createdAt: new Date(report.createdAt),
          viewPath: `/inspection/${report.shareId}`,
          price: null,
          subtitle: [report.systemBrand, report.systemTonnage ? `${report.systemTonnage}T` : null].filter(Boolean).join(" · ") || "Inspection",
          deleteType: "inspection",
        });
      }
    }

    result.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return result;
  }, [listType, estimates, inspections, ductCleaningEstimates]);

  // Apply filters
  const filteredItems = useMemo(() => {
    let result = items;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(item => item.customerName.toLowerCase().includes(q));
    }
    if (statusFilter !== "all") {
      result = result.filter(item => item.status === statusFilter);
    }
    return result;
  }, [items, searchQuery, statusFilter]);

  const getItemIcon = (item: ListItem) => {
    if (listType === "inspections") {
      if (item.status === "good") return <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />;
      if (item.status === "fair") return <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />;
      if (item.status === "poor") return <XCircle className="h-3.5 w-3.5 text-red-600" />;
      return <Star className="h-3.5 w-3.5 text-gray-400" />;
    }
    if (listType === "repairs") return <Wrench className="h-3.5 w-3.5 text-amber-600" />;
    if (listType === "duct-cleaning") return <Wind className="h-3.5 w-3.5 text-teal-600" />;
    return <DollarSign className="h-3.5 w-3.5 text-[#2B5797]" />;
  };

  const getItemIconBg = (item: ListItem) => {
    if (listType === "inspections") {
      if (item.status === "good") return "bg-green-100";
      if (item.status === "fair") return "bg-amber-100";
      if (item.status === "poor") return "bg-red-100";
      return "bg-gray-100";
    }
    if (listType === "repairs") return "bg-amber-100";
    if (listType === "duct-cleaning") return "bg-teal-100";
    return "bg-blue-100";
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#E8EFF7] to-white">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50 shadow-md">
        <div className="container flex items-center gap-3 py-3 max-w-lg mx-auto">
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20 h-9 w-9 shrink-0"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className={`w-8 h-8 rounded-full ${config.iconBg} flex items-center justify-center shrink-0`}>
            {config.icon}
          </div>
          <h1 className="font-bold text-base flex-1">{config.title}</h1>
          <Button
            size="sm"
            className="bg-white/20 hover:bg-white/30 text-white text-xs h-8"
            onClick={() => navigate(config.newPath)}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            {config.newLabel}
          </Button>
        </div>
      </header>

      <main className="container py-4 flex-1 max-w-lg mx-auto">
        {/* Search & Filter */}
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
          {listType !== "inspections" && (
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
              {statusFilter !== "all" && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs text-muted-foreground"
                  onClick={() => setStatusFilter("all")}
                >
                  <X className="h-3 w-3 mr-1" /> Clear
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Results */}
        {isLoading ? (
          <div className="flex flex-col items-center py-12 gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-[#2B5797]" />
            <p className="text-xs text-muted-foreground">Loading...</p>
          </div>
        ) : items.length === 0 ? (
          <Card className="border-dashed border-2 bg-white/50">
            <CardContent className="flex flex-col items-center py-10 text-center">
              <FileText className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground mb-4">No {config.title.toLowerCase()} yet</p>
              <Button size="sm" onClick={() => navigate(config.newPath)}>
                <Plus className="h-3 w-3 mr-1" /> {config.newLabel}
              </Button>
            </CardContent>
          </Card>
        ) : filteredItems.length === 0 ? (
          <Card className="border-dashed border-2 bg-white/50">
            <CardContent className="flex flex-col items-center py-8 text-center">
              <Search className="h-8 w-8 text-muted-foreground/30 mb-2" />
              <p className="text-sm text-muted-foreground">No results match your search</p>
              <Button
                variant="link"
                size="sm"
                className="text-xs mt-2"
                onClick={() => { setSearchQuery(""); setStatusFilter("all"); }}
              >
                Clear filters
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <p className="text-xs text-muted-foreground mb-3">
              {searchQuery || statusFilter !== "all"
                ? `Showing ${filteredItems.length} of ${items.length}`
                : `${items.length} total`}
            </p>
            <div className="space-y-2">
              {filteredItems.map((item) => {
                const statusInfo = STATUS_CONFIG[item.status] || STATUS_CONFIG.draft;
                return (
                  <Card key={item.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 cursor-pointer ${getItemIconBg(item)}`}
                          onClick={() => navigate(item.viewPath)}
                        >
                          {getItemIcon(item)}
                        </div>
                        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => navigate(item.viewPath)}>
                          <div className="flex items-center gap-2 mb-0.5">
                            <h4 className="text-sm font-semibold truncate">{item.customerName}</h4>
                            {listType !== "inspections" && (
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
                            {item.subtitle && <span className="truncate">{item.subtitle}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {item.price ? (
                            <span className={`text-sm font-bold ${config.accentColor}`}>
                              ${item.price.toLocaleString()}
                            </span>
                          ) : null}
                          <button
                            className="p-2 rounded-full hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget({ type: item.deleteType, id: item.id, name: item.customerName });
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
          </>
        )}
      </main>

      {/* Delete Dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this item?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the item for <strong>{deleteTarget?.name}</strong>? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white">
              <Trash2 className="h-4 w-4 mr-1" /> Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
