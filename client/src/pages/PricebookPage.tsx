import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Search, BookOpen, X, DollarSign, Wrench, RefreshCw, ChevronDown, ChevronUp,
} from "lucide-react";

// Import pricebook data directly
import repairPricebookData from "../../../shared/repair_pricebook.json";
import installPricebookData from "../../../shared/pricebook.json";

type Tab = "repair" | "install";

interface RepairItem {
  category: string;
  subcategory: string;
  name: string;
  description: string;
  customer_price: number;
  cost: number;
  parts_cost: number;
  labor_hours: number;
  unit: string;
}

function flattenRepairPricebook(): RepairItem[] {
  const items: RepairItem[] = [];
  const data = repairPricebookData as any;
  for (const cat of data.categories) {
    for (const sub of cat.subcategories) {
      for (const item of sub.items) {
        items.push({
          category: cat.category,
          subcategory: sub.subcategory || "",
          name: item.name,
          description: item.description || "",
          customer_price: item.customer_price,
          cost: item.cost,
          parts_cost: item.parts_cost,
          labor_hours: item.labor_hours,
          unit: item.unit || "Each",
        });
      }
    }
  }
  return items;
}

const repairItems = flattenRepairPricebook();
const installItems = installPricebookData as any[];

const repairCategories = Array.from(new Set(repairItems.map(i => i.category))).sort();

export default function PricebookPage() {
  const [tab, setTab] = useState<Tab>("repair");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expandedItem, setExpandedItem] = useState<string | null>(null);

  // Repair search
  const filteredRepair = useMemo(() => {
    let items = [...repairItems];
    if (selectedCategory) items = items.filter(i => i.category === selectedCategory);
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(i =>
        i.name.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
      );
    }
    return items;
  }, [search, selectedCategory]);

  // Install search
  const filteredInstall = useMemo(() => {
    if (!search) return installItems;
    const q = search.toLowerCase();
    return installItems.filter((i: any) =>
      (i.brand || "").toLowerCase().includes(q) ||
      (i.systemType || "").toLowerCase().includes(q) ||
      (i.tier || "").toLowerCase().includes(q) ||
      (i.condenser || "").toLowerCase().includes(q) ||
      (i.airHandler || "").toLowerCase().includes(q) ||
      (i.furnace || "").toLowerCase().includes(q) ||
      String(i.tonnage).includes(q)
    );
  }, [search]);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="shrink-0 bg-white border-b px-4 py-3">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded-lg bg-[#2B5797]/10 flex items-center justify-center">
            <BookOpen className="h-4 w-4 text-[#2B5797]" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-800">Pricebook</h1>
            <p className="text-xs text-slate-400">
              {tab === "repair" ? `${filteredRepair.length} of ${repairItems.length} items` : `${filteredInstall.length} of ${installItems.length} systems`}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-slate-100 rounded-lg p-0.5 mb-3">
          <button
            onClick={() => { setTab("repair"); setSearch(""); setSelectedCategory(null); }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-all ${
              tab === "repair" ? "bg-white text-[#2B5797] shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <Wrench className="h-3.5 w-3.5" /> Repair / Service
          </button>
          <button
            onClick={() => { setTab("install"); setSearch(""); setSelectedCategory(null); }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-all ${
              tab === "install" ? "bg-white text-[#2B5797] shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Install Equipment
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === "repair" ? "Search repair items..." : "Search equipment..."}
            className="pl-9 h-9 text-sm"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2">
              <X className="h-4 w-4 text-slate-400 hover:text-slate-600" />
            </button>
          )}
        </div>

        {/* Category filter for repair */}
        {tab === "repair" && (
          <div className="flex gap-1.5 mt-2 overflow-x-auto pb-1 -mx-1 px-1">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-medium transition-all ${
                !selectedCategory ? "bg-[#2B5797] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All
            </button>
            {repairCategories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
                className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-medium transition-all whitespace-nowrap ${
                  selectedCategory === cat ? "bg-[#2B5797] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Items list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1.5">
        {tab === "repair" ? (
          filteredRepair.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Wrench className="h-10 w-10 text-slate-300 mb-3" />
              <p className="text-sm text-slate-500">No items match your search</p>
            </div>
          ) : (
            filteredRepair.map((item, idx) => {
              const key = `${item.category}-${item.name}-${idx}`;
              const expanded = expandedItem === key;
              return (
                <Card key={key} className="hover:shadow-sm transition-shadow">
                  <CardContent className="p-3">
                    <button className="w-full text-left" onClick={() => setExpandedItem(expanded ? null : key)}>
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center">
                          <DollarSign className="h-4 w-4 text-orange-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-slate-800 line-clamp-1">{item.name}</span>
                            <span className="text-sm font-bold text-green-700 shrink-0">
                              ${item.customer_price.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <Badge variant="secondary" className="text-[9px] px-1.5 py-0 bg-slate-100 text-slate-500">
                              {item.category}
                            </Badge>
                            {expanded ? <ChevronUp className="h-3 w-3 text-slate-400" /> : <ChevronDown className="h-3 w-3 text-slate-400" />}
                          </div>
                        </div>
                      </div>
                    </button>
                    {expanded && (
                      <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500 space-y-1 ml-12">
                        {item.description && <p>{item.description}</p>}
                        <div className="flex gap-4 flex-wrap">
                          <span>Parts: <strong className="text-slate-700">${item.parts_cost.toFixed(2)}</strong></span>
                          <span>Labor: <strong className="text-slate-700">{item.labor_hours}h</strong></span>
                          <span>Cost: <strong className="text-slate-700">${item.cost.toFixed(2)}</strong></span>
                          <span>Unit: <strong className="text-slate-700">{item.unit}</strong></span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )
        ) : (
          /* Install tab */
          filteredInstall.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <RefreshCw className="h-10 w-10 text-slate-300 mb-3" />
              <p className="text-sm text-slate-500">No equipment matches your search</p>
            </div>
          ) : (
            filteredInstall.map((item: any, idx: number) => (
              <Card key={idx} className="hover:shadow-sm transition-shadow">
                <CardContent className="p-3">
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                      <RefreshCw className="h-4 w-4 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-800 line-clamp-1">
                          {item.brand} {item.tonnage}T {item.systemType}
                        </span>
                        <Badge variant="secondary" className={`text-[9px] px-1.5 py-0 shrink-0 ${
                          item.tierClass === "premium" ? "bg-amber-100 text-amber-700" :
                          item.tierClass === "mid" ? "bg-blue-100 text-blue-700" :
                          "bg-slate-100 text-slate-600"
                        }`}>
                          {item.tier || item.tierClass}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-500">
                        <span>SEER2: {item.seer2}</span>
                        <span>{item.refrigerant}</span>
                        <span className="font-semibold text-slate-700">
                          Equip: ${item.equipmentCost?.toLocaleString()}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {item.condenser && `Cond: ${item.condenser}`}
                        {item.airHandler && ` | AH: ${item.airHandler}`}
                        {item.furnace && ` | Furn: ${item.furnace}`}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )
        )}
      </div>
    </div>
  );
}
