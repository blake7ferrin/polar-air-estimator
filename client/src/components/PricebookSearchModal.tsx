import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { Search, X, Plus, Loader2, Wrench, Package } from "lucide-react";

export interface PricebookItem {
  name: string;
  description: string;
  customer_price: number;
  unit: string;
  category: string;
  subcategory: string;
}

interface PricebookSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (item: PricebookItem) => void;
  title?: string;
}

export default function PricebookSearchModal({ open, onClose, onSelect, title = "Add from Pricebook" }: PricebookSearchModalProps) {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  const { data: repairData, isLoading } = trpc.repair.getItems.useQuery(undefined, { enabled: open });

  const allItems: PricebookItem[] = useMemo(() => {
    if (!repairData) return [];
    return repairData as PricebookItem[];
  }, [repairData]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(allItems.map(i => i.category)));
    return ["all", ...cats.sort()];
  }, [allItems]);

  const filteredItems = useMemo(() => {
    let items = allItems;
    if (activeCategory !== "all") {
      items = items.filter(i => i.category === activeCategory);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(i =>
        i.name.toLowerCase().includes(q) ||
        i.description?.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.subcategory?.toLowerCase().includes(q)
      );
    }
    return items;
  }, [allItems, activeCategory, search]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        className="bg-white w-full max-w-lg max-h-[85vh] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b bg-gradient-to-r from-[#2B5797] to-[#4472C4]">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-white" />
            <h2 className="text-sm font-bold text-white">{title}</h2>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-full transition-colors">
            <X className="h-4 w-4 text-white" />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 pt-3 pb-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search pricebook items..."
              className="pl-9 h-9 text-sm"
              autoFocus
            />
          </div>
        </div>

        {/* Category Chips */}
        <div className="px-4 pb-2">
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`flex-shrink-0 text-[10px] font-medium px-2.5 py-1 rounded-full border transition-colors ${
                  activeCategory === cat
                    ? "bg-[#2B5797] text-white border-[#2B5797]"
                    : "bg-white text-gray-600 border-gray-200 hover:border-[#4472C4]"
                }`}
              >
                {cat === "all" ? "All" : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Items List */}
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-[#2B5797]" />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="text-center py-8">
              <Wrench className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No items found</p>
              <p className="text-[10px] text-muted-foreground mt-1">Try a different search or category</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="text-[10px] text-muted-foreground mb-1">{filteredItems.length} items</p>
              {filteredItems.map((item, i) => (
                <button
                  key={i}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg border border-gray-100 hover:border-[#4472C4] hover:bg-[#E8EFF7]/30 transition-colors text-left"
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate">{item.name}</p>
                    {item.description && (
                      <p className="text-[10px] text-muted-foreground truncate">{item.description}</p>
                    )}
                    <p className="text-[10px] text-gray-400">
                      {item.category}{item.subcategory ? ` › ${item.subcategory}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-sm font-bold text-[#2B5797]">${item.customer_price.toLocaleString()}</span>
                    <Plus className="h-4 w-4 text-[#4472C4]" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Custom Item Footer */}
        <div className="px-4 py-3 border-t bg-gray-50">
          <p className="text-[10px] text-muted-foreground text-center">
            Can't find what you need? Close this and add a custom item manually.
          </p>
        </div>
      </div>
    </div>
  );
}
