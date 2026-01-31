import { getLlama, LlamaChatSession } from "node-llama-cpp";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(__dirname, "..", "models");

// Function to find the first .gguf file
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
    systemPrompt: `You are a professional translator. Translate the following text into German.
    Maintain the technical precision and tone.
    Output ONLY the translation, no extra text.`
});

const q1 = `We address the long-horizon gap in large language model (LLM) agents by enabling them to sustain coherent strategies in adversarial, stochastic environments.`;

console.log('Translation started...');
console.log('Original:', q1);
process.stdout.write("Translation: ");

const a1 = await session.prompt(q1, {
    onToken: (chunk) => {
        process.stdout.write(model.detokenize(chunk));
    }
});
console.log("\n");

await session.dispose();
await context.dispose();
await model.dispose();
await llama.dispose();
