import { useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Camera, ScanLine, Loader2, CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ScannedCustomerInfo {
  name: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
}

interface CustomerInfoScannerProps {
  onScanned: (info: ScannedCustomerInfo) => void;
}

export default function CustomerInfoScanner({ onScanned }: CustomerInfoScannerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [lastResult, setLastResult] = useState<ScannedCustomerInfo | null>(null);
  const analyzeMutation = trpc.customerPhoto.analyze.useMutation();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input so same file can be re-selected
    e.target.value = "";

    setScanning(true);
    setLastResult(null);

    try {
      // Convert to base64 data URL
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const result = await analyzeMutation.mutateAsync({ imageBase64: base64 });

      const filled = [result.name, result.address, result.phone, result.email].filter(Boolean).length;
      if (filled === 0) {
        toast.error("No customer info found in this image. Try a clearer photo.");
      } else {
        setLastResult(result as ScannedCustomerInfo);
        onScanned(result as ScannedCustomerInfo);
        toast.success(`Found ${filled} field${filled > 1 ? "s" : ""} — review and edit as needed`);
      }
    } catch {
      toast.error("Failed to scan document. Please try again.");
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="rounded-xl border-2 border-dashed border-[#4472C4] bg-gradient-to-br from-[#E8EFF7] to-[#dce8f7] p-4">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className="w-12 h-12 rounded-xl bg-[#2B5797] flex items-center justify-center flex-shrink-0 shadow-md">
          {scanning ? (
            <Loader2 className="h-6 w-6 text-white animate-spin" />
          ) : lastResult ? (
            <CheckCircle2 className="h-6 w-6 text-green-300" />
          ) : (
            <ScanLine className="h-6 w-6 text-white" />
          )}
        </div>

        {/* Text */}
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm text-[#2B5797] leading-tight">
            Scan Document for Customer Info
          </p>
          <p className="text-[11px] text-[#4472C4] mt-0.5 leading-snug">
            Snap a photo of an invoice, text, email, work order, or any screenshot to auto-fill customer details
          </p>
          {lastResult && (
            <div className="mt-2 text-[10px] text-gray-600 space-y-0.5">
              {lastResult.name && <p>✓ Name: <span className="font-medium text-gray-800">{lastResult.name}</span></p>}
              {lastResult.address && <p>✓ Address: <span className="font-medium text-gray-800">{lastResult.address}</span></p>}
              {lastResult.phone && <p>✓ Phone: <span className="font-medium text-gray-800">{lastResult.phone}</span></p>}
              {lastResult.email && <p>✓ Email: <span className="font-medium text-gray-800">{lastResult.email}</span></p>}
            </div>
          )}
        </div>

        {/* Action button */}
        <div className="flex-shrink-0">
          {lastResult ? (
            <div className="flex flex-col gap-1">
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs bg-white border-[#4472C4] text-[#2B5797] hover:bg-[#E8EFF7] px-2.5"
                onClick={() => fileInputRef.current?.click()}
                disabled={scanning}
              >
                <Camera className="h-3.5 w-3.5 mr-1" />
                Rescan
              </Button>
              <button
                className="text-[10px] text-muted-foreground hover:text-gray-700 text-center"
                onClick={() => setLastResult(null)}
              >
                <X className="h-3 w-3 inline mr-0.5" />clear
              </button>
            </div>
          ) : (
            <Button
              size="sm"
              className="h-9 text-xs bg-[#2B5797] hover:bg-[#1e3f6e] text-white shadow-md px-3"
              onClick={() => fileInputRef.current?.click()}
              disabled={scanning}
            >
              {scanning ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Scanning...
                </>
              ) : (
                <>
                  <Camera className="h-3.5 w-3.5 mr-1.5" />
                  Scan
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
