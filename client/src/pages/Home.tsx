import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { useLocation } from "wouter";
import { Plus, FileText, Clock, DollarSign, Loader2 } from "lucide-react";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-master_73be364d.svg";

export default function Home() {
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const { data: estimates, isLoading } = trpc.estimates.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col">
        {/* Hero Section */}
        <div className="bg-gradient-to-br from-[#2B5797] to-[#4472C4] text-white">
          <div className="container py-8">
            <div className="flex items-center gap-3 mb-8">
              <img src={LOGO_URL} alt="Polar Air" className="h-12 w-auto brightness-0 invert" />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight mb-3">
              Estimate Builder
            </h1>
            <p className="text-blue-100 text-lg mb-8 max-w-md">
              Generate professional customer-facing HVAC estimates in minutes, right from the field.
            </p>
            <Button
              size="lg"
              className="bg-white text-[#2B5797] hover:bg-blue-50 font-semibold text-base px-8"
              onClick={() => window.location.href = getLoginUrl()}
            >
              Sign In to Get Started
            </Button>
          </div>
        </div>

        {/* Features */}
        <div className="container py-10">
          <div className="grid gap-4">
            {[
              { icon: "📸", title: "Data Plate Scan", desc: "Upload a photo and AI extracts system details automatically" },
              { icon: "📊", title: "Good / Better / Best", desc: "Present three pricing tiers side by side for every customer" },
              { icon: "📄", title: "Professional PDFs", desc: "Generate branded estimates ready to share with customers" },
              { icon: "🔗", title: "Shareable Links", desc: "Send customers a clean, branded web view of their estimate" },
            ].map((f) => (
              <Card key={f.title} className="border-border/50">
                <CardContent className="flex items-start gap-4 p-4">
                  <span className="text-2xl">{f.icon}</span>
                  <div>
                    <h3 className="font-semibold text-foreground">{f.title}</h3>
                    <p className="text-sm text-muted-foreground">{f.desc}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <div className="mt-auto py-4 text-center text-xs text-muted-foreground border-t">
          Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50">
        <div className="container flex items-center justify-between py-3">
          <div className="flex items-center gap-2">
            <img src={LOGO_URL} alt="Polar Air" className="h-8 w-auto brightness-0 invert" />
            <span className="font-bold text-sm hidden sm:inline">Estimate Builder</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-blue-200 text-xs hidden sm:inline">{user?.name || user?.email}</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container py-6 flex-1">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold text-foreground">My Estimates</h1>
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
            {estimates.map((est) => (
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
