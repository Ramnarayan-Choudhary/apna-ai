import { getLlama } from "node-llama-cpp";
import path from "path";
import { Runnable } from "../core/runnable.js";

export class LlamaCppEmbeddings extends Runnable {
    constructor({ modelPath }) {
        super();
        this.modelPath = modelPath;
    }

    async _getLlama() {
        return await getLlama();
    }

    async embedQuery(text) {
        const llama = await this._getLlama();

        // console.log("Loading model for embedding (stateless)...");
        const model = await llama.loadModel({
            modelPath: this.modelPath,
            embeddings: true
        });

        const context = await model.createEmbeddingContext();

        try {
            const result = await context.getEmbeddingFor(text);
            // node-llama-cpp v3 returns object with .vector
            return Array.from(result.vector);
        } finally {
            await context.dispose();
            await model.dispose();
        }
    }

    async embedDocuments(texts) {
        const llama = await this._getLlama();
        console.log(`[LlamaCpp] Loading model for batch embedding (${texts.length} chunks)...`);

        const model = await llama.loadModel({
            modelPath: this.modelPath,
            embeddings: true
        });

        const context = await model.createEmbeddingContext();
        const embeddings = [];

        try {
            for (let i = 0; i < texts.length; i++) {
                if (i % 500 === 0) console.log(`[LlamaCpp] Embedding chunk ${i + 1}/${texts.length}`);
                const result = await context.getEmbeddingFor(texts[i]);
                embeddings.push(Array.from(result.vector));
            }
            return embeddings;
        } catch (err) {
            console.error("[LlamaCpp] Batch embedding failed:", err);
            throw err;
        } finally {
            await context.dispose();
            await model.dispose();
            console.log("[LlamaCpp] Batch embedding finished & model disposed.");
        }
    }

    async _call(input) {
        if (typeof input === 'string') {
            return await this.embedQuery(input);
        }
        if (Array.isArray(input)) {
            return await this.embedDocuments(input);
        }
        throw new Error("Input must be string or array of strings");
    }
}
