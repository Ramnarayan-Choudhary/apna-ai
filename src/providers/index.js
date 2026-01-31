/**
 * Provider Factory - Unified access to all AI providers
 * 
 * This is the main entry point for getting providers.
 * Use this instead of directly importing individual provider classes.
 * 
 * @example
 * import { getProvider, getChatProvider, getImageProvider } from './providers/index.js';
 * 
 * // Get chat provider by name
 * const chatLLM = getChatProvider('groq', { apiKey: 'xxx', model: 'llama-3.3-70b-versatile' });
 * const response = await chatLLM.invoke("Hello!");
 * 
 * // Get image provider
 * const imageGen = getImageProvider('ideogram', { apiKey: 'xxx' });
 * const image = await imageGen.generate("A sunset over mountains");
 * 
 * @module providers/index
 */

// Chat Providers
import { BaseChatProvider } from './chat/base-chat.js';
import { GroqChatProvider } from './chat/groq-chat.js';
import { DeepSeekChatProvider } from './chat/deepseek-chat.js';
import { OpenAIChatProvider } from './chat/openai-chat.js';

// Image Providers  
import { BaseImageProvider } from './image/base-image.js';
import { IdeogramImageProvider } from './image/ideogram-image.js';
import { StabilityImageProvider } from './image/stability-image.js';

// Re-export base classes
export { BaseChatProvider } from './chat/base-chat.js';
export { BaseImageProvider } from './image/base-image.js';

/**
 * Registry of all available chat providers
 */
export const CHAT_PROVIDERS = {
    'groq': GroqChatProvider,
    'deepseek': DeepSeekChatProvider,
    'openai': OpenAIChatProvider,
    // 'gemini' is handled separately in existing code
    // 'claude': ClaudeChatProvider, // TODO
    // 'local': LocalChatProvider,  // TODO: wrap existing LlamaCpp
};

/**
 * Registry of all available image providers
 */
export const IMAGE_PROVIDERS = {
    'ideogram': IdeogramImageProvider,
    'stability': StabilityImageProvider,
    // 'dalle': DalleImageProvider, // TODO
    // 'gemini': GeminiImageProvider, // TODO
};

/**
 * Get a chat provider instance by name
 * @param {string} providerName - Provider ID (e.g., 'groq', 'deepseek', 'openai')
 * @param {object} config - Provider configuration (apiKey, model, etc.)
 * @returns {BaseChatProvider}
 */
export function getChatProvider(providerName, config = {}) {
    const ProviderClass = CHAT_PROVIDERS[providerName?.toLowerCase()];

    if (!ProviderClass) {
        throw new Error(`Unknown chat provider: "${providerName}". Available: ${Object.keys(CHAT_PROVIDERS).join(', ')}`);
    }

    return new ProviderClass(config);
}

/**
 * Get an image provider instance by name
 * @param {string} providerName - Provider ID (e.g., 'ideogram', 'stability', 'dalle')
 * @param {object} config - Provider configuration (apiKey, model, etc.)
 * @returns {BaseImageProvider}
 */
export function getImageProvider(providerName, config = {}) {
    const ProviderClass = IMAGE_PROVIDERS[providerName?.toLowerCase()];

    if (!ProviderClass) {
        throw new Error(`Unknown image provider: "${providerName}". Available: ${Object.keys(IMAGE_PROVIDERS).join(', ')}`);
    }

    return new ProviderClass(config);
}

/**
 * Get list of all available chat providers with their metadata
 * @returns {Array<object>}
 */
export function listChatProviders() {
    return Object.entries(CHAT_PROVIDERS).map(([id, ProviderClass]) => ({
        id,
        ...ProviderClass.getProviderInfo(),
        models: ProviderClass.getModels(),
        pricing: ProviderClass.getPricing()
    }));
}

/**
 * Get list of all available image providers with their metadata
 * @returns {Array<object>}
 */
export function listImageProviders() {
    return Object.entries(IMAGE_PROVIDERS).map(([id, ProviderClass]) => ({
        id,
        ...ProviderClass.getProviderInfo(),
        models: ProviderClass.getModels(),
        pricing: ProviderClass.getPricing()
    }));
}

/**
 * Get all providers for display in settings UI
 * @returns {object}
 */
export function getAllProviders() {
    return {
        chat: listChatProviders(),
        image: listImageProviders(),
        video: [] // TODO: Add when implemented
    };
}

/**
 * Validate an API key for a given provider
 * @param {string} providerType - 'chat' or 'image'
 * @param {string} providerName - Provider ID
 * @param {string} apiKey - API key to validate
 * @returns {boolean}
 */
export function validateProviderApiKey(providerType, providerName, apiKey) {
    const registry = providerType === 'chat' ? CHAT_PROVIDERS : IMAGE_PROVIDERS;
    const ProviderClass = registry[providerName?.toLowerCase()];

    if (!ProviderClass) return false;

    return ProviderClass.validateApiKey(apiKey);
}

export default {
    getChatProvider,
    getImageProvider,
    listChatProviders,
    listImageProviders,
    getAllProviders,
    validateProviderApiKey,
    CHAT_PROVIDERS,
    IMAGE_PROVIDERS
};
