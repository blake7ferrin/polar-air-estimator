import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {
  Loader2, ClipboardCheck, DollarSign,
  Wrench, Wind, FolderOpen,
  Settings, MessageCircle,
  TrendingUp, TrendingDown, BarChart3,
  ChevronRight, ArrowUpRight, FileText,
} from "lucide-react";
import { LARRY_AVATAR } from "../../../shared/larry";
import { LOGO_WHITE } from "../../../shared/logos";

const fmt = (n: number) => {
  if (n >= 1000000) return `$${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `$${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return `$${n.toLocaleString()}`;
};

export default function Home() {
  const [, navigate] = useLocation();
  const { data: analytics, isLoading: analyticsLoading } = trpc.analytics.dashboard.useQuery(undefined, {
    retry: 1,
    retryDelay: 2000,
    refetchOnWindowFocus: false,
  });

  // Mini bar chart for weekly trend
  const trendBars = useMemo(() => {
    if (!analytics?.weeklyTrend) return [];
    const maxEst = Math.max(...analytics.weeklyTrend.map(w => w.estimates), 1);
    return analytics.weeklyTrend.map(w => ({
      ...w,
      height: Math.max(4, (w.estimates / maxEst) * 48),
    }));
  }, [analytics?.weeklyTrend]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#E8EFF7] to-slate-50">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50 shadow-md">
        <div className="container flex items-center justify-between py-3 max-w-lg mx-auto">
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

      <main className="container py-4 flex-1 max-w-lg mx-auto space-y-4">
        {/* Larry Card */}
        <Card
          className="cursor-pointer bg-gradient-to-r from-[#2B5797] to-[#4472C4] border-0 hover:shadow-lg transition-all group"
          onClick={() => navigate("/ai-chat")}
        >
          <CardContent className="p-4 flex items-center gap-3">
            <img src={LARRY_AVATAR} alt="Larry" className="w-11 h-11 rounded-full object-cover shrink-0 group-hover:scale-110 transition-transform ring-2 ring-white/30" />
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-sm text-white">Ask Larry</h3>
              <p className="text-[11px] text-blue-200 leading-tight mt-0.5">
                Snap a data plate, search pricebook, build custom PDFs, voice commands
              </p>
            </div>
            <MessageCircle className="h-5 w-5 text-white/60 shrink-0 group-hover:text-white transition-colors" />
          </CardContent>
        </Card>

        {/* Blueprint Analyzer Card */}
        <Card
          className="cursor-pointer bg-gradient-to-r from-indigo-600 to-purple-600 border-0 hover:shadow-lg transition-all group"
          onClick={() => navigate("/blueprint")}
        >
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
              <FileText className="h-5 w-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-sm text-white">Blueprint Analyzer</h3>
              <p className="text-[11px] text-purple-200 leading-tight mt-0.5">
                Upload plans, AI reads every detail, auto-generates HVAC report
              </p>
            </div>
            <ChevronRight className="h-5 w-5 text-white/60 shrink-0 group-hover:text-white transition-colors" />
          </CardContent>
        </Card>

        {/* 4 Category Boxes */}
        <div className="grid grid-cols-2 gap-3">
          {/* Installs */}
          <Card
            className="cursor-pointer hover:shadow-lg transition-all border-2 border-transparent hover:border-[#4472C4] group"
            onClick={() => navigate("/list/installs")}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2B5797] to-[#4472C4] flex items-center justify-center group-hover:scale-110 transition-transform">
                  <DollarSign className="h-5 w-5 text-white" />
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-[#2B5797] transition-colors" />
              </div>
              <h3 className="font-bold text-sm text-slate-800">Installs</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">New system estimates</p>
              {analytics && (
                <p className="text-lg font-bold text-[#2B5797] mt-2">{analytics.counts.installs}</p>
              )}
              <Button
                size="sm"
                className="w-full mt-2 bg-[#2B5797]/10 text-[#2B5797] hover:bg-[#2B5797] hover:text-white text-xs h-7"
                onClick={(e) => { e.stopPropagation(); navigate("/new"); }}
              >
                + New Install
              </Button>
            </CardContent>
          </Card>

          {/* Repairs */}
          <Card
            className="cursor-pointer hover:shadow-lg transition-all border-2 border-transparent hover:border-amber-400 group"
            onClick={() => navigate("/list/repairs")}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Wrench className="h-5 w-5 text-white" />
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-amber-600 transition-colors" />
              </div>
              <h3 className="font-bold text-sm text-slate-800">Repairs</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">Service quotes</p>
              {analytics && (
                <p className="text-lg font-bold text-amber-600 mt-2">{analytics.counts.repairs}</p>
              )}
              <Button
                size="sm"
                className="w-full mt-2 bg-amber-500/10 text-amber-700 hover:bg-amber-500 hover:text-white text-xs h-7"
                onClick={(e) => { e.stopPropagation(); navigate("/repair-select"); }}
              >
                + New Repair
              </Button>
            </CardContent>
          </Card>

          {/* Duct Cleaning */}
          <Card
            className="cursor-pointer hover:shadow-lg transition-all border-2 border-transparent hover:border-teal-400 group"
            onClick={() => navigate("/list/duct-cleaning")}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Wind className="h-5 w-5 text-white" />
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-teal-600 transition-colors" />
              </div>
              <h3 className="font-bold text-sm text-slate-800">Duct Cleaning</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">Cleaning estimates</p>
              {analytics && (
                <p className="text-lg font-bold text-teal-600 mt-2">{analytics.counts.ductCleaning}</p>
              )}
              <Button
                size="sm"
                className="w-full mt-2 bg-teal-500/10 text-teal-700 hover:bg-teal-500 hover:text-white text-xs h-7"
                onClick={(e) => { e.stopPropagation(); navigate("/duct-cleaning"); }}
              >
                + New Duct Clean
              </Button>
            </CardContent>
          </Card>

          {/* Inspections */}
          <Card
            className="cursor-pointer hover:shadow-lg transition-all border-2 border-transparent hover:border-[#4472C4] group"
            onClick={() => navigate("/list/inspections")}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2B5797] to-[#4472C4] flex items-center justify-center group-hover:scale-110 transition-transform">
                  <ClipboardCheck className="h-5 w-5 text-white" />
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-[#2B5797] transition-colors" />
              </div>
              <h3 className="font-bold text-sm text-slate-800">Inspections</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">Evaluation reports</p>
              {analytics && (
                <p className="text-lg font-bold text-[#2B5797] mt-2">{analytics.counts.inspections}</p>
              )}
              <Button
                size="sm"
                className="w-full mt-2 bg-[#2B5797]/10 text-[#2B5797] hover:bg-[#2B5797] hover:text-white text-xs h-7"
                onClick={(e) => { e.stopPropagation(); navigate("/new-inspection"); }}
              >
                + New Inspection
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Analytics Section */}
        {analyticsLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-[#2B5797]" />
            <span className="text-xs text-muted-foreground ml-2">Loading analytics...</span>
          </div>
        ) : analytics ? (
          <div className="space-y-3">
            {/* Section Header */}
            <div className="flex items-center gap-2 pt-2">
              <BarChart3 className="h-4 w-4 text-[#2B5797]" />
              <h2 className="font-bold text-sm text-slate-800">Analytics</h2>
            </div>

            {/* Conversion Rate Cards */}
            <div className="grid grid-cols-2 gap-2">
              <Card className="bg-white">
                <CardContent className="p-3">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">Overall Conversion</p>
                  <div className="flex items-end gap-2 mt-1">
                    <span className="text-2xl font-bold text-[#2B5797]">{analytics.conversion.overall}%</span>
                    {analytics.conversion.overall >= 50 ? (
                      <TrendingUp className="h-4 w-4 text-green-500 mb-1" />
                    ) : (
                      <TrendingDown className="h-4 w-4 text-amber-500 mb-1" />
                    )}
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">Accepted / Sent</p>
                </CardContent>
              </Card>
              <Card className="bg-white">
                <CardContent className="p-3">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">Total Revenue</p>
                  <div className="flex items-end gap-2 mt-1">
                    <span className="text-2xl font-bold text-green-600">{fmt(analytics.revenue.total)}</span>
                    <ArrowUpRight className="h-4 w-4 text-green-500 mb-1" />
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">Accepted estimates</p>
                </CardContent>
              </Card>
            </div>

            {/* Revenue by Type */}
            <Card className="bg-white">
              <CardContent className="p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-3">Revenue by Type</p>
                <div className="space-y-2.5">
                  {[
                    { label: "Installs", value: analytics.revenue.installs, color: "bg-[#2B5797]", rate: analytics.conversion.installs },
                    { label: "Repairs", value: analytics.revenue.repairs, color: "bg-amber-500", rate: analytics.conversion.repairs },
                    { label: "Duct Cleaning", value: analytics.revenue.ductCleaning, color: "bg-teal-500", rate: analytics.conversion.ductCleaning },
                  ].map((item) => {
                    const maxRevenue = Math.max(analytics.revenue.installs, analytics.revenue.repairs, analytics.revenue.ductCleaning, 1);
                    const pct = Math.max(2, (item.value / maxRevenue) * 100);
                    return (
                      <div key={item.label}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-slate-700">{item.label}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-muted-foreground">{item.rate}% conv.</span>
                            <span className="text-xs font-bold text-slate-800">{fmt(item.value)}</span>
                          </div>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${item.color} transition-all duration-500`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Period Totals */}
            <Card className="bg-white">
              <CardContent className="p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-3">Estimated vs Won</p>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: "This Week", data: analytics.periods.week },
                    { label: "This Month", data: analytics.periods.month },
                    { label: "YTD", data: analytics.periods.ytd },
                  ].map((period) => (
                    <div key={period.label} className="text-center">
                      <p className="text-[10px] text-muted-foreground font-medium mb-1.5">{period.label}</p>
                      <p className="text-xs font-bold text-slate-800">{fmt(period.data.estimated)}</p>
                      <p className="text-[10px] text-muted-foreground">estimated</p>
                      <p className="text-xs font-bold text-green-600 mt-1">{fmt(period.data.won)}</p>
                      <p className="text-[10px] text-muted-foreground">won</p>
                      <p className="text-[10px] text-slate-500 mt-1">{period.data.count} est.</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Weekly Trend Mini Chart */}
            <Card className="bg-white">
              <CardContent className="p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-3">Weekly Trend (8 weeks)</p>
                <div className="flex items-end gap-1.5 h-14">
                  {trendBars.map((bar, idx) => (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                      <div
                        className={`w-full rounded-t transition-all ${
                          idx === trendBars.length - 1 ? "bg-[#2B5797]" : "bg-[#2B5797]/30"
                        }`}
                        style={{ height: `${bar.height}px` }}
                        title={`${bar.week}: ${bar.estimates} estimates, ${bar.won} won`}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex gap-1.5 mt-1">
                  {trendBars.map((bar, idx) => (
                    <div key={idx} className="flex-1 text-center">
                      <span className="text-[8px] text-muted-foreground">{bar.week}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
                  <span className="text-[10px] text-muted-foreground">
                    {trendBars.length > 0 ? trendBars[trendBars.length - 1].estimates : 0} this week
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {trendBars.reduce((sum, b) => sum + b.won, 0)} won (8 wks)
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        <div>Polar Air &middot; ROC# 359982 &middot; (480) 788-1624</div>
        <div className="text-[10px] mt-1">Updated deployment via Manus</div>
      </footer>
    </div>
  );
}
