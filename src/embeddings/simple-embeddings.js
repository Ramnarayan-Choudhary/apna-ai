import { Runnable } from "../core/runnable.js";

/**
 * SimpleEmbeddings - Deterministic Bag-of-Words embedding for testing.
 * Creates a pseudo-vector based on character codes and word presence.
 * Not semantic, but good for "keyword matching" verification.
 */
export class SimpleEmbeddings extends Runnable {
    constructor() {
        super();
        this.dimension = 100;
    }

    async embedQuery(text) {
        const vector = new Array(this.dimension).fill(0);
        const words = text.toLowerCase().split(/\W+/).filter(w => w.length > 0);

        for (const word of words) {
            // Simple hash to map word to index 0-99
            let hash = 0;
            for (let i = 0; i < word.length; i++) {
                hash = ((hash << 5) - hash) + word.charCodeAt(i);
                hash |= 0;
            }
            const index = Math.abs(hash) % this.dimension;
            vector[index] += 1;
        }

        // Normalize (to make cosine similarity work better)
        let norm = 0;
        for (let v of vector) norm += v * v;
        if (norm > 0) {
            norm = Math.sqrt(norm);
            for (let i = 0; i < this.dimension; i++) vector[i] /= norm;
        }

        return vector;
    }

    async embedDocuments(texts) {
        return Promise.all(texts.map(t => this.embedQuery(t)));
    }
}
