/**
 * Groq Chat Provider - Ultra-fast LLM inference
 * 
 * Groq offers extremely fast inference speeds using custom LPU hardware.
 * Great for real-time applications where latency matters.
 * 
 * @see https://console.groq.com/docs
 * @module providers/chat/groq-chat
 */

import { BaseChatProvider } from "./base-chat.js";

export class GroqChatProvider extends BaseChatProvider {
    constructor(config = {}) {
        super(config);
        this._providerName = 'Groq';
        this.apiKey = config.apiKey || process.env.GROQ_API_KEY;
        this.model = config.model || 'llama-3.3-70b-versatile';
        this.baseUrl = 'https://api.groq.com/openai/v1/chat/completions';

        if (!this.apiKey) {
            console.warn('[Groq] No API key provided. Get one at console.groq.com');
        }
    }

    static getProviderInfo() {
        return {
            id: 'groq',
            name: 'Groq',
            description: 'Ultra-fast LLM inference with custom LPU hardware',
            website: 'https://groq.com',
            apiKeyUrl: 'https://console.groq.com/keys',
            capabilities: ['chat', 'streaming'],
            supportsStreaming: true,
            requiresApiKey: true,
            badges: ['⚡ Ultra Fast', '✅ Free Tier']
        };
    }

    static getModels() {
        return [
            {
                id: 'llama-3.3-70b-versatile',
                name: 'Llama 3.3 70B Versatile',
                description: 'Most capable, balanced speed and quality',
                contextWindow: 128000,
                pricing: { input: 0.59, output: 0.79 }
            },
            {
                id: 'llama-3.1-8b-instant',
                name: 'Llama 3.1 8B Instant',
                description: 'Fastest inference, good for simple tasks',
                contextWindow: 128000,
                pricing: { input: 0.05, output: 0.08 }
            },
            {
                id: 'mixtral-8x7b-32768',
                name: 'Mixtral 8x7B',
                description: 'Great balance of speed and capability',
                contextWindow: 32768,
                pricing: { input: 0.24, output: 0.24 }
            },
            {
                id: 'gemma2-9b-it',
                name: 'Gemma 2 9B',
                description: 'Google\'s efficient model, very fast',
                contextWindow: 8192,
                pricing: { input: 0.20, output: 0.20 }
            }
        ];
    }

    static getPricing() {
        return {
            input: 0.59,
            output: 0.79,
            currency: 'USD',
            unit: '1M tokens',
            freeTier: 'Rate limited (requests per minute)'
        };
    }

    static validateApiKey(apiKey) {
        // Groq API keys start with 'gsk_'
        return typeof apiKey === 'string' && apiKey.startsWith('gsk_');
    }

    async _generate(messages, config) {
        if (!this.apiKey) {
            return { content: 'Error: Groq API key not configured. Please add it in Settings.' };
        }

        return await this._withRetry(async () => {
            const response = await fetch(this.baseUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    model: config.model || this.model,
                    messages: messages,
                    temperature: config.temperature ?? this.temperature,
                    max_tokens: config.maxTokens ?? this.maxTokens,
                    stream: false
                })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`Groq API Error (${response.status}): ${error}`);
            }

            const data = await response.json();

            return {
                content: data.choices[0].message.content,
                usage: {
                    inputTokens: data.usage?.prompt_tokens,
                    outputTokens: data.usage?.completion_tokens,
                    totalTokens: data.usage?.total_tokens
                },
                model: data.model,
                provider: 'groq'
            };
        });
    }

    async *_stream(input, config = {}) {
        if (!this.apiKey) {
            yield 'Error: Groq API key not configured.';
            return;
        }

        const messages = this._normalizeInput(input);

        const response = await fetch(this.baseUrl, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: config.model || this.model,
                messages: messages,
                temperature: config.temperature ?? this.temperature,
                max_tokens: config.maxTokens ?? this.maxTokens,
                stream: true
            })
        });

        if (!response.ok) {
            yield `Error: Groq API returned ${response.status}`;
            return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value);
            const lines = chunk.split('\n');

            for (const line of lines) {
                if (line.startsWith('data: ') && !line.includes('[DONE]')) {
                    try {
                        const json = JSON.parse(line.slice(6));
                        const content = json.choices?.[0]?.delta?.content;
                        if (content) yield content;
                    } catch (e) {
                        // Skip invalid JSON lines
                    }
                }
            }
        }
    }
}

export default GroqChatProvider;
