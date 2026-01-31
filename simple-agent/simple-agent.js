import { defineChatSessionFunction, getLlama, LlamaChatSession } from "node-llama-cpp";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(__dirname, "..", "models");

function findModelFile(dir) {
    if (!fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir);
    return files.find(file => file.endsWith('.gguf'));
}

const modelFileName = findModelFile(modelDir);
if (!modelFileName) {
    console.error("No GGUF model found in ./models.");
    process.exit(1);
}

const llama = await getLlama();
const model = await llama.loadModel({
    modelPath: path.join(modelDir, modelFileName)
});

const context = await model.createContext();
const session = new LlamaChatSession({
    contextSequence: context.getSequence(),
    systemPrompt: `You are a helpful assistant.
    If the user asks for the time, use the provided tool.`
});

// Define the tool
const getCurrentTime = defineChatSessionFunction({
    description: "Get the current time",
    params: {
        type: "object",
        properties: {}
    },
    async handler() {
        const time = new Date().toLocaleTimeString();
        console.log("  (Tool 'getCurrentTime' called: returning " + time + ")");
        return time;
    }
});

const functions = { getCurrentTime };

const prompt = "What time is it right now?";
console.log("User: " + prompt);

const a1 = await session.prompt(prompt, { functions });
console.log("AI: " + a1);

await session.dispose();
await context.dispose();
await model.dispose();
await llama.dispose();
