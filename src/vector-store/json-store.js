import fs from "fs";
import path from "path";
import { MemoryVectorStore } from "./memory-store.js";

export class JSONVectorStore extends MemoryVectorStore {
    constructor(embeddings, storagePath) {
        super(embeddings);
        this.storagePath = storagePath;
        this.load();
    }

    async addDocuments(documents) {
        await super.addDocuments(documents);
        this.save();
    }

    save() {
        try {
            const data = JSON.stringify(this.vectors, null, 2);
            fs.writeFileSync(this.storagePath, data);
            console.log(`[VectorStore] Saved ${this.vectors.length} vectors to ${path.basename(this.storagePath)}`);
        } catch (err) {
            console.error(`[VectorStore] Failed to save: ${err.message}`);
        }
    }

    load() {
        if (fs.existsSync(this.storagePath)) {
            try {
                const data = fs.readFileSync(this.storagePath, "utf-8");
                this.vectors = JSON.parse(data);
                console.log(`[VectorStore] Loaded ${this.vectors.length} vectors from ${path.basename(this.storagePath)}`);
            } catch (err) {
                console.error(`[VectorStore] Failed to load: ${err.message}`);
            }
        }
    }
}
