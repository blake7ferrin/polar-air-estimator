import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Send, Mail, MessageSquare, Copy, Check, ExternalLink } from "lucide-react";

interface SendToCustomerProps {
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  shareLink: string;
  estimateType: "install" | "repair" | "duct_cleaning";
  onSent?: () => void; // callback after email/text to update status
}

export default function SendToCustomer({
  customerName,
  customerEmail,
  customerPhone,
  shareLink,
  estimateType,
  onSent,
}: SendToCustomerProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const typeLabel = estimateType === "install" ? "system estimate" :
    estimateType === "repair" ? "repair estimate" : "duct cleaning estimate";

  const emailSubject = encodeURIComponent(`Your ${typeLabel} from Polar Air`);
  const emailBody = encodeURIComponent(
    `Hi ${customerName},\n\nHere's your ${typeLabel} from Polar Air. You can view it here:\n\n${shareLink}\n\nLet us know if you have any questions!\n\nPolar Air\n(480) 788-1624\nROC# 359982`
  );

  const smsBody = encodeURIComponent(
    `Hi ${customerName}, here's your ${typeLabel} from Polar Air: ${shareLink} - Questions? Call us at (480) 788-1624`
  );

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      toast.success("Link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement("textarea");
      textarea.value = shareLink;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      toast.success("Link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleEmail = () => {
    const emailTo = customerEmail ? encodeURIComponent(customerEmail) : "";
    window.open(`mailto:${emailTo}?subject=${emailSubject}&body=${emailBody}`, "_self");
    onSent?.();
    setOpen(false);
  };

  const handleSMS = () => {
    const phoneNumber = customerPhone?.replace(/\D/g, "") || "";
    // Use SMS URI scheme — works on iOS and Android
    const smsUri = phoneNumber
      ? `sms:${phoneNumber}?body=${smsBody}`
      : `sms:?body=${smsBody}`;
    window.open(smsUri, "_self");
    onSent?.();
    setOpen(false);
  };

  return (
    <>
      <Button
        className="gap-2 bg-[#2B5797] hover:bg-[#1e3f6e] text-white h-12 w-full"
        onClick={() => setOpen(true)}
      >
        <Send className="h-4 w-4" />
        Send to Customer
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[90vw] sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Send to {customerName || "Customer"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-3 pt-2">
            {/* Email */}
            <button
              onClick={handleEmail}
              className="w-full flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-blue-50 hover:border-blue-200 transition-colors text-left"
            >
              <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                <Mail className="h-5 w-5 text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">Email</p>
                <p className="text-xs text-muted-foreground truncate">
                  {customerEmail || "Opens email app with pre-filled message"}
                </p>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </button>

            {/* Text/SMS */}
            <button
              onClick={handleSMS}
              className="w-full flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-green-50 hover:border-green-200 transition-colors text-left"
            >
              <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                <MessageSquare className="h-5 w-5 text-green-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">Text / SMS</p>
                <p className="text-xs text-muted-foreground truncate">
                  {customerPhone || "Opens messaging app with pre-filled text"}
                </p>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </button>

            {/* Copy Link */}
            <button
              onClick={handleCopyLink}
              className="w-full flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-gray-50 hover:border-gray-300 transition-colors text-left"
            >
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                {copied ? <Check className="h-5 w-5 text-green-600" /> : <Copy className="h-5 w-5 text-gray-600" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">{copied ? "Copied!" : "Copy Link"}</p>
                <p className="text-xs text-muted-foreground truncate">{shareLink}</p>
              </div>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
