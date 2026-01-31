import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { SimpleEmbeddings } from "../../src/embeddings/simple-embeddings.js";
import { MemoryVectorStore } from "../../src/vector-store/memory-store.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
    console.log("--- Testing Vector Store (Deterministic) ---");
    const embeddings = new SimpleEmbeddings();
    const store = new MemoryVectorStore(embeddings);

    // 1. Add Documents
    console.log("Adding documents...");
    await store.addDocuments([
        { content: "Apples are red and sweet fruits." },
        { content: "Bananas are yellow fruits rich in potassium." },
        { content: "Cats are independent pets that meow." }
    ]);

    // 2. Search
    const query = "Tell me about fruit";
    console.log(`\nQuery: "${query}"`);
    console.log("Searching...");

    const results = await store.similaritySearch(query, 2);

    console.log("\nResults:");
    results.forEach((doc, i) => {
        console.log(`${i + 1}. [Score: ${doc.score.toFixed(4)}] ${doc.content}`);
    });

    // Verification check: Fruit docs should be top 2
    if (results[0].content.includes("Apples") || results[0].content.includes("Bananas")) {
        console.log("\nSUCCESS: Retrieved relevant documents.");
    } else {
        console.error("\nFAILURE: Search relevance poor.");
    }
}

main();
