import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { LlamaCppEmbeddings } from "../../src/embeddings/llama-cpp-embeddings.js";
import { JSONVectorStore } from "../../src/vector-store/json-store.js";
import { walkDir } from "../../src/utils/file-walker.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..", ".."); // my-ai-agents root
const modelDir = path.join(rootDir, "models");
const vectorDbPath = path.join(__dirname, "vectors.json");

function findModelFile(dir) {
    if (!fs.existsSync(dir)) return null;
    return fs.readdirSync(dir).find(file => file.endsWith('.gguf'));
}

async function run() {
    console.log("--- Codebase Ingestion ---");

    const modelPath = path.join(modelDir, findModelFile(modelDir));
    const embeddings = new LlamaCppEmbeddings({ modelPath });
    const vectorStore = new JSONVectorStore(embeddings, vectorDbPath);

    // 1. Identify Files
    // We only want to index src/, examples/, and maybe docs
    const srcFiles = walkDir(path.join(rootDir, "src"), ['.js']);
    const exampleFiles = walkDir(path.join(rootDir, "examples"), ['.js']);
    // Note: We might want to avoid indexing THIS ingestion script to avoid recursion confusion, but it's fine.

    const allFiles = [...srcFiles, ...exampleFiles];
    console.log(`Found ${allFiles.length} files to index.`);

    const documents = [];

    // 2. Read & Chunk Files
    for (const filePath of allFiles) {
        const content = fs.readFileSync(filePath, 'utf-8');
        const relativePath = path.relative(rootDir, filePath);

        // Simple chunking strategy: File level for small files, simplistic splitting for larger ones?
        // For now, let's treat the whole file as one chunk unless it's huge.
        // If it's huge, LLM context window might suffer. 
        // Let's truncate or split if needed. The local model has ~2k-4k context.
        // Let's do a naive split by 1000 chars overlap 100.

        const chunks = splitText(content, 1000, 100);

        chunks.forEach((chunk, index) => {
            documents.push({
                content: `File: ${relativePath}\nSnippet ${index + 1}:\n${chunk}`,
                metadata: {
                    source: relativePath,
                    type: 'code',
                    chunkIndex: index
                }
            });
        });
    }

    console.log(`Generated ${documents.length} chunks.`);

    // 3. Embed & Save
    // This might take a while locally.
    console.log("Embedding documents... (This may take time)");
    await vectorStore.addDocuments(documents);

    console.log("Ingestion Complete. Codebase is indexed.");
}

function splitText(text, chunkSize, overlap) {
    const chunks = [];
    let start = 0;
    while (start < text.length) {
        const end = Math.min(start + chunkSize, text.length);
        chunks.push(text.slice(start, end));
        start += chunkSize - overlap;
    }
    return chunks;
}

run();
