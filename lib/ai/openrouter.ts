const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const OPENROUTER_MODEL = 'openrouter/free';
const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';
const REQUEST_TIMEOUT_MS = 30_000;

interface ChatMessage {
  role: string;
  content: string;
}

async function callOpenRouter({
  apiKey,
  systemPrompt,
  messages,
  maxTokens,
}: {
  apiKey: string;
  systemPrompt: string;
  messages: ChatMessage[];
  maxTokens: number;
}): Promise<string> {
  const res = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
      'X-Title': 'A+ Mentality',
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
      temperature: 0.7,
      max_tokens: maxTokens,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`OpenRouter request failed with status ${res.status}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

async function callGroq({
  apiKey,
  systemPrompt,
  messages,
  maxTokens,
}: {
  apiKey: string;
  systemPrompt: string;
  messages: ChatMessage[];
  maxTokens: number;
}): Promise<string> {
  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
      temperature: 0.7,
      max_tokens: maxTokens,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Groq request failed with status ${res.status}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

/**
 * Sends a chat completion request using OpenRouter as primary and
 * automatically falls back to Groq (when GROQ_API_KEY is configured)
 * if OpenRouter is unset, rate-limited, errors, or times out.
 */
export async function chatWithAI({
  systemPrompt,
  messages,
  maxTokens = 800,
}: {
  systemPrompt: string;
  messages: ChatMessage[];
  maxTokens?: number;
}) {
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();

  if (!openRouterKey && !groqKey) {
    throw new Error('OPENROUTER_API_KEY is not configured');
  }

  let openRouterError: unknown;

  if (openRouterKey) {
    try {
      return await callOpenRouter({
        apiKey: openRouterKey,
        systemPrompt,
        messages,
        maxTokens,
      });
    } catch (err) {
      openRouterError = err;
      if (!groqKey) {
        throw err;
      }
      console.warn(
        '[ai] OpenRouter failed, falling back to Groq:',
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  try {
    return await callGroq({
      apiKey: groqKey!,
      systemPrompt,
      messages,
      maxTokens,
    });
  } catch (groqErr) {
    if (openRouterError) {
      throw openRouterError;
    }
    throw groqErr;
  }
}
