/**
 * Base Chat Provider - Abstract interface for all chat/LLM providers
 * 
 * All chat providers (Gemini, Groq, OpenAI, Claude, DeepSeek, Local) must extend this class.
 * 
 * @module providers/chat/base-chat
 */

import { Runnable } from "../../core/runnable.js";

export class BaseChatProvider extends Runnable {
    constructor(config = {}) {
        super();
        this.apiKey = config.apiKey;
        this.model = config.model;
        this.temperature = config.temperature || 0.7;
        this.maxTokens = config.maxTokens || 2048;
        this._providerName = 'base';
    }

    /**
     * Get provider metadata
     */
    static getProviderInfo() {
        return {
            id: 'base',
            name: 'Base Provider',
            description: 'Abstract base class',
            website: '',
            apiKeyUrl: '',
            capabilities: ['chat'],
            supportsStreaming: false,
            requiresApiKey: true
        };
    }

    /**
     * Get available models for this provider
     * @returns {Array<{id: string, name: string, description: string, pricing: object, capabilities: string[]}>}
     */
    static getModels() {
        return [];
    }

    /**
     * Get pricing information
     * @returns {object} Pricing per 1M tokens
     */
    static getPricing() {
        return {
            input: 0,
            output: 0,
            currency: 'USD',
            unit: '1M tokens'
        };
    }

    /**
     * Validate API key format (basic check)
     * @param {string} apiKey 
     * @returns {boolean}
     */
    static validateApiKey(apiKey) {
        return typeof apiKey === 'string' && apiKey.length > 0;
    }

    /**
     * Main invocation method - sends messages and returns response
     * @param {string|object|Array} input - User message or conversation history
     * @param {object} config - Additional configuration (temperature, maxTokens, etc.)
     * @returns {Promise<{content: string, usage?: object}>}
     */
    async _call(input, config = {}) {
        // Normalize input to messages array
        const messages = this._normalizeInput(input);
        return await this._generate(messages, { ...this._getDefaultConfig(), ...config });
    }

    /**
     * Internal generation method - override this in subclasses
     * @param {Array<{role: string, content: string}>} messages 
     * @param {object} config 
     * @returns {Promise<{content: string, usage?: object}>}
     */
    async _generate(messages, config) {
        throw new Error(`${this.constructor.name} must implement _generate() method`);
    }

    /**
     * Stream responses token by token
     * @param {string|object|Array} input 
     * @param {object} config 
     * @yields {string} Token chunks
     */
    async *_stream(input, config = {}) {
        // Default implementation: yield full response
        const result = await this._call(input, config);
        yield result.content;
    }

    /**
     * Normalize various input formats to standard messages array
     * @param {string|object|Array} input 
     * @returns {Array<{role: string, content: string}>}
     */
    _normalizeInput(input) {
        // String input -> single user message
        if (typeof input === 'string') {
            return [{ role: 'user', content: input }];
        }

        // Object with query/input/content property
        if (typeof input === 'object' && !Array.isArray(input)) {
            const content = input.query || input.input || input.content || JSON.stringify(input);
            return [{ role: 'user', content }];
        }

        // Already an array of messages
        if (Array.isArray(input)) {
            return input.map(msg => ({
                role: msg.role || 'user',
                content: msg.content || (typeof msg === 'string' ? msg : JSON.stringify(msg))
            }));
        }

        return [{ role: 'user', content: String(input) }];
    }

    /**
     * Get default configuration
     */
    _getDefaultConfig() {
        return {
            temperature: this.temperature,
            maxTokens: this.maxTokens,
            model: this.model
        };
    }

    /**
     * Handle rate limiting with exponential backoff
     * @param {Function} fn - Function to execute
     * @param {number} maxRetries - Maximum retry attempts
     * @returns {Promise<any>}
     */
    async _withRetry(fn, maxRetries = 3) {
        let attempt = 0;

        while (attempt < maxRetries) {
            try {
                return await fn();
            } catch (error) {
                const isRateLimit = error.message?.includes('429') ||
                    error.message?.includes('Too Many Requests') ||
                    error.message?.includes('rate limit');

                if (isRateLimit && attempt < maxRetries - 1) {
                    attempt++;
                    const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
                    console.warn(`[${this._providerName}] Rate limit. Retry ${attempt}/${maxRetries} in ${(delay / 1000).toFixed(1)}s...`);
                    await new Promise(r => setTimeout(r, delay));
                    continue;
                }

                throw error;
            }
        }
    }

    /**
     * Format error message for user display
     * @param {Error} error 
     * @returns {string}
     */
    _formatError(error) {
        if (error.message?.includes('429')) {
            return `Rate limit exceeded. Please try again in a moment.`;
        }
        if (error.message?.includes('401') || error.message?.includes('403')) {
            return `Authentication failed. Please check your API key in Settings.`;
        }
        if (error.message?.includes('404')) {
            return `Model not found. Please select a different model.`;
        }
        return `Error: ${error.message}`;
    }
}

export default BaseChatProvider;
