import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { LlamaCppLLM } from "../../src/llm/llama-cpp.js";
import { LlamaCppEmbeddings } from "../../src/embeddings/llama-cpp-embeddings.js";
import { MemoryVectorStore } from "../../src/vector-store/memory-store.js";
import { PromptTemplate } from "../../src/prompts/prompt-template.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(__dirname, "..", "..", "models");

function findModelFile(dir) {
    if (!fs.existsSync(dir)) return null;
    return fs.readdirSync(dir).find(file => file.endsWith('.gguf'));
}

async function main() {
    // 1. Setup Models (Assuming same model for both for simplicity/test)
    // Ideally: LLM = Qwen, Embeddings = Nomic/MiniLM
    const modelPath = path.join(modelDir, findModelFile(modelDir));

    console.log("--- Testing RAG Agent ---");
    console.log(`Using Model: ${path.basename(modelPath)}`);

    const llm = new LlamaCppLLM({ modelPath });
    const embeddings = new LlamaCppEmbeddings({ modelPath });
    const vectorStore = new MemoryVectorStore(embeddings);

    // 2. Index Knowledge Base
    console.log("\n[RAG] Indexing Knowledge...");
    const documents = [
        { content: "Antigravity is a secret project by Google DeepMind." },
        { content: "The capital of France is Paris." },
        { content: "Node.js is a JavaScript runtime built on Chrome's V8 engine." },
        { content: "AI Agents are systems that can reason and use tools." }
    ];
    await vectorStore.addDocuments(documents);

    // 3. Define the Agent Logic
    const query = "What is Antigravity?";
    console.log(`\n[RAG] Query: "${query}"`);

    // A. Retrieve
    console.log("[RAG] Retrieving context...");
    const results = await vectorStore.similaritySearch(query, 1);
    const context = results.map(r => r.content).join("\n");
    console.log(`[RAG] Found context: "${context}"`);

    // B. Augment
    const prompt = new PromptTemplate(
        "Context: {context}\n\nQuestion: {questions}\n\nAnswer the question using ONLY the context provided."
    );

    // C. Generate
    console.log("[RAG] Generating answer...");
    const chain = prompt.pipe(llm);
    const answer = await chain.invoke({
        context: context,
        questions: query
    });

    console.log("\n--- Final Answer ---");
    console.log(answer.content);
}

main();
