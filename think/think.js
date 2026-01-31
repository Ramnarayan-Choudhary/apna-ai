import { getLlama, LlamaChatSession } from "node-llama-cpp";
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
    systemPrompt: `You are an expert logical reasoner.
    Analyze the problem step by step.
    Think properly before providing the answer.
    validate the answer and also provide reason for the correct answer.
    Return the answer as a single number at the end.`
});

const prompt = `My family reunion is this week.
Attendees:
- My mother and father (married)
- My twin brother and his wife and 2 kids
- Me (single)
- My aunt (single) and her 1 kid
- My grandma (widowed)
- My uncle (married)

How many people are attending?`;

console.log('Thinking about:', prompt);
process.stdout.write("Answer: ");

const a1 = await session.prompt(prompt, {
    onToken: (chunk) => {
        process.stdout.write(model.detokenize(chunk));
    }
});
console.log("\n");

await session.dispose();
await context.dispose();
await model.dispose();
await llama.dispose();
