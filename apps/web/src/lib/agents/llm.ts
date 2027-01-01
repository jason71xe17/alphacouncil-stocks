import { generateText, Output } from 'ai';
import { createGoogle } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import type { z } from 'zod';
import type { AppSettings, LLMProvider } from '@council/shared';

export interface ModelConfig {
  provider: LLMProvider;
  model: string;
  apiKey?: string;
}

export function resolveModelConfig(settings: AppSettings): ModelConfig {
  const provider = settings.llmProvider;
  if (provider === 'google') {
    const apiKey = settings.apiKeys.google || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (apiKey) return { provider: 'google', model: settings.llmModel || 'gemini-2.5-flash', apiKey };
  }
  if (provider === 'openai') {
    const apiKey = settings.apiKeys.openai || process.env.OPENAI_API_KEY;
    if (apiKey) return { provider: 'openai', model: settings.llmModel || 'gpt-4.1-mini', apiKey };
  }
  if (provider === 'anthropic') {
    const apiKey = settings.apiKeys.anthropic || process.env.ANTHROPIC_API_KEY;
    if (apiKey) {
      return {
        provider: 'anthropic',
        model: settings.llmModel || 'claude-3-5-sonnet-latest',
        apiKey,
      };
    }
  }
  return { provider: 'demo', model: 'simulated-council-v1' };
}

function buildLanguageModel(config: ModelConfig) {
  if (config.provider === 'google' && config.apiKey) {
    const google = createGoogle({ apiKey: config.apiKey });
    return google(config.model);
  }
  if (config.provider === 'openai' && config.apiKey) {
    const openai = createOpenAI({ apiKey: config.apiKey });
    return openai(config.model);
  }
  if (config.provider === 'anthropic' && config.apiKey) {
    const anthropic = createAnthropic({ apiKey: config.apiKey });
    return anthropic(config.model);
  }
  return null;
}

export async function runStructuredAgent<TSchema extends z.ZodTypeAny>(params: {
  settings: AppSettings;
  system: string;
  prompt: string;
  schema: TSchema;
  fallback: () => z.infer<TSchema>;
}): Promise<{ data: z.infer<TSchema>; mode: 'llm' | 'simulated'; providerUsed: LLMProvider; modelUsed: string }> {
  const config = resolveModelConfig(params.settings);
  const model = buildLanguageModel(config);

  if (!model) {
    return {
      data: params.fallback(),
      mode: 'simulated',
      providerUsed: 'demo',
      modelUsed: 'simulated-council-v1',
    };
  }

  try {
    const { output } = await generateText({
      model,
      output: Output.object({ schema: params.schema }),
      system: params.system,
      prompt: params.prompt,
    });

    return {
      data: output as z.infer<TSchema>,
      mode: 'llm',
      providerUsed: config.provider,
      modelUsed: config.model,
    };
  } catch (err) {
    console.warn('[LLM Agent Fallback]', err instanceof Error ? err.message : err);
    return {
      data: params.fallback(),
      mode: 'simulated',
      providerUsed: 'demo',
      modelUsed: `${config.model} (fallback)`,
    };
  }
}
