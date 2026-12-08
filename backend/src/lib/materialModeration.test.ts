import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetGeminiCooldownsForTests } from './gemini.js';
import { moderateMaterial, type MaterialModerationInput } from './materialModeration.js';

const ORIGINAL_KEY = process.env.GEMINI_API_KEY;

function makeInput(overrides: Partial<MaterialModerationInput> = {}): MaterialModerationInput {
  return {
    disciplineName: 'Estrutura de Dados',
    disciplineCode: 'QXD0010',
    disciplineDescription: 'Listas, pilhas, filas, árvores e grafos.',
    type: 'codigo',
    title: 'Implementação de Árvore Binária em C',
    note: 'Código usado no laboratório',
    fileName: 'arvore.c',
    mimeType: 'text/plain',
    buffer: Buffer.from('struct Node { int val; struct Node *left, *right; };'),
    ...overrides,
  };
}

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

describe('moderateMaterial', () => {
  it('falls back to review when GEMINI_API_KEY is not configured', async () => {
    delete process.env.GEMINI_API_KEY;
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const result = await moderateMaterial(makeInput());

    expect(result.decision).toBe('review');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('routes compressed archives directly to manual review without calling Gemini', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const result = await moderateMaterial(
      makeInput({ fileName: 'projeto.zip', mimeType: 'application/zip', buffer: Buffer.from('PK\x03\x04') }),
    );

    expect(result.decision).toBe('review');
    expect(result.reason).toContain('compactados');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('sends PDF bytes as inlineData and approves matching academic material', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      geminiOk({ decision: 'approve', reason: 'Prova compatível com Estrutura de Dados.' }),
    );

    const result = await moderateMaterial(
      makeInput({
        type: 'prova',
        title: 'AP1 2025.2',
        fileName: 'ap1.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4 fake pdf'),
      }),
    );

    expect(result.decision).toBe('approve');
    expect(fetchSpy).toHaveBeenCalledOnce();
    const body = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    const parts = body.contents[0].parts;
    expect(parts[1]).toEqual({
      inlineData: { mimeType: 'application/pdf', data: Buffer.from('%PDF-1.4 fake pdf').toString('base64') },
    });
  });

  it('rejects off-topic material with an explanatory reason', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      geminiOk({
        decision: 'reject',
        reason: 'O arquivo enviado não tem relação com Estrutura de Dados nem com o título informado.',
      }),
    );

    const result = await moderateMaterial(
      makeInput({
        fileName: 'receita.txt',
        buffer: Buffer.from('Receita de bolo de cenoura: 3 cenouras, 4 ovos...'),
      }),
    );

    expect(result.decision).toBe('reject');
    expect(result.reason).toContain('Estrutura de Dados');
  });

  it('falls back to review when Gemini fails', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network error'));

    const result = await moderateMaterial(makeInput());

    expect(result.decision).toBe('review');
  });
});
