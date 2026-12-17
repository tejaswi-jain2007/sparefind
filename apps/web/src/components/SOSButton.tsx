"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSession } from "@/lib/auth";

interface SOSButtonProps {
  className?: string;
}

export function SOSButton({ className }: SOSButtonProps) {
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);
  const router = useRouter();

  const handleSOS = async () => {
    const session = await getSession();
    if (!session || !session.organizationId) {
      alert("Please log in first");
      router.push("/login");
      return;
    }

    setIsSending(true);

    try {
      const org = session.organizationId;
      const phone = session.phone;

      // Default SOS request - line down, needs bearing
      const res = await fetch("/api/requests/sos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machineName: "Production Line - Critical Breakdown",
          deliveryAddress: "Factory Floor, MIDC",
          contactPhone: phone,
          items: [
            {
              rawPartNumber: "6205-2RS",
              description: "Deep Groove Ball Bearing 6205-2RS",
              quantity: 4,
            },
          ],
        }),
      });

      if (!res.ok) throw new Error("SOS request failed");

      const data = await res.json();
      setSent(true);

      // Auto-navigate to ops requests to track
      setTimeout(() => {
        router.push("/ops/requests");
      }, 1500);
    } catch (err) {
      console.error("SOS error:", err);
      alert("SOS request failed. Please try again.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className={className}>
      {!sent ? (
        <>
          <button
            onClick={handleSOS}
            disabled={isSending}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow-lg shadow-red-500/25 transition-all active:scale-95 disabled:opacity-70"
          >
            {isSending ? (
              <>
                <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l7-7.007z"></path>
                </svg>
                Sending SOS...
              </>
            ) : (
              <>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                </svg>
                🚨 LINE DOWN - SOS BROADCAST
              </>
            )}
          </button>
          <p className="text-xs text-zinc-500 text-center mt-2">
            Broadcasts to all verified suppliers within 5km + SMS alerts
          </p>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
          <div className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h4 className="font-bold text-emerald-400">SOS Broadcast Sent!</h4>
          <p className="text-xs text-zinc-400 text-center">
            Alerts sent to nearby dealers & repair shops via WhatsApp + SMS
          </p>
        </div>
      )}
    </div>
  );
}
