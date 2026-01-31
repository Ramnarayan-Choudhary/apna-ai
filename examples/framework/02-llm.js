import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { LlamaCppLLM } from "../../src/llm/llama-cpp.js";
import { HumanMessage } from "../../src/core/messages.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(__dirname, "..", "..", "models");

function findModelFile(dir) {
    if (!fs.existsSync(dir)) return null;
    return fs.readdirSync(dir).find(file => file.endsWith('.gguf'));
}

async function main() {
    const modelFileName = findModelFile(modelDir);
    if (!modelFileName) {
        console.error("No model found!");
        process.exit(1);
    }
    const modelPath = path.join(modelDir, modelFileName);

    // 1. Initialize our new Framework LLM
    const llm = new LlamaCppLLM({ modelPath });

    console.log("--- Testing LLM Wrapper ---");

    // 2. Invoke with a basic string
    console.log("Invoking with string 'Hello'...");
    const ans1 = await llm.invoke("Hello, who are you?");
    console.log("Response:", ans1.content);

    // 3. Invoke with a Message Object
    console.log("\nInvoking with HumanMessage...");
    const ans2 = await llm.invoke(new HumanMessage("What is 2+2?"));
    console.log("Response:", ans2.content);

    await llm.dispose();
}

main();
