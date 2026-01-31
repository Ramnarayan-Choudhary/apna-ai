import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { LlamaCppLLM } from "../../src/llm/llama-cpp.js";
import { StateGraph, END } from "../../src/graph/graph.js";
import { Runnable } from "../../src/core/runnable.js";
import { PromptTemplate } from "../../src/prompts/prompt-template.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(__dirname, "..", "..", "models");

function findModelFile(dir) {
    if (!fs.existsSync(dir)) return null;
    return fs.readdirSync(dir).find(file => file.endsWith('.gguf'));
}

const modelPath = path.join(modelDir, findModelFile(modelDir));
const llm = new LlamaCppLLM({ modelPath });

// --- Nodes ---

class ResearcherNode extends Runnable {
    async _call(state) {
        console.log("\n[Researcher] Working...");
        // OPTIMIZED: Ask for something very short to speed up testing
        const prompt = new PromptTemplate(
            state.critique
                ? "Rewrite this sentence to be shorter: {draft}"
                : "Write ONE short sentence about {topic}."
        );

        const chain = prompt.pipe(llm);
        const result = await chain.invoke({
            topic: state.topic,
            critique: state.critique,
            draft: state.draft
        });

        return { draft: result.content };
    }
}

class ReviewerNode extends Runnable {
    async _call(state) {
        console.log("\n[Reviewer] Reviewing...");
        // OPTIMIZED: Simple length check logic
        const prompt = new PromptTemplate(
            "Check this sentence: '{draft}'. If it is less than 10 words, say 'APPROVE'. If it is too long, say 'REJECT'."
        );

        const chain = prompt.pipe(llm);
        const result = await chain.invoke({ draft: state.draft });

        return { critique: result.content };
    }
}

// --- Conditional Logic ---

function shouldContinue(state) {
    const lastMessage = state.critique;
    if (lastMessage && lastMessage.includes("APPROVE")) {
        console.log("\n[Logic] APPROVED. Finishing.");
        return END;
    }
    console.log("\n[Logic] REJECTED. Looping back.");
    return "researcher";
}

async function main() {
    const workflow = new StateGraph({
        channels: {
            topic: null,
            draft: null,
            critique: null
        }
    })
        .addNode("researcher", new ResearcherNode())
        .addNode("reviewer", new ReviewerNode())
        .addEdge("researcher", "reviewer")
        .addEdge("reviewer", shouldContinue)
        .setEntryPoint("researcher");

    const app = workflow.compile();

    console.log("--- Testing Multi-Agent System (Fast Mode) ---");
    console.log("Topic: The Moon");

    const finalState = await app.invoke({ topic: "The Moon" });

    console.log("\n--- Final Draft ---");
    console.log(finalState.draft);
}

main();
