import { getLlama, LlamaChatSession } from "node-llama-cpp";
import path from "path";
import { Runnable } from "../core/runnable.js";
import { AIMessage } from "../core/messages.js";

export class LlamaCppLLM extends Runnable {
    constructor(config = {}) {
        super();
        this.modelPath = config.modelPath;
    }

    async _call(input, config) {
        // STATELESS MODE: Load everything fresh to prevent C++ crashes
        console.log("Loading model (stateless)...");
        const llama = await getLlama();
        const model = await llama.loadModel({
            modelPath: this.modelPath
        });

        let promptText;
        if (typeof input === 'string') {
            promptText = input;
        } else if (Array.isArray(input)) {
            promptText = input[input.length - 1].content;
        } else if (input.content) {
            promptText = input.content;
        } else {
            promptText = String(input);
        }

        // Create fresh context and session for every call
        const context = await model.createContext();
        const session = new LlamaChatSession({
            contextSequence: context.getSequence()
        });

        // 3. Prepare Tools (if any)
        const functions = {};
        if (config.tools && Array.isArray(config.tools)) {
            for (const tool of config.tools) {
                // node-llama-cpp expects:
                // functions: {
                //   toolName: {
                //     description: "...",
                //     params: { type: "object", properties: ... },
                //     handler: async (args) => { ... }
                //   }
                // }
                functions[tool.name] = {
                    description: tool.description,
                    params: tool.schema,
                    handler: async (args) => {
                        console.log(`[LlamaCppLLM] Calling tool: ${tool.name}`, args);
                        return await tool.invoke(args);
                    }
                };
            }
        }

        try {
            console.log("Invoking session...");
            // Pass 'functions' to the session prompt options
            const responseText = await session.prompt(promptText, {
                onToken: config.onToken ? (chunk) => config.onToken(model.detokenize(chunk)) : undefined,
                functions: Object.keys(functions).length > 0 ? functions : undefined
            });
            console.log("Session finished.");
            return new AIMessage(responseText);
        } finally {
            // Clean up immediately
            await session.dispose();
            await context.dispose();
            await model.dispose();
        }
    }

    async dispose() {
        // No class-level model to dispose in stateless mode
        console.log("LlamaCppLLM Disposed.");
    }
}
