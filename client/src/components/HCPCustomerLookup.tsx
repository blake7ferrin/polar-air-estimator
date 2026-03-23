import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Loader2, Search, UserCheck, UserPlus, Building2, MapPin, Phone, Mail } from "lucide-react";

interface HCPCustomerResult {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  addresses: Array<{
    id: string;
    street: string;
    streetLine2: string;
    city: string;
    state: string;
    zip: string;
    full: string;
  }>;
}

interface HCPCustomerLookupProps {
  customerName: string;
  onSelect: (customer: {
    name: string;
    email: string;
    phone: string;
    address: string;
    hcpCustomerId: string;
    hcpAddressId?: string;
  }) => void;
  className?: string;
}

export default function HCPCustomerLookup({ customerName, onSelect, className = "" }: HCPCustomerLookupProps) {
  const [showResults, setShowResults] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const trimmedName = customerName.trim();
  const shouldSearch = trimmedName.length >= 2;

  const { data: results, isLoading } = trpc.hcp.searchCustomers.useQuery(
    { query: trimmedName },
    {
      enabled: shouldSearch && showResults,
      staleTime: 10000,
    }
  );

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (customer: HCPCustomerResult) => {
    const primaryAddress = customer.addresses?.[0];
    onSelect({
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      address: primaryAddress?.full || "",
      hcpCustomerId: customer.id,
      hcpAddressId: primaryAddress?.id,
    });
    setSelectedId(customer.id);
    setShowResults(false);
  };

  if (!shouldSearch) return null;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {!showResults && !selectedId && (
        <button
          type="button"
          onClick={() => setShowResults(true)}
          className="w-full flex items-center gap-2 p-2 rounded-lg border border-orange-200 bg-orange-50 hover:bg-orange-100 transition-colors text-left"
        >
          <Search className="h-3.5 w-3.5 text-orange-600 flex-shrink-0" />
          <span className="text-xs text-orange-700 font-medium">Search "{trimmedName}" in Housecall Pro</span>
        </button>
      )}

      {selectedId && (
        <div className="flex items-center gap-2 p-2 rounded-lg border border-green-200 bg-green-50">
          <UserCheck className="h-3.5 w-3.5 text-green-600 flex-shrink-0" />
          <span className="text-xs text-green-700 font-medium flex-1">Linked to Housecall Pro customer</span>
          <button
            type="button"
            onClick={() => { setSelectedId(null); setShowResults(true); }}
            className="text-[10px] text-green-600 hover:underline"
          >
            Change
          </button>
        </div>
      )}

      {showResults && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
          <div className="p-2 border-b bg-gray-50">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <div className="w-5 h-5 rounded bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-[8px]">H</span>
              </div>
              <span className="font-medium">Housecall Pro Results</span>
              {isLoading && <Loader2 className="h-3 w-3 animate-spin ml-auto" />}
            </div>
          </div>

          {isLoading ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin mx-auto mb-1" />
              Searching...
            </div>
          ) : results && results.length > 0 ? (
            <div className="divide-y">
              {results.map((customer) => (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => handleSelect(customer)}
                  className="w-full text-left p-3 hover:bg-blue-50 transition-colors"
                >
                  <div className="flex items-start gap-2">
                    <div className="w-8 h-8 rounded-full bg-[#2B5797]/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-xs font-bold text-[#2B5797]">
                        {customer.firstName?.[0] || ""}{customer.lastName?.[0] || ""}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{customer.name}</p>
                      {customer.company && (
                        <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <Building2 className="h-2.5 w-2.5" /> {customer.company}
                        </p>
                      )}
                      {customer.addresses?.[0] && (
                        <p className="text-[10px] text-muted-foreground flex items-center gap-1 truncate">
                          <MapPin className="h-2.5 w-2.5 flex-shrink-0" /> {customer.addresses[0].full}
                        </p>
                      )}
                      <div className="flex gap-3 mt-0.5">
                        {customer.phone && (
                          <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                            <Phone className="h-2.5 w-2.5" /> {customer.phone}
                          </span>
                        )}
                        {customer.email && (
                          <span className="text-[10px] text-muted-foreground flex items-center gap-0.5 truncate">
                            <Mail className="h-2.5 w-2.5 flex-shrink-0" /> {customer.email}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="p-4 text-center">
              <UserPlus className="h-5 w-5 text-muted-foreground/40 mx-auto mb-1" />
              <p className="text-xs text-muted-foreground">No matching customers in HCP</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">Customer will be created in HCP when estimate is saved</p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowResults(false)}
            className="w-full p-2 text-xs text-muted-foreground hover:bg-gray-50 border-t text-center"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}
