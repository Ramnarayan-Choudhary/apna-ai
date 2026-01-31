import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export class MemoryManager {
    constructor(memoryFileName = './memory.json') {
        this.memoryFilePath = path.resolve(__dirname, memoryFileName);
    }

    async loadMemories() {
        try {
            const data = await fs.readFile(this.memoryFilePath, 'utf-8');
            const json = JSON.parse(data);
            if (!Array.isArray(json.memories)) json.memories = [];
            return json;
        } catch {
            return { memories: [] };
        }
    }

    async saveMemories(memories) {
        await fs.writeFile(this.memoryFilePath, JSON.stringify(memories, null, 2));
    }

    async addMemory({ type, key, value }) {
        const data = await this.loadMemories();
        const normKey = key.trim().toLowerCase();

        // Find existing
        const existingIndex = data.memories.findIndex(
            m => m.type === type && m.key.toLowerCase() === normKey
        );

        if (existingIndex >= 0) {
            data.memories[existingIndex].value = value;
            data.memories[existingIndex].timestamp = new Date().toISOString();
            console.log(`Updated memory: ${key} -> ${value}`);
        } else {
            data.memories.push({
                type,
                key,
                value,
                timestamp: new Date().toISOString()
            });
            console.log(`Added memory: ${key} = ${value}`);
        }

        await this.saveMemories(data);
    }

    async getMemorySummary() {
        const data = await this.loadMemories();
        let summary = "\n=== LONG-TERM MEMORY ===\n";

        const facts = data.memories.filter(m => m.type === 'fact');
        if (facts.length > 0) {
            summary += "\nKnown Facts:\n";
            facts.forEach(f => summary += `- ${f.key}: ${f.value}\n`);
        }

        const prefs = data.memories.filter(m => m.type === 'preference');
        if (prefs.length > 0) {
            summary += "\nPreferences:\n";
            prefs.forEach(p => summary += `- ${p.key}: ${p.value}\n`);
        }

        return summary;
    }
}
