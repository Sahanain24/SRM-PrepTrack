import {genkit} from 'genkit';
import {openAI} from 'genkitx-openai';

// Free tier only: 'openrouter/free' auto-picks an available free model. To pin one, set
// OPENROUTER_MODEL in .env.local to a slug ending in ':free' (see openrouter.ai/models?q=free).
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'openrouter/free';

if (OPENROUTER_MODEL !== 'openrouter/free' && !OPENROUTER_MODEL.endsWith(':free')) {
  throw new Error(`OPENROUTER_MODEL must be a free model ("openrouter/free" or a ":free" slug), got "${OPENROUTER_MODEL}"`);
}

export const ai = genkit({
  plugins: [
    openAI({
      apiKey: process.env.OPENROUTER_API_KEY,
      baseURL: 'https://openrouter.ai/api/v1',
      models: [
        {
          name: OPENROUTER_MODEL,
          info: {
            label: `OpenRouter - ${OPENROUTER_MODEL}`,
            supports: {
              multiturn: true,
              tools: true,
              media: false,
              systemRole: true,
              output: ['text', 'json'],
            },
          },
        },
      ],
    }),
  ],
  model: `openai/${OPENROUTER_MODEL}`,
});

// Retry helper — retries up to 3 times on 429 rate limit errors with exponential backoff
export async function withRetry<T>(fn: () => Promise<T>, retries = 3, delayMs = 10000): Promise<T> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err: any) {
      const is429 = err?.message?.includes('429') || err?.status === 429 || err?.code === 429;
      if (is429 && i < retries - 1) {
        await new Promise(r => setTimeout(r, delayMs * (i + 1)));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Max retries exceeded');
}
