/**
 * DeepSeek Chat Provider - Cost-effective high-quality LLM
 * 
 * DeepSeek offers extremely competitive pricing with quality comparable to GPT-4.
 * Great for budget-conscious users who still want excellent results.
 * 
 * @see https://platform.deepseek.com/api-docs
 * @module providers/chat/deepseek-chat
 */

import { BaseChatProvider } from "./base-chat.js";

export class DeepSeekChatProvider extends BaseChatProvider {
    constructor(config = {}) {
        super(config);
        this._providerName = 'DeepSeek';
        this.apiKey = config.apiKey || process.env.DEEPSEEK_API_KEY;
        this.model = config.model || 'deepseek-chat';
        this.baseUrl = 'https://api.deepseek.com/chat/completions';

        if (!this.apiKey) {
            console.warn('[DeepSeek] No API key provided. Get one at platform.deepseek.com');
        }
    }

    static getProviderInfo() {
        return {
            id: 'deepseek',
            name: 'DeepSeek',
            description: 'High-quality LLM at extremely competitive pricing',
            website: 'https://deepseek.com',
            apiKeyUrl: 'https://platform.deepseek.com/api_keys',
            capabilities: ['chat', 'streaming', 'reasoning'],
            supportsStreaming: true,
            requiresApiKey: true,
            badges: ['💰 Cheapest', '🧠 Smart', '✅ Free Credits']
        };
    }

    static getModels() {
        return [
            {
                id: 'deepseek-chat',
                name: 'DeepSeek Chat',
                description: 'General purpose chat model, excellent value',
                contextWindow: 64000,
                pricing: { input: 0.14, output: 0.28 }
            },
            {
                id: 'deepseek-reasoner',
                name: 'DeepSeek Reasoner (R1)',
                description: 'Advanced reasoning with chain-of-thought',
                contextWindow: 64000,
                pricing: { input: 0.55, output: 2.19 }
            }
        ];
    }

    static getPricing() {
        return {
            input: 0.14,
            output: 0.28,
            currency: 'USD',
            unit: '1M tokens',
            freeTier: '$5 free credits on signup'
        };
    }

    static validateApiKey(apiKey) {
        // DeepSeek API keys start with 'sk-'
        return typeof apiKey === 'string' && apiKey.startsWith('sk-');
    }

    async _generate(messages, config) {
        if (!this.apiKey) {
            return { content: 'Error: DeepSeek API key not configured. Please add it in Settings.' };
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
                throw new Error(`DeepSeek API Error (${response.status}): ${error}`);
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
                provider: 'deepseek'
            };
        });
    }

    async *_stream(input, config = {}) {
        if (!this.apiKey) {
            yield 'Error: DeepSeek API key not configured.';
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
            yield `Error: DeepSeek API returned ${response.status}`;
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

export default DeepSeekChatProvider;
