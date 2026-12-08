// Minimal Gemini REST API client (zero SDK dependency, native fetch).
// Used by comment and material moderation to request strict JSON decisions.

export type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export class GeminiUnavailableError extends Error {}

const DEFAULT_MODEL = 'gemini-3-flash-preview';
const FALLBACK_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
];
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_TOTAL_TIMEOUT_MS = 25_000;

// Skip models that recently returned 429 quota-exhausted, 404, or timed out without wasting a round-trip.
const modelCooldownUntil = new Map<string, number>();

export function resetGeminiCooldownsForTests(): void {
  modelCooldownUntil.clear();
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function resolveModelChain(): string[] {
  const configured = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const models = [...new Set([configured, ...FALLBACK_MODELS])];
  const now = Date.now();
  const ready = models.filter((m) => (modelCooldownUntil.get(m) ?? 0) <= now);
  return ready.length > 0 ? ready : models;
}

async function requestModel(options: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  parts: GeminiPart[];
  responseSchema: Record<string, unknown>;
  timeoutMs: number;
  withMinimalThinking: boolean;
}): Promise<Response> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(options.model)}:generateContent`;
  const generationConfig: Record<string, unknown> = {
    temperature: 0,
    responseMimeType: 'application/json',
    responseSchema: options.responseSchema,
  };
  if (options.withMinimalThinking) {
    generationConfig.thinkingConfig = { thinkingLevel: 'MINIMAL' };
  }

  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': options.apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: options.systemInstruction }] },
      contents: [{ role: 'user', parts: options.parts }],
      generationConfig,
    }),
    signal: AbortSignal.timeout(options.timeoutMs),
  });
}

export async function callGeminiJson(options: {
  systemInstruction: string;
  parts: GeminiPart[];
  responseSchema: Record<string, unknown>;
  timeoutMs?: number;
  totalTimeoutMs?: number;
}): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiUnavailableError('GEMINI_API_KEY is not set');
  }

  const perAttemptTimeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const totalBudget = options.totalTimeoutMs ?? Math.max(perAttemptTimeout, DEFAULT_TOTAL_TIMEOUT_MS);
  const deadline = Date.now() + totalBudget;
  const models = resolveModelChain();
  let lastError: string = 'no response';

  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining <= 500) {
      break;
    }
    const attemptTimeout = Math.min(perAttemptTimeout, remaining);

    try {
      let res = await requestModel({
        apiKey,
        model,
        systemInstruction: options.systemInstruction,
        parts: options.parts,
        responseSchema: options.responseSchema,
        timeoutMs: attemptTimeout,
        withMinimalThinking: true,
      });

      // Some custom or older model aliases reject thinkingConfig — retry once without it.
      if (res.status === 400) {
        const retryRemaining = deadline - Date.now();
        if (retryRemaining > 500) {
          res = await requestModel({
            apiKey,
            model,
            systemInstruction: options.systemInstruction,
            parts: options.parts,
            responseSchema: options.responseSchema,
            timeoutMs: Math.min(perAttemptTimeout, retryRemaining),
            withMinimalThinking: false,
          });
        }
      }

      if (!res.ok) {
        lastError = `${model} responded with ${res.status}`;
        if (res.status === 429) {
          const errBody = await res.text().catch(() => '');
          const isDaily = /PerDay|per day/i.test(errBody);
          modelCooldownUntil.set(model, Date.now() + (isDaily ? 30 * 60_000 : 60_000));
        } else if (res.status === 404) {
          modelCooldownUntil.set(model, Date.now() + 30 * 60_000);
        } else if ([500, 502, 503, 504].includes(res.status)) {
          modelCooldownUntil.set(model, Date.now() + 2 * 60_000);
        }
        // Retryable / model-specific errors fall through to the next model in the chain.
        if ([404, 429, 500, 502, 503, 504].includes(res.status)) {
          continue;
        }
        throw new GeminiUnavailableError(`Gemini API (${lastError})`);
      }

      const payload = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
      };
      const parts = payload.candidates?.[0]?.content?.parts ?? [];
      const rawText = parts.find((p) => typeof p.text === 'string' && !p.thought)?.text;
      if (!rawText) {
        lastError = `${model} returned empty content`;
        continue;
      }

      try {
        return JSON.parse(rawText);
      } catch {
        throw new GeminiUnavailableError(`Gemini API (${model}) returned invalid JSON`);
      }
    } catch (err) {
      if (err instanceof GeminiUnavailableError) {
        throw err;
      }
      modelCooldownUntil.set(model, Date.now() + 2 * 60_000);
      lastError = `${model}: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  throw new GeminiUnavailableError(`Gemini API failed (${lastError})`);
}
