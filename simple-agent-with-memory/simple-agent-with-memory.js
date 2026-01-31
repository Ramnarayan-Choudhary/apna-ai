import { defineChatSessionFunction, getLlama, LlamaChatSession } from "node-llama-cpp";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import { MemoryManager } from "./memory-manager.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(__dirname, "..", "models");

function findModelFile(dir) {
    if (!fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir);
    return files.find(file => file.endsWith('.gguf'));
}

const modelFileName = findModelFile(modelDir);
if (!modelFileName) {
    console.error("No GGUF model found.");
    process.exit(1);
}

const llama = await getLlama();
const model = await llama.loadModel({
    modelPath: path.join(modelDir, modelFileName)
});

const context = await model.createContext();

// Memory Setup
const memoryManager = new MemoryManager('./agent-memory.json');
const memorySummary = await memoryManager.getMemorySummary();

const systemPrompt = `You are a helper with long-term memory.
Use 'saveMemory' to store facts about the user.
Existing Memory:
${memorySummary}`;

const session = new LlamaChatSession({
    contextSequence: context.getSequence(),
    systemPrompt
});

const saveMemory = defineChatSessionFunction({
    description: "Save fact or preference to memory",
    params: {
        type: "object",
        properties: {
            type: { type: "string", enum: ["fact", "preference"] },
            key: { type: "string" },
            value: { type: "string" }
        },
        required: ["type", "key", "value"]
    },
    async handler({ type, key, value }) {
        await memoryManager.addMemory({ type, key, value });
        return `Saved ${key}=${value}`;
    }
});

const functions = { saveMemory };

const prompt = "My name is Logan and I like coding.";
console.log("User: " + prompt);
const a1 = await session.prompt(prompt, { functions });
console.log("AI: " + a1);

await session.dispose();
await context.dispose();
await model.dispose();
await llama.dispose();
