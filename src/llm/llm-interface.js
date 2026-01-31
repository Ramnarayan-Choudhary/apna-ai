/**
 * Base Class for all LLM Providers.
 * Ensures consistent behavior between Local (Llama) and Cloud (Gemini/Groq) models.
 */
export class LLMInterface {
    constructor(config = {}) {
        this.config = config;
    }

    /**
     * Main generation method.
     * @param {string|object} input - User prompt or message object
     * @returns {Promise<{content: string}>}
     */
    async invoke(input) {
        throw new Error("Method 'invoke' must be implemented.");
    }

    /**
     * Stream generation (optional but recommended).
     * @param {string|object} input 
     * @returns {AsyncGenerator<string>}
     */
    async *stream(input) {
        throw new Error("Method 'stream' must be implemented.");
    }
}
