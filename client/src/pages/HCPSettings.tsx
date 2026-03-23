import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {
  ArrowLeft, Loader2, CheckCircle2, XCircle, RefreshCw,
  Users, FileText, Wrench, ExternalLink
} from "lucide-react";
import { LOGO_WHITE } from "../../../shared/logos";

export default function HCPSettings() {
  const [, navigate] = useLocation();

  const { data: connection, isLoading, refetch, isRefetching } = trpc.hcp.testConnection.useQuery(
    undefined,
    { retry: false, staleTime: 30000 }
  );

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#E8EFF7] to-white">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50 shadow-md">
        <div className="container flex items-center gap-3 py-3">
          <button onClick={() => navigate("/")} className="p-1.5 rounded-full hover:bg-white/20 transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <img src={LOGO_WHITE} alt="Polar Air" className="h-7 w-auto" />
          <div className="flex-1 min-w-0">
            <span className="font-bold text-sm block leading-tight">Integrations</span>
            <span className="text-[10px] opacity-70">Housecall Pro</span>
          </div>
        </div>
      </header>

      <main className="container py-4 flex-1 max-w-lg mx-auto space-y-4">
        {/* Connection Status */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
                <span className="text-white font-black text-lg">H</span>
              </div>
              <div className="flex-1">
                <h2 className="font-bold text-base">Housecall Pro</h2>
                <p className="text-xs text-muted-foreground">Field service management</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => refetch()}
                disabled={isRefetching}
                className="flex-shrink-0"
              >
                <RefreshCw className={`h-4 w-4 ${isRefetching ? "animate-spin" : ""}`} />
              </Button>
            </div>

            {isLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Testing connection...
              </div>
            ) : connection?.connected ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg p-3">
                  <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-green-800">Connected</p>
                    <p className="text-xs text-green-600">API key is valid and active</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <div className="flex items-center gap-3 bg-gray-50 rounded-lg p-3">
                    <Users className="h-5 w-5 text-[#2B5797]" />
                    <div>
                      <p className="text-sm font-semibold">{connection.customerCount.toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">Customers in HCP</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg p-3">
                <XCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-red-800">Connection Failed</p>
                  <p className="text-xs text-red-600">{connection?.error || "Unable to reach Housecall Pro API"}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Features */}
        <Card>
          <CardContent className="p-5 space-y-4">
            <h3 className="font-bold text-sm text-[#2B5797]">Integration Features</h3>

            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                <Users className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">Customer Sync</p>
                  <p className="text-xs text-muted-foreground">Search and auto-fill customer info from HCP when creating estimates. New customers can be pushed to HCP.</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                <FileText className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">Push Estimates</p>
                  <p className="text-xs text-muted-foreground">Send completed estimates to HCP with one tap. No more double-entry.</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                <Wrench className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">Job History</p>
                  <p className="text-xs text-muted-foreground">View a customer's past jobs and invoices from HCP for context when creating estimates.</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* How to use */}
        <Card className="border-[#2B5797]/20 bg-[#E8EFF7]/30">
          <CardContent className="p-5 space-y-3">
            <h3 className="font-bold text-sm text-[#2B5797]">How It Works</h3>
            <div className="space-y-2 text-xs text-muted-foreground">
              <p><strong className="text-foreground">Creating estimates:</strong> When you enter a customer name, the app searches HCP and offers to auto-fill their info.</p>
              <p><strong className="text-foreground">After saving:</strong> On any estimate view page, tap "Send to Housecall Pro" to push the estimate to HCP.</p>
              <p><strong className="text-foreground">Customer history:</strong> On estimate views, tap "HCP History" to see the customer's past jobs and invoices.</p>
            </div>
          </CardContent>
        </Card>

        {/* Link to HCP */}
        <a href="https://pro.housecallpro.com" target="_blank" rel="noopener noreferrer">
          <Button variant="outline" className="w-full gap-2 h-11">
            <ExternalLink className="h-4 w-4" />
            Open Housecall Pro Dashboard
          </Button>
        </a>
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>
    </div>
  );
}
