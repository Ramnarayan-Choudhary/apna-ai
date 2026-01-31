/**
 * Ideogram Image Provider - High-quality image generation with excellent text rendering
 * 
 * Ideogram is known for generating images with accurate text and creative designs.
 * Offers a generous free tier (10 images/week).
 * 
 * @see https://developer.ideogram.ai/api-reference
 * @module providers/image/ideogram-image
 */

import { BaseImageProvider } from "./base-image.js";

export class IdeogramImageProvider extends BaseImageProvider {
    constructor(config = {}) {
        super(config);
        this._providerName = 'Ideogram';
        this.apiKey = config.apiKey || process.env.IDEOGRAM_API_KEY;
        this.model = config.model || 'V_3_TURBO';
        this.baseUrl = 'https://api.ideogram.ai/generate';

        if (!this.apiKey) {
            console.warn('[Ideogram] No API key provided. Get one at ideogram.ai');
        }
    }

    static getProviderInfo() {
        return {
            id: 'ideogram',
            name: 'Ideogram',
            description: 'High-quality images with excellent text rendering',
            website: 'https://ideogram.ai',
            apiKeyUrl: 'https://ideogram.ai/manage-api',
            capabilities: ['text-to-image', 'text-in-image'],
            requiresApiKey: true,
            badges: ['✅ Free Tier', '✨ Great Text', '🎨 Creative']
        };
    }

    static getModels() {
        return [
            {
                id: 'V_3_TURBO',
                name: 'Ideogram 3 Turbo',
                description: 'Fast generation, great for iteration',
                pricing: { perImage: 0.03 }
            },
            {
                id: 'V_3',
                name: 'Ideogram 3 Quality',
                description: 'Higher quality, more detail',
                pricing: { perImage: 0.09 }
            },
            {
                id: 'V_2_TURBO',
                name: 'Ideogram 2 Turbo',
                description: 'Previous generation, very fast',
                pricing: { perImage: 0.02 }
            }
        ];
    }

    static getSizes() {
        return [
            { id: 'ASPECT_1_1', name: 'Square (1:1)', width: 1024, height: 1024 },
            { id: 'ASPECT_16_9', name: 'Landscape (16:9)', width: 1344, height: 768 },
            { id: 'ASPECT_9_16', name: 'Portrait (9:16)', width: 768, height: 1344 },
            { id: 'ASPECT_4_3', name: 'Standard (4:3)', width: 1152, height: 896 },
            { id: 'ASPECT_3_4', name: 'Portrait (3:4)', width: 896, height: 1152 },
            { id: 'ASPECT_3_2', name: 'Photo (3:2)', width: 1216, height: 832 },
            { id: 'ASPECT_2_3', name: 'Portrait (2:3)', width: 832, height: 1216 }
        ];
    }

    static getPricing() {
        return {
            perImage: 0.03,
            currency: 'USD',
            freeTier: '10 images per week'
        };
    }

    static validateApiKey(apiKey) {
        return typeof apiKey === 'string' && apiKey.length > 20;
    }

    async generate(prompt, options = {}) {
        if (!this.apiKey) {
            throw new Error('Ideogram API key not configured. Please add it in Settings.');
        }

        return await this._withRetry(async () => {
            const response = await fetch(this.baseUrl, {
                method: 'POST',
                headers: {
                    'Api-Key': this.apiKey,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    image_request: {
                        prompt: prompt,
                        model: options.model || this.model,
                        aspect_ratio: options.aspectRatio || 'ASPECT_1_1',
                        magic_prompt_option: options.magicPrompt ?? 'AUTO',
                        style_type: options.style || 'AUTO'
                    }
                })
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`Ideogram API Error (${response.status}): ${error}`);
            }

            const data = await response.json();
            const image = data.data?.[0];

            if (!image) {
                throw new Error('No image returned from Ideogram');
            }

            return {
                imageUrl: image.url,
                revisedPrompt: image.prompt,
                metadata: {
                    model: options.model || this.model,
                    aspectRatio: options.aspectRatio || 'ASPECT_1_1',
                    seed: image.seed,
                    isImageSafe: image.is_image_safe,
                    provider: 'ideogram'
                }
            };
        });
    }
}

export default IdeogramImageProvider;
