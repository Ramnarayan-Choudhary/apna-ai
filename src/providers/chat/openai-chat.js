/**
 * OpenAI Chat Provider - GPT models
 * 
 * OpenAI's GPT models are industry-leading for reasoning, creativity, and code.
 * 
 * @see https://platform.openai.com/docs/api-reference
 * @module providers/chat/openai-chat
 */

import { BaseChatProvider } from "./base-chat.js";

export class OpenAIChatProvider extends BaseChatProvider {
    constructor(config = {}) {
        super(config);
        this._providerName = 'OpenAI';
        this.apiKey = config.apiKey || process.env.OPENAI_API_KEY;
        this.model = config.model || 'gpt-4o-mini';
        this.baseUrl = 'https://api.openai.com/v1/chat/completions';

        if (!this.apiKey) {
            console.warn('[OpenAI] No API key provided. Get one at platform.openai.com');
        }
    }

    static getProviderInfo() {
        return {
            id: 'openai',
            name: 'OpenAI',
            description: 'Industry-leading GPT models for reasoning and creativity',
            website: 'https://openai.com',
            apiKeyUrl: 'https://platform.openai.com/api-keys',
            capabilities: ['chat', 'streaming', 'vision', 'function-calling'],
            supportsStreaming: true,
            requiresApiKey: true,
            badges: ['🏆 Best Quality', '🧠 Smart']
        };
    }

    static getModels() {
        return [
            {
                id: 'gpt-4o-mini',
                name: 'GPT-4o Mini',
                description: 'Fast and affordable, great for most tasks',
                contextWindow: 128000,
                pricing: { input: 0.15, output: 0.60 }
            },
            {
                id: 'gpt-4o',
                name: 'GPT-4o',
                description: 'Most capable, multimodal (text, image, audio)',
                contextWindow: 128000,
                pricing: { input: 5.00, output: 15.00 }
            },
            {
                id: 'gpt-4-turbo',
                name: 'GPT-4 Turbo',
                description: 'Powerful with vision capabilities',
                contextWindow: 128000,
                pricing: { input: 10.00, output: 30.00 }
            },
            {
                id: 'gpt-3.5-turbo',
                name: 'GPT-3.5 Turbo',
                description: 'Legacy model, very fast and cheap',
                contextWindow: 16385,
                pricing: { input: 0.50, output: 1.50 }
            }
        ];
    }

    static getPricing() {
        return {
            input: 0.15,
            output: 0.60,
            currency: 'USD',
            unit: '1M tokens',
            freeTier: '$18 free credits on signup'
        };
    }

    static validateApiKey(apiKey) {
        // OpenAI API keys start with 'sk-'
        return typeof apiKey === 'string' && apiKey.startsWith('sk-');
    }

    async _generate(messages, config) {
        if (!this.apiKey) {
            return { content: 'Error: OpenAI API key not configured. Please add it in Settings.' };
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
                throw new Error(`OpenAI API Error (${response.status}): ${error}`);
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
                provider: 'openai'
            };
        });
    }

    async *_stream(input, config = {}) {
        if (!this.apiKey) {
            yield 'Error: OpenAI API key not configured.';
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
            yield `Error: OpenAI API returned ${response.status}`;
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

export default OpenAIChatProvider;
