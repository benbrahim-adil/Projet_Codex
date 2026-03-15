type SendReminderParams = {
  to: string;
  message: string;
};

export async function sendReminder({ to, message }: SendReminderParams) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;

  if (!accountSid || !authToken || !from) {
    // Dev fallback: keep MVP usable without wiring a provider.
    console.log("[Reminder mock]", { to, message });
    return { ok: true as const, provider: "mock" as const };
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const body = new URLSearchParams({ To: to, From: from, Body: message });

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Twilio error: ${res.status} ${res.statusText} ${text}`);
  }

  return { ok: true as const, provider: "twilio" as const };
}

