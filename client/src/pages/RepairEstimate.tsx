import { useState, useMemo, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { ArrowLeft, Search, Plus, Minus, Wrench, User, FileText, Loader2, X, DollarSign } from "lucide-react";
import CustomerInfoScanner, { type ScannedCustomerInfo } from "@/components/CustomerInfoScanner";
import HCPCustomerLookup from "@/components/HCPCustomerLookup";
import { LOGO_WHITE } from "../../../shared/logos";

interface RepairItem {
  name: string;
  description: string;
  customer_price: number;
  unit: string;
  category: string;
  subcategory: string;
}

interface CartItem extends RepairItem {
  qty: number;
}

// Flatten the repair pricebook into a searchable list
async function loadRepairItems(): Promise<RepairItem[]> {
  const res = await fetch("/api/repair-pricebook");
  if (!res.ok) return [];
  return res.json();
}

export default function RepairEstimate() {
  const [, navigate] = useLocation();

  // Customer info
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  const handleScanned = (info: ScannedCustomerInfo) => {
    if (info.name) setCustomerName(info.name);
    if (info.address) setCustomerAddress(info.address);
    if (info.phone) setCustomerPhone(info.phone);
    if (info.email) setCustomerEmail(info.email);
  };
  const [notes, setNotes] = useState("");

  // Item selection
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [saving, setSaving] = useState(false);

  // Load repair items from backend
  const { data: repairData, isLoading } = trpc.repair.getItems.useQuery();
  const createMutation = trpc.repair.createEstimate.useMutation();

  // Flatten all items
  const allItems: RepairItem[] = useMemo(() => {
    if (!repairData) return [];
    return repairData;
  }, [repairData]);

  // Categories
  const categories = useMemo(() => {
    const cats = Array.from(new Set(allItems.map(i => i.category)));
    return ["all", ...cats.sort()];
  }, [allItems]);

  // Filtered items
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
        i.category.toLowerCase().includes(q)
      );
    }
    return items;
  }, [allItems, activeCategory, search]);

  const addToCart = useCallback((item: RepairItem) => {
    setCart(prev => {
      const existing = prev.find(c => c.name === item.name);
      if (existing) {
        return prev.map(c => c.name === item.name ? { ...c, qty: c.qty + 1 } : c);
      }
      return [...prev, { ...item, qty: 1 }];
    });
  }, []);

  const removeFromCart = useCallback((name: string) => {
    setCart(prev => prev.filter(c => c.name !== name));
  }, []);

  const updateQty = useCallback((name: string, delta: number) => {
    setCart(prev => prev.map(c => {
      if (c.name !== name) return c;
      const newQty = c.qty + delta;
      return newQty <= 0 ? null : { ...c, qty: newQty };
    }).filter(Boolean) as CartItem[]);
  }, []);

  const subtotal = useMemo(() =>
    cart.reduce((sum, item) => sum + item.customer_price * item.qty, 0),
    [cart]
  );

  const handleSave = useCallback(async () => {
    if (cart.length === 0) {
      toast.error("Add at least one item to the estimate");
      return;
    }
    setSaving(true);
    try {
      const estimate = await createMutation.mutateAsync({
        customerName, customerAddress, customerPhone, customerEmail,
        notes,
        items: cart.map(c => ({ name: c.name, qty: c.qty, unitPrice: c.customer_price, total: c.customer_price * c.qty, category: c.category })),
        totalPrice: subtotal,
      });
      toast.success("Repair estimate saved!");
      navigate(`/repair/${estimate.shareId}`);
    } catch {
      toast.error("Failed to save estimate");
    }
    setSaving(false);
  }, [cart, customerName, customerAddress, customerPhone, customerEmail, notes, subtotal, createMutation, navigate]);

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
            <span className="text-[10px] opacity-70">Service Quote Builder</span>
          </div>
        </div>
      </header>

      <main className="container py-4 flex-1 max-w-lg mx-auto space-y-4">
        {/* Customer Info */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <h2 className="font-bold text-sm text-[#2B5797] flex items-center gap-2">
              <User className="h-4 w-4" /> Customer Info
            </h2>
            {/* HCP Search — primary method */}
            <div className="space-y-2 pb-1">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-[8px]">H</span>
                </div>
                <p className="text-xs font-semibold text-foreground">Search Housecall Pro</p>
                <span className="text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-medium">Recommended</span>
              </div>
              <Input
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
                placeholder="Start typing customer name to search HCP..."
                className="h-9 text-sm"
              />
              <HCPCustomerLookup
                customerName={customerName}
                onSelect={(c) => {
                  setCustomerName(c.name);
                  setCustomerAddress(c.address);
                  setCustomerPhone(c.phone);
                  setCustomerEmail(c.email);
                }}
              />
            </div>
            <CustomerInfoScanner onScanned={handleScanned} />
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label className="text-xs">Customer Name</Label>
                <Input value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="John Smith" className="h-9 text-sm mt-1" />
              </div>
              <div className="col-span-2">
                <Label className="text-xs">Address</Label>
                <Input value={customerAddress} onChange={e => setCustomerAddress(e.target.value)} placeholder="123 Main St, Phoenix AZ" className="h-9 text-sm mt-1" />
              </div>
              <div>
                <Label className="text-xs">Phone</Label>
                <Input value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="(480) 555-0100" className="h-9 text-sm mt-1" />
              </div>
              <div>
                <Label className="text-xs">Email</Label>
                <Input value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} placeholder="john@email.com" className="h-9 text-sm mt-1" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Cart Summary (sticky if items) */}
        {cart.length > 0 && (
          <Card className="border-[#2B5797] border-2">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-sm text-[#2B5797] flex items-center gap-2">
                  <FileText className="h-4 w-4" /> Estimate Items ({cart.length})
                </h2>
                <span className="text-lg font-extrabold text-[#2B5797]">${subtotal.toLocaleString()}</span>
              </div>
              <div className="space-y-2">
                {cart.map(item => (
                  <div key={item.name} className="flex items-center gap-2 text-sm">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-xs truncate">{item.name}</p>
                      <p className="text-[10px] text-muted-foreground">${item.customer_price.toLocaleString()} each</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => updateQty(item.name, -1)} className="w-6 h-6 rounded-full border flex items-center justify-center hover:bg-gray-100">
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-semibold">{item.qty}</span>
                      <button onClick={() => updateQty(item.name, 1)} className="w-6 h-6 rounded-full border flex items-center justify-center hover:bg-gray-100">
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="text-xs font-semibold text-[#2B5797] w-16 text-right">
                      ${(item.customer_price * item.qty).toLocaleString()}
                    </span>
                    <button onClick={() => removeFromCart(item.name)} className="p-1 hover:text-red-500 text-muted-foreground">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-3 pt-3 border-t">
                <Label className="text-xs">Notes / Scope of Work</Label>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Describe the repair scope..."
                  className="w-full mt-1 border rounded-lg px-3 py-2 text-sm resize-none h-16 focus:outline-none focus:ring-2 focus:ring-[#4472C4]"
                />
              </div>
              <Button
                className="w-full mt-3 bg-[#2B5797] hover:bg-[#1e3f6e]"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <DollarSign className="h-4 w-4 mr-2" />}
                Save Estimate (${subtotal.toLocaleString()})
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Item Catalog */}
        <Card>
          <CardContent className="p-4">
            <h2 className="font-bold text-sm text-[#2B5797] flex items-center gap-2 mb-3">
              <Wrench className="h-4 w-4" /> Repair Pricebook
            </h2>

            {/* Search */}
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search items..."
                className="pl-9 h-9 text-sm"
              />
            </div>

            {/* Category filter */}
            <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3 scrollbar-hide">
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

            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-[#2B5797]" />
              </div>
            ) : filteredItems.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-6">No items found</p>
            ) : (
              <div className="space-y-1.5 max-h-[60vh] overflow-y-auto">
                {filteredItems.map((item, i) => {
                  const inCart = cart.find(c => c.name === item.name);
                  return (
                    <div
                      key={i}
                      className={`flex items-center gap-3 p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        inCart ? "border-[#2B5797] bg-[#E8EFF7]/50" : "border-gray-100 hover:border-[#4472C4] hover:bg-gray-50"
                      }`}
                      onClick={() => addToCart(item)}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate">{item.name}</p>
                        {item.description && (
                          <p className="text-[10px] text-muted-foreground truncate">{item.description}</p>
                        )}
                        <p className="text-[10px] text-gray-400">{item.category}{item.subcategory ? ` › ${item.subcategory}` : ""}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-sm font-bold text-[#2B5797]">${item.customer_price.toLocaleString()}</span>
                        {inCart ? (
                          <span className="text-[10px] bg-[#2B5797] text-white px-1.5 py-0.5 rounded-full">×{inCart.qty}</span>
                        ) : (
                          <Plus className="h-4 w-4 text-[#4472C4]" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      <footer className="py-3 text-center text-xs text-muted-foreground border-t bg-white">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624
      </footer>
    </div>
  );
}
