import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import {
  Settings, Loader2, CheckCircle2, XCircle, RefreshCw,
  ExternalLink, Wrench, Info,
} from "lucide-react";

export default function SettingsPage() {
  const { data: connection, isLoading, refetch, isRefetching } = trpc.hcp.testConnection.useQuery(
    undefined,
    { retry: false, staleTime: 30000 }
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="shrink-0 bg-white border-b px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#2B5797]/10 flex items-center justify-center">
            <Settings className="h-4 w-4 text-[#2B5797]" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-800">Settings</h1>
            <p className="text-xs text-slate-400">Integrations & preferences</p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* HCP Connection */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center shrink-0">
                <Wrench className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-slate-800">Housecall Pro</h3>
                <p className="text-xs text-slate-400">Customer sync & job management</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-slate-400 hover:text-[#2B5797]"
                onClick={() => refetch()}
                disabled={isRefetching}
              >
                <RefreshCw className={`h-4 w-4 ${isRefetching ? "animate-spin" : ""}`} />
              </Button>
            </div>

            {isLoading ? (
              <div className="flex items-center gap-2 py-3">
                <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                <span className="text-sm text-slate-500">Checking connection...</span>
              </div>
            ) : connection?.connected ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-2.5 bg-green-50 rounded-lg">
                  <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                  <span className="text-sm text-green-700 font-medium">Connected</span>
                </div>

                {connection.customerCount !== undefined && (
                  <div className="text-xs text-slate-500">
                    Customers: <span className="font-medium text-slate-700">{connection.customerCount.toLocaleString()}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-2.5 bg-red-50 rounded-lg">
                  <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                  <span className="text-sm text-red-700 font-medium">Not Connected</span>
                </div>
                <p className="text-xs text-slate-500">
                  HCP API key needs to be configured. Contact your admin to set up the integration.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* About */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#2B5797]/10 flex items-center justify-center shrink-0">
                <Info className="h-5 w-5 text-[#2B5797]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-800">About</h3>
                <p className="text-xs text-slate-400">Polar Air Estimate Builder</p>
              </div>
            </div>
            <div className="space-y-2 text-xs text-slate-500">
              <p><strong className="text-slate-700">Version:</strong> 2.0 — Conversational AI</p>
              <p><strong className="text-slate-700">Company:</strong> Polar Air LLC</p>
              <p><strong className="text-slate-700">ROC#:</strong> 348351</p>
              <p><strong className="text-slate-700">Phone:</strong> (480) 751-4205</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
