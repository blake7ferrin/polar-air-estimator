import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Loader2, Search, UserCheck, CheckCircle2, ExternalLink,
  Wrench, Calendar, DollarSign, AlertCircle
} from "lucide-react";

interface HCPLineItem {
  name: string;
  description?: string;
  unitPrice: number;
  quantity?: number;
}

interface HCPOption {
  name: string;
  lineItems: HCPLineItem[];
}

interface SendToHCPProps {
  customerName: string;
  estimateDescription: string;
  options: HCPOption[];
  estimateUrl?: string; // Share link to include as $0 line item in each option
}

export default function SendToHCP({ customerName, estimateDescription, options, estimateUrl }: SendToHCPProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(customerName);
  const [selectedCustomer, setSelectedCustomer] = useState<{
    id: string;
    name: string;
    addressId?: string;
  } | null>(null);
  const [pushed, setPushed] = useState(false);
  const [showJobs, setShowJobs] = useState(false);

  const trimmed = searchQuery.trim();
  const { data: customers, isLoading: searching } = trpc.hcp.searchCustomers.useQuery(
    { query: trimmed },
    { enabled: trimmed.length >= 2 && !selectedCustomer, staleTime: 10000 }
  );

  const { data: jobs, isLoading: loadingJobs } = trpc.hcp.getCustomerJobs.useQuery(
    { customerId: selectedCustomer?.id || "" },
    { enabled: !!selectedCustomer?.id && showJobs }
  );

  const pushMutation = trpc.hcp.pushEstimate.useMutation({
    onSuccess: (result) => {
      setPushed(true);
      toast.success(`Estimate pushed to HCP (${result.estimateNumber})`);
    },
    onError: (err) => {
      toast.error(`Failed to push: ${err.message}`);
    },
  });

  const handlePush = () => {
    if (!selectedCustomer) return;
    pushMutation.mutate({
      hcpCustomerId: selectedCustomer.id,
      hcpAddressId: selectedCustomer.addressId,
      estimateUrl,
      options: options.map(opt => ({
        name: opt.name,
        lineItems: opt.lineItems.map(li => ({
          name: li.name,
          description: li.description,
          unitPrice: li.unitPrice,
          quantity: li.quantity || 1,
        })),
      })),
    });
  };

  const handleOpen = () => {
    setOpen(true);
    setSearchQuery(customerName);
    setSelectedCustomer(null);
    setPushed(false);
    setShowJobs(false);
  };

  return (
    <>
      <Button
        variant="outline"
        className="w-full gap-2 h-11 text-sm border-orange-200 text-orange-700 hover:bg-orange-50 hover:border-orange-300"
        onClick={handleOpen}
      >
        <div className="w-5 h-5 rounded bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
          <span className="text-white font-bold text-[9px]">H</span>
        </div>
        Send to Housecall Pro
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[95vw] sm:max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-[10px]">H</span>
              </div>
              Send to Housecall Pro
            </DialogTitle>
          </DialogHeader>

          {pushed ? (
            <div className="text-center py-4 space-y-3">
              <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto" />
              <h3 className="font-bold text-green-800">Estimate Pushed!</h3>
              <p className="text-sm text-muted-foreground">The estimate has been created in Housecall Pro.</p>
              <a href="https://pro.housecallpro.com" target="_blank" rel="noopener noreferrer">
                <Button variant="outline" className="gap-2 mt-2">
                  <ExternalLink className="h-4 w-4" /> Open HCP
                </Button>
              </a>
            </div>
          ) : (
            <div className="space-y-4 pt-2">
              {/* Step 1: Find customer */}
              {!selectedCustomer ? (
                <>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">
                      Find customer in Housecall Pro
                    </label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by name..."
                        className="w-full pl-9 pr-3 py-2.5 text-sm border rounded-lg focus:ring-2 focus:ring-[#2B5797] focus:border-[#2B5797] outline-none"
                      />
                    </div>
                  </div>

                  {searching ? (
                    <div className="flex items-center gap-2 justify-center py-4 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" /> Searching HCP...
                    </div>
                  ) : customers && customers.length > 0 ? (
                    <div className="border rounded-lg divide-y max-h-48 overflow-y-auto">
                      {customers.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => setSelectedCustomer({
                            id: c.id,
                            name: c.name,
                            addressId: c.addresses?.[0]?.id,
                          })}
                          className="w-full text-left p-3 hover:bg-blue-50 transition-colors"
                        >
                          <p className="text-sm font-semibold">{c.name}</p>
                          {c.addresses?.[0] && (
                            <p className="text-[10px] text-muted-foreground truncate">{c.addresses[0].full}</p>
                          )}
                          {c.phone && <p className="text-[10px] text-muted-foreground">{c.phone}</p>}
                        </button>
                      ))}
                    </div>
                  ) : trimmed.length >= 2 ? (
                    <div className="text-center py-3">
                      <p className="text-xs text-muted-foreground">No matching customers found</p>
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  {/* Step 2: Confirm and push */}
                  <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <UserCheck className="h-5 w-5 text-green-600 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-green-800">{selectedCustomer.name}</p>
                      <p className="text-[10px] text-green-600">HCP Customer ID: {selectedCustomer.id}</p>
                    </div>
                    <button
                      onClick={() => setSelectedCustomer(null)}
                      className="text-xs text-green-600 hover:underline"
                    >
                      Change
                    </button>
                  </div>

                  {/* Job History Toggle */}
                  <button
                    onClick={() => setShowJobs(!showJobs)}
                    className="w-full flex items-center gap-2 p-2.5 rounded-lg border hover:bg-gray-50 transition-colors text-left"
                  >
                    <Wrench className="h-4 w-4 text-[#2B5797]" />
                    <span className="text-xs font-medium flex-1">
                      {showJobs ? "Hide" : "View"} HCP Job History
                    </span>
                  </button>

                  {showJobs && (
                    <div className="border rounded-lg max-h-40 overflow-y-auto">
                      {loadingJobs ? (
                        <div className="p-3 text-center text-xs text-muted-foreground">
                          <Loader2 className="h-3 w-3 animate-spin inline mr-1" /> Loading jobs...
                        </div>
                      ) : jobs && jobs.length > 0 ? (
                        <div className="divide-y">
                          {jobs.slice(0, 10).map((job) => (
                            <div key={job.id} className="p-2.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-medium truncate flex-1">{job.description}</span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                                  job.status === "completed" ? "bg-green-100 text-green-700" :
                                  job.status === "scheduled" ? "bg-blue-100 text-blue-700" :
                                  "bg-gray-100 text-gray-600"
                                }`}>{job.status}</span>
                              </div>
                              <div className="flex gap-3 mt-0.5 text-muted-foreground">
                                {job.scheduledStart && (
                                  <span className="flex items-center gap-0.5">
                                    <Calendar className="h-2.5 w-2.5" />
                                    {new Date(job.scheduledStart).toLocaleDateString()}
                                  </span>
                                )}
                                {job.totalAmount != null && (
                                  <span className="flex items-center gap-0.5">
                                    <DollarSign className="h-2.5 w-2.5" />
                                    ${(job.totalAmount / 100).toLocaleString()}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-3 text-center text-xs text-muted-foreground">No jobs found</div>
                      )}
                    </div>
                  )}

                  {/* Estimate Summary */}
                  <Card className="bg-gray-50">
                    <CardContent className="p-3">
                      <p className="text-xs font-medium text-muted-foreground mb-2">Estimate to push:</p>
                      <p className="text-sm font-semibold mb-1">{estimateDescription}</p>
                      <div className="space-y-2">
                        {options.map((opt, oi) => {
                          const optTotal = opt.lineItems.reduce((s, li) => s + li.unitPrice * (li.quantity || 1), 0);
                          return (
                            <div key={oi} className="border rounded p-2">
                              <div className="flex justify-between items-center mb-1">
                                <span className="text-xs font-semibold text-[#2B5797]">{opt.name}</span>
                                <span className="text-xs font-bold">${optTotal.toLocaleString()}</span>
                              </div>
                              {opt.lineItems.slice(0, 3).map((li, i) => (
                                <div key={i} className="flex justify-between text-[10px] text-muted-foreground">
                                  <span className="truncate flex-1">{li.name}</span>
                                  <span className="ml-2">${li.unitPrice.toLocaleString()}</span>
                                </div>
                              ))}
                              {opt.lineItems.length > 3 && (
                                <p className="text-[10px] text-muted-foreground">+{opt.lineItems.length - 3} more</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Push Button */}
                  <Button
                    onClick={handlePush}
                    disabled={pushMutation.isPending}
                    className="w-full gap-2 h-12 bg-orange-500 hover:bg-orange-600 text-white"
                  >
                    {pushMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Pushing to HCP...
                      </>
                    ) : (
                      <>
                        <ExternalLink className="h-4 w-4" /> Push Estimate to Housecall Pro
                      </>
                    )}
                  </Button>

                  {pushMutation.isError && (
                    <div className="flex items-center gap-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                      <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
                      <p className="text-xs text-red-700">{pushMutation.error.message}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
