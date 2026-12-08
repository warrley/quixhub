// Minimal Gemini REST API client (zero SDK dependency, native fetch).
// Used by comment and material moderation to request strict JSON decisions.

export type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export class GeminiUnavailableError extends Error {}

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_TIMEOUT_MS = 12_000;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export async function callGeminiJson(options: {
  systemInstruction: string;
  parts: GeminiPart[];
  responseSchema: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiUnavailableError('GEMINI_API_KEY is not set');
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: options.systemInstruction }] },
    contents: [{ role: 'user', parts: options.parts }],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
      responseSchema: options.responseSchema,
    },
  });

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let res: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status !== 503 || attempt === 1) break;
    await new Promise((r) => setTimeout(r, 800));
  }

  if (!res || !res.ok) {
    throw new GeminiUnavailableError(`Gemini API responded with ${res?.status ?? 'no response'}`);
  }

  const payload = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
  };
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const rawText = parts.find((p) => typeof p.text === 'string' && !p.thought)?.text;
  if (!rawText) {
    throw new GeminiUnavailableError('Gemini API returned empty content');
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new GeminiUnavailableError('Gemini API returned invalid JSON');
  }
}
