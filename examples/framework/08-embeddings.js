import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { LlamaCppEmbeddings } from "../../src/embeddings/llama-cpp-embeddings.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(__dirname, "..", "..", "models");

function findModelFile(dir) {
    if (!fs.existsSync(dir)) return null;
    return fs.readdirSync(dir).find(file => file.endsWith('.gguf'));
}

async function main() {
    const modelPath = path.join(modelDir, findModelFile(modelDir));

    console.log("--- Testing Embeddings ---");
    console.log(`Model: ${path.basename(modelPath)}`);

    const epsilon = new LlamaCppEmbeddings({ modelPath });

    const text = "Hello world";
    console.log(`\nGenerating embedding for: "${text}"...`);

    // Timer
    const start = Date.now();
    const vector = await epsilon.embedQuery(text);
    const end = Date.now();

    console.log(`Dimension: ${vector.length}`);
    console.log(`First 5 values: [${vector.slice(0, 5).join(", ")}...]`);
    console.log(`Time taken: ${(end - start) / 1000}s`);

    if (vector.length > 0) {
        console.log("\nSUCCESS: Embedding generated.");
    } else {
        console.error("\nFAILURE: Empty vector.");
    }
}

main();
