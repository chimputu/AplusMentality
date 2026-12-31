import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chatWithAI } from './openrouter';

describe('chatWithAI OpenRouter -> Groq fallback', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.GROQ_MODEL;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it('throws when neither OPENROUTER_API_KEY nor GROQ_API_KEY is set', async () => {
    await expect(
      chatWithAI({
        systemPrompt: 'sys',
        messages: [{ role: 'user', content: 'hi' }],
      }),
    ).rejects.toThrow('OPENROUTER_API_KEY is not configured');
  });

  it('uses OpenRouter when healthy and does not call Groq', async () => {
    process.env.OPENROUTER_API_KEY = 'or-key';
    process.env.GROQ_API_KEY = 'groq-key';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ choices: [{ message: { content: 'from openrouter' } }] }),
        { status: 200 },
      ),
    );

    const reply = await chatWithAI({
      systemPrompt: 'sys',
      messages: [{ role: 'user', content: 'hi' }],
    });

    expect(reply).toBe('from openrouter');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toContain('openrouter.ai');
  });

  it('falls back to Groq when OpenRouter returns 429', async () => {
    process.env.OPENROUTER_API_KEY = 'or-key';
    process.env.GROQ_API_KEY = 'groq-key';
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('rate limited', { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ choices: [{ message: { content: 'from groq' } }] }),
          { status: 200 },
        ),
      );

    const reply = await chatWithAI({
      systemPrompt: 'sys',
      messages: [{ role: 'user', content: 'hi' }],
    });

    expect(reply).toBe('from groq');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(fetchSpy.mock.calls[1][0])).toContain('api.groq.com');
  });

  it('uses Groq directly when only GROQ_API_KEY is configured', async () => {
    process.env.GROQ_API_KEY = 'groq-key';
    process.env.GROQ_MODEL = 'llama-3.1-8b-instant';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ choices: [{ message: { content: 'direct groq' } }] }),
        { status: 200 },
      ),
    );

    const reply = await chatWithAI({
      systemPrompt: 'sys',
      messages: [{ role: 'user', content: 'hi' }],
    });

    expect(reply).toBe('direct groq');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body));
    expect(body.model).toBe('llama-3.1-8b-instant');
  });
});
