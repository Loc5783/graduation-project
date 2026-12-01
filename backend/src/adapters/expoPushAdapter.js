const EXPO_PUSH_SEND_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_PUSH_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';

export async function sendExpoPushMessages(
  expoMessages,
  { fetchImpl = globalThis.fetch, endpoint = EXPO_PUSH_SEND_URL, timeoutMs = 5000 } = {}
) {
  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(expoMessages),
      signal: AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined
    });

    if (!response.ok) {
      return { ok: false, data: null };
    }
    const json = await response.json();
    return { ok: true, data: json };
  } catch {
    return { ok: false, data: null };
  }
}

export async function fetchExpoPushReceipts(
  ticketIds,
  { fetchImpl = globalThis.fetch, endpoint = EXPO_PUSH_RECEIPTS_URL, timeoutMs = 5000 } = {}
) {
  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ids: ticketIds }),
      signal: AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined
    });

    if (!response.ok) {
      return null;
    }
    const json = await response.json();
    return json?.data || null;
  } catch {
    return null;
  }
}

export function createExpoPushAdapter(defaultOptions = {}) {
  return {
    sendMessages: (messages, opts = {}) => sendExpoPushMessages(messages, { ...defaultOptions, ...opts }),
    fetchReceipts: (ticketIds, opts = {}) => fetchExpoPushReceipts(ticketIds, { ...defaultOptions, ...opts })
  };
}
