import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import {
  Search, Users, User, Phone, Mail, MapPin, Loader2, X, Building,
} from "lucide-react";

export default function CustomersPage() {
  const [query, setQuery] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const { data: customers, isLoading, isFetching } = trpc.hcp.searchCustomers.useQuery(
    { query: searchTerm },
    { enabled: searchTerm.length >= 2, refetchOnWindowFocus: false, retry: 1 }
  );

  const handleSearch = () => {
    if (query.trim().length >= 2) setSearchTerm(query.trim());
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="shrink-0 bg-white border-b px-4 py-3">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded-lg bg-[#2B5797]/10 flex items-center justify-center">
            <Users className="h-4 w-4 text-[#2B5797]" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-800">Customers</h1>
            <p className="text-xs text-slate-400">Search Housecall Pro customers</p>
          </div>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); handleSearch(); }} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by customer name..."
              className="pl-9 h-9 text-sm"
            />
            {query && (
              <button onClick={() => { setQuery(""); setSearchTerm(""); }} className="absolute right-3 top-1/2 -translate-y-1/2">
                <X className="h-4 w-4 text-slate-400 hover:text-slate-600" />
              </button>
            )}
          </div>
          <Button type="submit" size="sm" className="h-9 bg-[#2B5797] hover:bg-[#1e3f6e]" disabled={query.trim().length < 2}>
            Search
          </Button>
        </form>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {!searchTerm ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
              <Users className="h-8 w-8 text-slate-300" />
            </div>
            <p className="text-sm text-slate-500 font-medium">Search for a customer</p>
            <p className="text-xs text-slate-400 mt-1 max-w-xs">
              Enter at least 2 characters to search Housecall Pro customer records
            </p>
          </div>
        ) : (isLoading || isFetching) ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : !customers || customers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <User className="h-12 w-12 text-slate-300 mb-3" />
            <p className="text-sm text-slate-500 font-medium">No customers found</p>
            <p className="text-xs text-slate-400 mt-1">Try a different search term</p>
          </div>
        ) : (
          customers.map((c: any, idx: number) => {
            const name = `${c.first_name || ""} ${c.last_name || ""}`.trim() || "Unnamed";
            const phone = c.mobile_number || c.home_number || c.work_number || null;
            const address = c.addresses?.[0];
            const addrStr = address ? `${address.street || ""}, ${address.city || ""} ${address.state || ""} ${address.zip || ""}`.replace(/^,\s*/, "").trim() : null;

            return (
              <Card key={c.id || idx} className="hover:shadow-sm transition-shadow">
                <CardContent className="p-3">
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 w-10 h-10 rounded-full bg-[#2B5797]/10 flex items-center justify-center">
                      <User className="h-5 w-5 text-[#2B5797]" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-800">{name}</span>
                        {c.company && (
                          <span className="text-[10px] text-slate-400 flex items-center gap-0.5">
                            <Building className="h-2.5 w-2.5" /> {c.company}
                          </span>
                        )}
                      </div>
                      {phone && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          <Phone className="h-3 w-3 text-slate-400" />
                          <a href={`tel:${phone}`} className="hover:text-[#2B5797]">{phone}</a>
                        </div>
                      )}
                      {c.email && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          <Mail className="h-3 w-3 text-slate-400" />
                          <a href={`mailto:${c.email}`} className="hover:text-[#2B5797] truncate">{c.email}</a>
                        </div>
                      )}
                      {addrStr && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="truncate">{addrStr}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
