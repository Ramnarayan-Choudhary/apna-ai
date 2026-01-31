/**
 * Stability AI Image Provider - Stable Diffusion models
 * 
 * Stability AI offers high-quality Stable Diffusion models via API.
 * Great for photorealistic and artistic images.
 * 
 * @see https://platform.stability.ai/docs/api-reference
 * @module providers/image/stability-image
 */

import { BaseImageProvider } from "./base-image.js";

export class StabilityImageProvider extends BaseImageProvider {
    constructor(config = {}) {
        super(config);
        this._providerName = 'Stability AI';
        this.apiKey = config.apiKey || process.env.STABILITY_API_KEY;
        this.model = config.model || 'sd3.5-large';
        this.baseUrl = 'https://api.stability.ai/v2beta/stable-image/generate';

        if (!this.apiKey) {
            console.warn('[Stability] No API key provided. Get one at platform.stability.ai');
        }
    }

    static getProviderInfo() {
        return {
            id: 'stability',
            name: 'Stability AI',
            description: 'Stable Diffusion models for photorealistic images',
            website: 'https://stability.ai',
            apiKeyUrl: 'https://platform.stability.ai/account/keys',
            capabilities: ['text-to-image', 'image-to-image', 'upscaling'],
            requiresApiKey: true,
            badges: ['📷 Photorealistic', '🎨 Artistic']
        };
    }

    static getModels() {
        return [
            {
                id: 'sd3.5-large',
                name: 'Stable Diffusion 3.5 Large',
                description: 'Highest quality, best for detailed images',
                pricing: { perImage: 0.065 }
            },
            {
                id: 'sd3.5-medium',
                name: 'Stable Diffusion 3.5 Medium',
                description: 'Good balance of quality and speed',
                pricing: { perImage: 0.035 }
            },
            {
                id: 'sd3.5-large-turbo',
                name: 'SD 3.5 Large Turbo',
                description: 'Fast generation, slightly lower quality',
                pricing: { perImage: 0.04 }
            },
            {
                id: 'ultra',
                name: 'Stable Image Ultra',
                description: 'Premium quality, best for professional use',
                pricing: { perImage: 0.08 }
            }
        ];
    }

    static getSizes() {
        return [
            { id: '1024x1024', name: 'Square (1:1)', width: 1024, height: 1024 },
            { id: '1152x896', name: 'Landscape (4:3)', width: 1152, height: 896 },
            { id: '896x1152', name: 'Portrait (3:4)', width: 896, height: 1152 },
            { id: '1344x768', name: 'Widescreen (16:9)', width: 1344, height: 768 },
            { id: '768x1344', name: 'Tall (9:16)', width: 768, height: 1344 }
        ];
    }

    static getPricing() {
        return {
            perImage: 0.065,
            currency: 'USD',
            freeTier: '25 credits on signup'
        };
    }

    static validateApiKey(apiKey) {
        return typeof apiKey === 'string' && apiKey.startsWith('sk-');
    }

    async generate(prompt, options = {}) {
        if (!this.apiKey) {
            throw new Error('Stability API key not configured. Please add it in Settings.');
        }

        // Determine endpoint based on model
        const model = options.model || this.model;
        let endpoint = `${this.baseUrl}/sd3`;

        if (model === 'ultra') {
            endpoint = `${this.baseUrl}/ultra`;
        } else if (model.includes('core')) {
            endpoint = `${this.baseUrl}/core`;
        }

        return await this._withRetry(async () => {
            // Stability uses multipart/form-data
            const formData = new FormData();
            formData.append('prompt', prompt);
            formData.append('model', model);
            formData.append('output_format', options.format || 'webp');
            formData.append('aspect_ratio', this._convertAspectRatio(options.aspectRatio));

            if (options.negativePrompt) {
                formData.append('negative_prompt', options.negativePrompt);
            }
            if (options.seed) {
                formData.append('seed', options.seed);
            }

            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Accept': 'image/*'
                },
                body: formData
            });

            if (!response.ok) {
                const error = await response.text();
                throw new Error(`Stability API Error (${response.status}): ${error}`);
            }

            // Response is the image binary
            const imageBlob = await response.blob();
            const base64 = await this._blobToBase64(imageBlob);

            return {
                imageUrl: `data:image/webp;base64,${base64}`,
                metadata: {
                    model: model,
                    seed: response.headers.get('seed'),
                    finishReason: response.headers.get('finish-reason'),
                    provider: 'stability'
                }
            };
        });
    }

    async upscale(imageUrl, scale = 2) {
        if (!this.apiKey) {
            throw new Error('Stability API key not configured.');
        }

        const formData = new FormData();

        // Convert URL to blob if needed
        if (imageUrl.startsWith('data:')) {
            const base64 = imageUrl.split(',')[1];
            const binary = atob(base64);
            const array = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                array[i] = binary.charCodeAt(i);
            }
            const blob = new Blob([array], { type: 'image/webp' });
            formData.append('image', blob, 'image.webp');
        } else {
            const response = await fetch(imageUrl);
            const blob = await response.blob();
            formData.append('image', blob, 'image.webp');
        }

        const endpoint = 'https://api.stability.ai/v2beta/stable-image/upscale/creative';

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.apiKey}`,
                'Accept': 'image/*'
            },
            body: formData
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Upscale failed: ${error}`);
        }

        const imageBlob = await response.blob();
        const base64 = await this._blobToBase64(imageBlob);

        return {
            imageUrl: `data:image/webp;base64,${base64}`,
            metadata: { provider: 'stability', operation: 'upscale' }
        };
    }

    _convertAspectRatio(ratio) {
        // Convert our format to Stability format
        const mapping = {
            'ASPECT_1_1': '1:1',
            'ASPECT_16_9': '16:9',
            'ASPECT_9_16': '9:16',
            'ASPECT_4_3': '4:3',
            'ASPECT_3_4': '3:4',
            '1024x1024': '1:1',
            '1344x768': '16:9',
            '768x1344': '9:16'
        };
        return mapping[ratio] || '1:1';
    }

    async _blobToBase64(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64 = reader.result.split(',')[1];
                resolve(base64);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    }
}

export default StabilityImageProvider;
