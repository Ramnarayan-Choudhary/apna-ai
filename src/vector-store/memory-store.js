export class MemoryVectorStore {
    constructor(embeddings) {
        this.embeddings = embeddings; // Embeddings Model (Runnable)
        this.vectors = []; // { content: string, vector: number[], metadata: object }
    }

    async addDocuments(documents) {
        // documents: [{ content: "text", metadata: {} }]
        const texts = documents.map(d => d.content);
        const vectors = await this.embeddings.embedDocuments(texts);

        for (let i = 0; i < documents.length; i++) {
            this.vectors.push({
                content: documents[i].content,
                metadata: documents[i].metadata || {},
                vector: vectors[i]
            });
        }
        console.log(`[VectorStore] Added ${documents.length} documents.`);
    }

    async similaritySearch(query, k = 4) {
        const queryVector = await this.embeddings.embedQuery(query);

        // Calculate Cosine Similarity for all docs
        const scored = this.vectors.map(doc => ({
            ...doc,
            score: this.cosineSimilarity(queryVector, doc.vector)
        }));

        // Sort by score (descending)
        scored.sort((a, b) => b.score - a.score);

        return scored.slice(0, k);
    }

    cosineSimilarity(vecA, vecB) {
        let dotProduct = 0;
        let normA = 0;
        let normB = 0;
        for (let i = 0; i < vecA.length; i++) {
            dotProduct += vecA[i] * vecB[i];
            normA += vecA[i] * vecA[i];
            normB += vecB[i] * vecB[i];
        }
        return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
    }
}
