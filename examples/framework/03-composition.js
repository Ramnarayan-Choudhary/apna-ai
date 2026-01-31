import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { LlamaCppLLM } from "../../src/llm/llama-cpp.js";
import { PromptTemplate } from "../../src/prompts/prompt-template.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(__dirname, "..", "..", "models");

function findModelFile(dir) {
    if (!fs.existsSync(dir)) return null;
    return fs.readdirSync(dir).find(file => file.endsWith('.gguf'));
}

async function main() {
    const modelFileName = findModelFile(modelDir);
    const modelPath = path.join(modelDir, modelFileName);

    // 1. Build the Components
    const model = new LlamaCppLLM({ modelPath });
    const prompt = new PromptTemplate("You are a funny assistant. Tell me a joke about {topic}.");

    // 2. Compose them (The Chain)
    // Input -> PromptTemplate -> LLM -> Output
    const chain = prompt.pipe(model);

    console.log("--- Testing Composition (Chain) ---");
    console.log("Chain: PromptTemplate -> LlamaCppLLM");

    // 3. Run the Chain
    console.log("\nInvoking chain with { topic: 'Coding' }...");
    const response = await chain.invoke({ topic: "Coding" });

    console.log("\nResponse:", response.content);

    await model.dispose();
}

main();
