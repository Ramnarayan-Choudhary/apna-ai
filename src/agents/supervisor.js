import { StateGraph, END } from "../graph/graph.js";
import { PromptTemplate } from "../prompts/prompt-template.js";

// Extended State for CRAG
// { input: string, context: string, answer: string, next: string, attempts: number }

export class SupervisorAgent {
    constructor(llm, vectorStore) {
        this.llm = llm;
        this.vectorStore = vectorStore;
        this.graph = this.buildGraph();
    }

    buildGraph() {
        // 1. Define State Channels
        const workflow = new StateGraph({
            channels: {
                input: { reducer: (a, b) => b, default: () => "" },  // Current Query
                context: { reducer: (a, b) => b, default: () => "" },
                answer: { reducer: (a, b) => b, default: () => "" },
                next: { reducer: (a, b) => b, default: () => "supervisor" },
                attempts: { reducer: (a, b) => b, default: () => 0 } // Track retries
            }
        });

        // --- NODES ---

        // Node 1: Supervisor (Router)
        workflow.addNode("supervisor", async (state) => {
            console.log(`-> [Supervisor] Routing: "${state.input}"`);

            // 1. Cheap Bypass: Greeting?
            if (state.input.match(/^(hi|hello|hey|greetings)/i)) {
                return { next: 'general_chat' };
            }

            // 2. Cheap Bypass: Obvious RAG? (project, resume, file, what is this, etc)
            // This saves a full LLM call
            if (state.input.match(/(resume|cv|project|file|document|pdf|what is this|who is|summarize)/i)) {
                console.log("-> [Supervisor] Fast-track to RAG.");
                return { next: 'rag_flow' };
            }

            // 3. LLM Router (Only for ambiguous queries)
            const prompt = new PromptTemplate(
                `You are a Router.
                Classify:
                1. 'rag_flow': Questions needing external context (uploads).
                2. 'general_chat': General questions (weather, math, chat).
                
                Query: {query}
                
                Return ONLY 'rag_flow' or 'general_chat'.`
            );
            const chain = prompt.pipe(this.llm);
            const result = await chain.invoke({ query: state.input });
            const route = result.content.trim().toLowerCase().includes('rag') ? 'rag_flow' : 'general_chat';

            console.log(`-> [Supervisor] Decision: ${route}`);
            return { next: route };
        });

        // Node 2: Retrieve (Fetch Docs)
        workflow.addNode("retrieve", async (state) => {
            console.log(`-> [Retrieve] Searching for: "${state.input}"`);
            const results = await this.vectorStore.similaritySearch(state.input, 3);
            const context = results.map(r => r.content).join("\n---\n");
            return { context, attempts: (state.attempts || 0) };
        });

        // Node 3: Grade Documents (Self-Correction) -> DISABLED to save quota
        workflow.addNode("grade_documents", async (state) => {
            console.log("-> [Grader] SKIPPING to save quota. Assuming relevance.");
            return { next: 'yes' };
        });

        // Node 4: Transform Query (Rewriter)
        workflow.addNode("transform_query", async (state) => {
            console.log("-> [Rewriter] Improving query...");
            const prompt = new PromptTemplate(
                `Rewriter.
                Original: {query}
                The docs were irrelevant. Write a BETTER query to find the answer.
                New Query:`
            );
            const chain = prompt.pipe(this.llm);
            const result = await chain.invoke({ query: state.input });
            const newQuery = result.content.trim();

            console.log(`-> [Rewriter] New Query: "${newQuery}"`);
            return { input: newQuery, attempts: (state.attempts || 0) + 1 };
        });

        // Node 5: Generate (Final Answer)
        workflow.addNode("generate", async (state) => {
            console.log("-> [Generate] Writing final answer...");
            const prompt = new PromptTemplate(
                `You are an Expert AI Assistant.
                Context:
                {context}
                
                Question: {query}
                
                Answer:`
            );
            const chain = prompt.pipe(this.llm);
            const ans = await chain.invoke({ context: state.context, query: state.input });
            return { answer: ans.content };
        });

        // Node 6: General Chat (Fallback)
        workflow.addNode("general_chat", async (state) => {
            console.log("-> [General Chat]...");
            const prompt = new PromptTemplate(`User: {query}\nAI:`);
            const chain = prompt.pipe(this.llm);
            const ans = await chain.invoke({ query: state.input });
            return { answer: ans.content };
        });


        // --- EDGES ---
        workflow.setEntryPoint("supervisor");

        // Supervisor Routing
        workflow.addConditionalEdges("supervisor", (state) => state.next, {
            "rag_flow": "retrieve",
            "general_chat": "general_chat"
        });

        // RAG Flow
        workflow.addEdge("retrieve", "grade_documents");

        // Conditional Grading Logic
        workflow.addConditionalEdges("grade_documents",
            (state) => {
                if (state.next === 'yes') return 'generate';
                if (state.attempts && state.attempts >= 1) { // Max 1 retry
                    console.log("-> [Grader] Max retries reached. Generating anyway.");
                    return 'generate';
                }
                return 'transform_query';
            },
            {
                "generate": "generate",
                "transform_query": "transform_query"
            }
        );

        // Loop back
        workflow.addEdge("transform_query", "retrieve");

        // End
        workflow.addEdge("generate", END);
        workflow.addEdge("general_chat", END);

        return workflow.compile();
    }

    async run(query) {
        const result = await this.graph.invoke({ input: query, attempts: 0 });
        return result;
    }
}
