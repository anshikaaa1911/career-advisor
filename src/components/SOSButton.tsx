"use client";

import { useState } from "react";
import Button from "./Button";

type SOSButtonProps = {
  onAlertSent?: () => void;
};

export default function SOSButton({ onAlertSent }: SOSButtonProps) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");

  async function sendAlert() {
    setStatus("sending");
    const response = await fetch("/api/sos", { method: "POST" });
    if (!response.ok) {
      setStatus("idle");
      return;
    }
    setStatus("sent");
    onAlertSent?.();
  }

  return (
    <div className="rounded-[8px] border border-[#ffd0d0] bg-[#fff0f0] p-6">
      <p className="text-2xl font-black text-[#6d2b31]">Emergency SOS</p>
      <p className="mt-2 text-lg leading-7 text-[#6d2b31]">
        Creates an in-app incident and notifies eligible connected contacts. This does not contact emergency services.
      </p>
      <Button
        type="button"
        variant="danger"
        size="lg"
        className="mt-5 min-h-20 w-full text-2xl"
        onClick={sendAlert}
        disabled={status === "sending"}
      >
        {status === "sending" ? "Sending Alert..." : "Send SOS Alert"}
      </Button>
      {status === "sent" ? (
        <p className="mt-4 rounded-[8px] bg-[#fffaf6] p-4 text-lg font-bold text-[#6d2b31]">
          Incident created. Eligible connected contacts received an in-app notification.
        </p>
      ) : null}
    </div>
  );
}
