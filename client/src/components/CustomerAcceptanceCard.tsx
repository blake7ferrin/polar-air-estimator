import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, XCircle, Phone } from "lucide-react";

const DECLINE_REASONS = [
  "Too expensive",
  "Went with another company",
  "Not ready yet",
  "Need more time to decide",
  "Other",
];

interface CustomerAcceptanceCardProps {
  currentStatus: string;
  onAccept: () => void;
  onDecline: (reason?: string) => void;
  isPending: boolean;
}

export default function CustomerAcceptanceCard({
  currentStatus,
  onAccept,
  onDecline,
  isPending,
}: CustomerAcceptanceCardProps) {
  const [showDeclineForm, setShowDeclineForm] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [responded, setResponded] = useState<"accepted" | "declined" | null>(null);

  const alreadyResponded = currentStatus === "accepted" || currentStatus === "declined" || responded;
  const displayStatus = responded || currentStatus;

  if (alreadyResponded) {
    return (
      <Card className={`border-2 ${displayStatus === "accepted" ? "border-green-400 bg-green-50" : "border-orange-300 bg-orange-50"}`}>
        <CardContent className="p-4 text-center">
          {displayStatus === "accepted" ? (
            <>
              <CheckCircle2 className="h-10 w-10 text-green-600 mx-auto mb-2" />
              <h3 className="text-lg font-bold text-green-800 mb-1">Estimate Accepted!</h3>
              <p className="text-sm text-green-700">Thank you! We'll be in touch shortly to schedule your service.</p>
              <a href="tel:4807881624" className="inline-block mt-3">
                <Button className="bg-green-600 hover:bg-green-700 gap-2">
                  <Phone className="h-4 w-4" /> Call to Schedule — (480) 788-1624
                </Button>
              </a>
            </>
          ) : (
            <>
              <XCircle className="h-10 w-10 text-orange-500 mx-auto mb-2" />
              <h3 className="text-lg font-bold text-orange-800 mb-1">Estimate Declined</h3>
              <p className="text-sm text-orange-700">We understand. Feel free to reach out if you change your mind.</p>
              <a href="tel:4807881624" className="inline-block mt-2 text-sm text-orange-600 font-semibold">
                Polar Air — (480) 788-1624
              </a>
            </>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-2 border-[#2B5797]">
      <CardContent className="p-5 space-y-3">
        <h3 className="text-lg font-bold text-[#2B5797] text-center mb-1">Ready to Proceed?</h3>
        <p className="text-sm text-muted-foreground text-center mb-3">
          Accept this estimate to get started, or let us know if you'd like to discuss further.
        </p>

        {!showDeclineForm ? (
          <div className="flex flex-col gap-2">
            <Button
              onClick={() => {
                onAccept();
                setResponded("accepted");
              }}
              disabled={isPending}
              className="bg-green-600 hover:bg-green-700 text-white gap-2 h-12 text-base"
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
              Accept Estimate
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowDeclineForm(true)}
              className="gap-2 h-10 text-muted-foreground"
            >
              <XCircle className="h-4 w-4" />
              Decline Estimate
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-medium text-center">Would you mind sharing why?</p>
            <div className="space-y-2">
              {DECLINE_REASONS.map((reason) => (
                <label key={reason} className="flex items-center gap-3 p-3 rounded-lg border hover:bg-accent/50 cursor-pointer transition-colors">
                  <input
                    type="radio"
                    name="declineReason"
                    value={reason}
                    checked={declineReason === reason}
                    onChange={(e) => setDeclineReason(e.target.value)}
                    className="accent-[#2B5797]"
                  />
                  <span className="text-sm">{reason}</span>
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => { setShowDeclineForm(false); setDeclineReason(""); }}
                className="flex-1"
              >
                Back
              </Button>
              <Button
                onClick={() => {
                  onDecline(declineReason || undefined);
                  setResponded("declined");
                }}
                disabled={isPending}
                className="flex-1 bg-orange-500 hover:bg-orange-600 text-white"
              >
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
