import { GoogleGenerativeAI } from "@google/generative-ai";
import { LLMInterface } from "./llm-interface.js";

export class GeminiLLM extends LLMInterface {
    constructor(config = {}) {
        super(config);
        this.apiKey = config.apiKey || process.env.GEMINI_API_KEY;
        if (!this.apiKey) {
            throw new Error("GeminiLLM requires config.apiKey or GEMINI_API_KEY env var");
        }
        this.genAI = new GoogleGenerativeAI(this.apiKey);
        this.modelName = config.modelName || "gemini-flash-latest";
        this.model = this.genAI.getGenerativeModel({ model: this.modelName });
    }

    async invoke(input) {
        let prompt = "";

        // Handle Object input (our framework uses { query: ... } or { input: ... })
        if (typeof input === 'object') {
            prompt = input.query || input.input || input.content || JSON.stringify(input);
        } else {
            prompt = input;
        }

        const maxRetries = 3;
        let attempt = 0;

        while (attempt < maxRetries) {
            try {
                const result = await this.model.generateContent(prompt);
                const response = await result.response;
                const text = response.text();

                return {
                    content: text
                };
            } catch (error) {
                const isRateLimit = error.message.includes('429') || error.message.includes('Too Many Requests') || error.message.includes('Quota exceeded');

                if (isRateLimit && attempt < maxRetries - 1) {
                    attempt++;
                    const delay = Math.pow(2, attempt) * 1000 + 1000; // 2s, 5s, 9s...
                    console.warn(`[GeminiLLM] Rate limit hit. Retrying in ${delay / 1000}s (Attempt ${attempt}/${maxRetries})...`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    continue;
                }

                console.error("Gemini API Error:", error);

                if (isRateLimit) {
                    return { content: `Error: Gemini API Quota Exceeded (429). Please try again later or switch models.` };
                }
                return { content: `Error: ${error.message}` };
            }
        }
    }
}
