import { Card, CardContent } from "@/components/ui/card";
import { useLocation } from "wouter";
import { ArrowLeft, Sparkles, List, ArrowRight, Camera, Brain, Wrench, FileText } from "lucide-react";
import { LOGO_WHITE } from "../../../shared/logos";

export default function RepairPathSelection() {
  const [, navigate] = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-[#E8EFF7] to-white">
      {/* Header */}
      <header className="bg-[#2B5797] text-white sticky top-0 z-50 shadow-md">
        <div className="container flex items-center gap-3 py-3">
          <button onClick={() => navigate("/")} className="p-1.5 rounded-full hover:bg-white/20 transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <img src={LOGO_WHITE} alt="Polar Air" className="h-7 w-auto" />
          <div>
            <span className="font-bold text-sm block leading-tight">Repair Estimate</span>
            <span className="text-[10px] opacity-70">Choose your workflow</span>
          </div>
        </div>
      </header>

      <main className="container py-6 flex-1 max-w-lg mx-auto space-y-4">
        <div className="text-center mb-6">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center mx-auto mb-3">
            <Wrench className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-xl font-bold text-[#2B5797]">New Repair Estimate</h1>
          <p className="text-sm text-muted-foreground mt-1">How would you like to build this estimate?</p>
        </div>

        {/* AI-Assisted Path */}
        <Card
          className="cursor-pointer hover:shadow-xl transition-all border-2 border-transparent hover:border-[#4472C4] group overflow-hidden"
          onClick={() => navigate("/ai-repair")}
        >
          <CardContent className="p-0">
            <div className="bg-gradient-to-r from-[#2B5797] to-[#4472C4] p-4 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                <Sparkles className="h-6 w-6 text-yellow-300" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-white">AI-Assisted</h2>
                  <span className="text-[9px] bg-yellow-400 text-yellow-900 px-1.5 py-0.5 rounded-full font-bold">RECOMMENDED</span>
                </div>
                <p className="text-xs text-white/80 mt-0.5">Smart diagnostic quote builder</p>
              </div>
              <ArrowRight className="h-5 w-5 text-white/60 group-hover:text-white group-hover:translate-x-1 transition-all flex-shrink-0" />
            </div>
            <div className="p-4 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <Camera className="h-4 w-4 text-[#4472C4] mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-gray-700">Upload unit photos</p>
                  <p className="text-[10px] text-muted-foreground">AI identifies equipment, damage, and issues</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Brain className="h-4 w-4 text-[#4472C4] mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-gray-700">Auto-generates Good / Better / Best tiers</p>
                  <p className="text-[10px] text-muted-foreground">AI pulls relevant items from the repair pricebook</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <FileText className="h-4 w-4 text-[#4472C4] mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-gray-700">Full editing control</p>
                  <p className="text-[10px] text-muted-foreground">Add, remove, or adjust any line item before saving</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Manual Path */}
        <Card
          className="cursor-pointer hover:shadow-xl transition-all border-2 border-transparent hover:border-gray-300 group"
          onClick={() => navigate("/repair")}
        >
          <CardContent className="p-0">
            <div className="bg-gray-100 p-4 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gray-200 flex items-center justify-center flex-shrink-0">
                <List className="h-6 w-6 text-gray-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-bold text-gray-700">Manual Selection</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Pick items from the pricebook yourself</p>
              </div>
              <ArrowRight className="h-5 w-5 text-gray-400 group-hover:text-gray-600 group-hover:translate-x-1 transition-all flex-shrink-0" />
            </div>
            <div className="p-4">
              <p className="text-xs text-muted-foreground">
                Browse all 267 repair items across 30 categories. Select items, set quantities, and build the estimate manually. Best for techs who already know exactly what's needed.
              </p>
            </div>
          </CardContent>
        </Card>
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>
    </div>
  );
}
