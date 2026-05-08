import { env } from "../env";

type BackendReply = {
  reply: string;
  message?: string;
};

export async function sendInboundMessage(body: Record<string, unknown>) {
  const response = await fetch(`${env.BOT_API_BASE_URL}/bot/inbound`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let errorMessage = `Backend error ${response.status}`;

    try {
      const payload = (await response.json()) as Partial<BackendReply>;
      errorMessage = payload.reply ?? payload.message ?? errorMessage;
    } catch {
      // Keep the generic status-based message when the response body is not JSON.
    }

    throw new Error(errorMessage);
  }

  return (await response.json()) as BackendReply;
}
