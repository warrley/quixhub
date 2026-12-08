import { afterEach, describe, expect, it, vi } from 'vitest';
import { moderateComment } from './commentModeration.js';
import { resetGeminiCooldownsForTests } from './gemini.js';

const ORIGINAL_KEY = process.env.GEMINI_API_KEY;

function geminiOk(payload: unknown) {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  resetGeminiCooldownsForTests();
  if (ORIGINAL_KEY === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = ORIGINAL_KEY;
});

describe('moderateComment', () => {
  it('falls back to review when GEMINI_API_KEY is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const result = await moderateComment('As listas ajudam muito na prova 1.');

    expect(result.decision).toBe('review');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('returns approve when Gemini approves constructive course feedback', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      geminiOk({ decision: 'approve', reason: 'Dica construtiva sobre a disciplina.' }),
    );

    const result = await moderateComment('As provas cobram bastante os exercícios das listas.');

    expect(result).toEqual({ decision: 'approve', reason: 'Dica construtiva sobre a disciplina.' });
  });

  it('returns reject when Gemini flags a personal attack', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      geminiOk({
        decision: 'reject',
        reason: 'Evite ataques pessoais — foque na dinâmica da disciplina, provas ou dicas de estudo.',
      }),
    );

    const result = await moderateComment('Esse professor é um idiota incompetente.');

    expect(result.decision).toBe('reject');
    expect(result.reason).toContain('ataques pessoais');
  });

  it('falls back to the next model when the primary model returns 503', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('high demand', { status: 503 }))
      .mockResolvedValueOnce(geminiOk({ decision: 'approve', reason: 'Comentário adequado.' }));

    const result = await moderateComment('Professor bom demais');

    expect(result).toEqual({ decision: 'approve', reason: 'Comentário adequado.' });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('falls back to review when all Gemini models respond with an HTTP error', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('rate limited', { status: 429 }));

    const result = await moderateComment('Prova difícil mas justa.');

    expect(result.decision).toBe('review');
  });

  it('falls back to review when Gemini returns an unexpected payload shape', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(geminiOk({ decision: 'unknown', reason: '' }));

    const result = await moderateComment('Qualquer texto.');

    expect(result.decision).toBe('review');
  });
});
