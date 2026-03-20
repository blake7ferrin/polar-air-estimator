import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { Plus, FileText, Clock, DollarSign, Loader2 } from "lucide-react";
import type { Estimate } from "../../../drizzle/schema";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-master_73be364d.svg";

export default function Home() {
  const [, navigate] = useLocation();
  const { data: estimates, isLoading } = trpc.estimates.list.useQuery();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50">
        <div className="container flex items-center justify-between py-3">
          <div className="flex items-center gap-2">
            <img src={LOGO_URL} alt="Polar Air" className="h-8 w-auto brightness-0 invert" />
            <span className="font-bold text-sm">Estimate Builder</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container py-6 flex-1">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold text-foreground">Estimates</h1>
          <Button
            onClick={() => navigate("/new")}
            className="bg-[#2B5797] hover:bg-[#1e3f6e] gap-2"
          >
            <Plus className="h-4 w-4" />
            New Estimate
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : !estimates || estimates.length === 0 ? (
          <Card className="border-dashed border-2">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <FileText className="h-12 w-12 text-muted-foreground/40 mb-4" />
              <h3 className="font-semibold text-foreground mb-1">No estimates yet</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Create your first estimate to get started
              </p>
              <Button
                onClick={() => navigate("/new")}
                className="bg-[#2B5797] hover:bg-[#1e3f6e] gap-2"
              >
                <Plus className="h-4 w-4" />
                Create Estimate
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            {(estimates as Estimate[]).map((est) => (
              <Card
                key={est.id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => navigate(`/estimate/${est.shareId}`)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-foreground truncate">
                        {est.customerName || "Unnamed Customer"}
                      </h3>
                      <p className="text-sm text-muted-foreground truncate">
                        {est.customerAddress || "No address"}
                      </p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(est.createdAt).toLocaleDateString()}
                        </span>
                        {est.systemType && (
                          <span>{est.systemType} &middot; {est.tonnage}T</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right ml-3">
                      {est.customerPrice ? (
                        <span className="text-lg font-bold text-[#2B5797] flex items-center gap-1">
                          <DollarSign className="h-4 w-4" />
                          {est.customerPrice.toLocaleString()}
                        </span>
                      ) : (
                        <span className="text-xs font-medium px-2 py-1 rounded-full bg-amber-100 text-amber-700">
                          {est.status || "Draft"}
                        </span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>
    </div>
  );
}
