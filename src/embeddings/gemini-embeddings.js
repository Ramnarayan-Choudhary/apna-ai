
import { GoogleGenerativeAI } from "@google/generative-ai";

export class GeminiEmbeddings {
    constructor(config = {}) {
        this.apiKey = config.apiKey || process.env.GEMINI_API_KEY;
        if (!this.apiKey) {
            throw new Error("GeminiEmbeddings requires config.apiKey or GEMINI_API_KEY env var");
        }
        this.genAI = new GoogleGenerativeAI(this.apiKey);
        // text-embedding-004 is the current standard for Gemini embeddings
        this.model = this.genAI.getGenerativeModel({ model: "text-embedding-004" });
    }

    async embedQuery(text) {
        try {
            const result = await this.model.embedContent(text);
            return result.embedding.values;
        } catch (error) {
            console.error("Gemini EmbedQuery Error:", error);
            throw error;
        }
    }

    async embedDocuments(documents) {
        try {
            // Batch embedding logic could go here, but for simplicity/reliability
            // with rate limits, we'll map serially or in small parallel batches.
            // Google's API might support batchEmbedContents, but sticking to simple start.

            const embeddings = [];
            for (const doc of documents) {
                const result = await this.model.embedContent(doc);
                embeddings.push(result.embedding.values);
                // Tiny sleep to be nice to rate limits
                await new Promise(r => setTimeout(r, 100));
            }
            return embeddings;
        } catch (error) {
            console.error("Gemini EmbedDocuments Error:", error);
            throw error;
        }
    }
}
