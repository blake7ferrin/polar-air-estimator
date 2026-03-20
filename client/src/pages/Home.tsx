import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {
  Plus, FileText, Clock, DollarSign, Loader2, ClipboardCheck,
  Wrench, Star, ArrowRight, CheckCircle2, AlertTriangle, XCircle
} from "lucide-react";
import type { Estimate, InspectionReport } from "../../../drizzle/schema";

import { LOGO_WHITE } from "../../../shared/logos";

export default function Home() {
  const [, navigate] = useLocation();
  const { data: estimates, isLoading: estimatesLoading } = trpc.estimates.list.useQuery();
  const { data: inspections, isLoading: inspectionsLoading } = trpc.inspection.list.useQuery();

  const isLoading = estimatesLoading || inspectionsLoading;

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
        </div>
      </header>

      <main className="container py-6 flex-1 max-w-lg mx-auto">
        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <Card
            className="cursor-pointer hover:shadow-lg transition-all border-2 border-transparent hover:border-[#4472C4] group"
            onClick={() => navigate("/new-inspection")}
          >
            <CardContent className="p-4 text-center">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#2B5797] to-[#4472C4] flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                <ClipboardCheck className="h-6 w-6 text-white" />
              </div>
              <h3 className="font-bold text-sm text-[#2B5797]">New Inspection</h3>
              <p className="text-[10px] text-muted-foreground mt-1">System evaluation report</p>
            </CardContent>
          </Card>

          <Card
            className="cursor-pointer hover:shadow-lg transition-all border-2 border-transparent hover:border-[#4472C4] group"
            onClick={() => navigate("/new")}
          >
            <CardContent className="p-4 text-center">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#4472C4] to-[#2B5797] flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                <DollarSign className="h-6 w-6 text-white" />
              </div>
              <h3 className="font-bold text-sm text-[#2B5797]">New Estimate</h3>
              <p className="text-[10px] text-muted-foreground mt-1">Build customer quote</p>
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
                    <Card
                      key={report.id}
                      className="cursor-pointer hover:shadow-md transition-shadow"
                      onClick={() => navigate(`/inspection/${report.shareId}`)}
                    >
                      <CardContent className="p-3">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                            report.overallRating === "good" ? "bg-green-100" :
                            report.overallRating === "fair" ? "bg-amber-100" :
                            report.overallRating === "poor" ? "bg-red-100" : "bg-gray-100"
                          }`}>
                            {report.overallRating === "good" ? <CheckCircle2 className="h-4 w-4 text-green-600" /> :
                             report.overallRating === "fair" ? <AlertTriangle className="h-4 w-4 text-amber-600" /> :
                             report.overallRating === "poor" ? <XCircle className="h-4 w-4 text-red-600" /> :
                             <Star className="h-4 w-4 text-gray-400" />}
                          </div>
                          <div className="flex-1 min-w-0">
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
                          <ArrowRight className="h-4 w-4 text-muted-foreground" />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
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
                  {(estimates as Estimate[]).map((est) => (
                    <Card
                      key={est.id}
                      className="cursor-pointer hover:shadow-md transition-shadow"
                      onClick={() => navigate(`/estimate/${est.shareId}`)}
                    >
                      <CardContent className="p-3">
                        <div className="flex items-center justify-between">
                          <div className="flex-1 min-w-0">
                            <h4 className="text-sm font-semibold truncate">{est.customerName || "Unnamed"}</h4>
                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                              <span className="flex items-center gap-0.5">
                                <Clock className="h-2.5 w-2.5" />
                                {new Date(est.createdAt).toLocaleDateString()}
                              </span>
                              {est.systemType && <span>{est.systemType}</span>}
                              {est.tonnage && <span>{est.tonnage}T</span>}
                            </div>
                          </div>
                          <div className="text-right ml-3">
                            {est.customerPrice ? (
                              <span className="text-sm font-bold text-[#2B5797]">
                                ${est.customerPrice.toLocaleString()}
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                                Draft
                              </span>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>
    </div>
  );
}
