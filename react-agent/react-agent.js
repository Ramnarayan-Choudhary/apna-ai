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
    console.error("No GGUF model found.");
    process.exit(1);
}

const llama = await getLlama();
const model = await llama.loadModel({
    modelPath: path.join(modelDir, modelFileName)
});

const context = await model.createContext();

const systemPrompt = `You are a ReAct agent.
use the available tool wisely.
Use the following format:
Thought: ...
Action: toolName(arg)
Observation: ...
Thought: ...
Answer: ...

Available Tools:
- add(a, b)
- multiply(a, b)
`;

const session = new LlamaChatSession({
    contextSequence: context.getSequence(),
    systemPrompt
});

const add = defineChatSessionFunction({
    description: "Add two numbers",
    params: {
        type: "object",
        properties: {
            a: { type: "number" },
            b: { type: "number" }
        },
        required: ["a", "b"]
    },
    async handler({ a, b }) {
        const res = a + b;
        console.log(`  [Tool] add(${a}, ${b}) -> ${res}`);
        return res.toString();
    }
});

const multiply = defineChatSessionFunction({
    description: "Multiply two numbers",
    params: {
        type: "object",
        properties: {
            a: { type: "number" },
            b: { type: "number" }
        },
        required: ["a", "b"]
    },
    async handler({ a, b }) {
        const res = a * b;
        console.log(`  [Tool] multiply(${a}, ${b}) -> ${res}`);
        return res.toString();
    }
});

const functions = { add, multiply };

const prompt = "What is (5 + 3) * 2?";
console.log("User: " + prompt);

// Simple loop for ReAct (simplified for demonstration)
// Note: Real ReAct implementation usually requires parsing "Action:" outputs manually
// OR using the function calling capabilities of the model naturally.
// Here we rely on the model calling functions via node-llama-cpp's support.

const a1 = await session.prompt(prompt, {
    functions,
    onToken: (chunk) => process.stdout.write(model.detokenize(chunk))
});
console.log("\n\nFinal Response: " + a1);

await session.dispose();
await context.dispose();
await model.dispose();
await llama.dispose();
