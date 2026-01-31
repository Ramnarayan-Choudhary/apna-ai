import { getLlama, LlamaChatSession } from "node-llama-cpp";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(__dirname, "..", "models");

// Function to find the first .gguf file in the models directory
function findModelFile(dir) {
    if (!fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir);
    return files.find(file => file.endsWith('.gguf'));
}

const modelFileName = findModelFile(modelDir);

if (!modelFileName) {
    console.error("No GGUF model found in ./models. Please check the download.");
    process.exit(1);
}

const modelPath = path.join(modelDir, modelFileName);
console.log(`Loading model from: ${modelPath}`);

const llama = await getLlama();
const model = await llama.loadModel({
    modelPath: modelPath
});

const context = await model.createContext();
const session = new LlamaChatSession({
    contextSequence: context.getSequence(),
});

const prompt = "Hi there, tell me a short joke about AI.";
console.log("User: " + prompt);

process.stdout.write("AI: ");
const a1 = await session.prompt(prompt, {
    onToken: (chunk) => {
        const text = model.detokenize(chunk);
        console.log(`Token: [${chunk}] -> "${text.replace(/\n/g, "\\n")}"`);
        process.stdout.write(text);
    }
});
console.log("\n");
console.log("AI: " + a1);

await session.dispose();
await context.dispose();
await model.dispose();
await llama.dispose();
