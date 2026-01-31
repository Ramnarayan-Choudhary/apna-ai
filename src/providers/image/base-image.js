/**
 * Base Image Provider - Abstract interface for all image generation providers
 * 
 * All image providers (Ideogram, Stability AI, DALL-E, etc.) must extend this class.
 * 
 * @module providers/image/base-image
 */

import { Runnable } from "../../core/runnable.js";

export class BaseImageProvider extends Runnable {
    constructor(config = {}) {
        super();
        this.apiKey = config.apiKey;
        this.model = config.model;
        this.defaultSize = config.defaultSize || '1024x1024';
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
            capabilities: ['text-to-image'],
            requiresApiKey: true
        };
    }

    /**
     * Get available models for this provider
     * @returns {Array<{id: string, name: string, description: string, pricing: object}>}
     */
    static getModels() {
        return [];
    }

    /**
     * Get pricing information
     * @returns {object} Pricing per image
     */
    static getPricing() {
        return {
            perImage: 0,
            currency: 'USD'
        };
    }

    /**
     * Get available aspect ratios/sizes
     * @returns {Array<{id: string, name: string, width: number, height: number}>}
     */
    static getSizes() {
        return [
            { id: '1024x1024', name: 'Square (1:1)', width: 1024, height: 1024 },
            { id: '1792x1024', name: 'Landscape (16:9)', width: 1792, height: 1024 },
            { id: '1024x1792', name: 'Portrait (9:16)', width: 1024, height: 1792 }
        ];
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
     * Main invocation method - generates image from prompt
     * @param {string|object} input - Text prompt or options object
     * @param {object} config - Additional configuration
     * @returns {Promise<{imageUrl: string, revisedPrompt?: string, metadata?: object}>}
     */
    async _call(input, config = {}) {
        const prompt = typeof input === 'string' ? input : (input.prompt || input.query || input.content);
        const options = typeof input === 'object' ? { ...input, ...config } : config;

        return await this.generate(prompt, options);
    }

    /**
     * Generate image from prompt
     * @param {string} prompt - Text description of desired image
     * @param {object} options - Generation options (size, style, etc.)
     * @returns {Promise<{imageUrl: string, revisedPrompt?: string, metadata?: object}>}
     */
    async generate(prompt, options = {}) {
        throw new Error(`${this.constructor.name} must implement generate() method`);
    }

    /**
     * Edit/modify an existing image
     * @param {string} imageUrl - URL or base64 of source image
     * @param {string} prompt - Edit instructions
     * @param {object} options - Edit options
     * @returns {Promise<{imageUrl: string}>}
     */
    async edit(imageUrl, prompt, options = {}) {
        throw new Error(`${this.constructor.name} does not support image editing`);
    }

    /**
     * Upscale an image
     * @param {string} imageUrl - URL or base64 of source image
     * @param {number} scale - Scale factor
     * @returns {Promise<{imageUrl: string}>}
     */
    async upscale(imageUrl, scale = 2) {
        throw new Error(`${this.constructor.name} does not support upscaling`);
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
        if (error.message?.includes('content policy') || error.message?.includes('safety')) {
            return `Your prompt was rejected by content policy. Please try a different description.`;
        }
        return `Image generation failed: ${error.message}`;
    }
}

export default BaseImageProvider;
