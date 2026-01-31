import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { LlamaCppLLM } from "../../src/llm/llama-cpp.js";
import { Tool } from "../../src/core/tool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(__dirname, "..", "..", "models");

function findModelFile(dir) {
    if (!fs.existsSync(dir)) return null;
    return fs.readdirSync(dir).find(file => file.endsWith('.gguf'));
}

class CalculatorTool extends Tool {
    constructor() {
        super({
            name: "calculator",
            description: "Useful for adding two numbers together",
            schema: {
                type: "object",
                properties: {
                    a: { type: "number" },
                    b: { type: "number" }
                },
                required: ["a", "b"]
            },
            func: async ({ a, b }) => {
                console.log(`Tool Execution: ${a} + ${b} = ${a + b}`);
                return a + b;
            }
        });
    }
}

async function main() {
    const modelFileName = findModelFile(modelDir);
    const modelPath = path.join(modelDir, modelFileName);

    const model = new LlamaCppLLM({ modelPath });
    const calculator = new CalculatorTool();

    console.log("--- Testing Agency (Tools) ---");
    console.log("User: What is 5 + 3?");

    // Pass the tool to the LLM invocation
    const input = "What is 5 + 3?";
    const response = await model.invoke(input, {
        tools: [calculator]
    });

    console.log("\nFinal Response:", response.content);
}

main();
