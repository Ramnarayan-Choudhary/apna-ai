import { LLMInterface } from "./llm-interface.js";

export class GroqLLM extends LLMInterface {
    constructor(config = {}) {
        super(config);
        this.apiKey = config.apiKey || process.env.GROQ_API_KEY;
        if (!this.apiKey) {
            throw new Error("GroqLLM requires config.apiKey or GROQ_API_KEY env var");
        }
        this.modelName = config.modelName || "llama3-70b-8192";
        this.baseUrl = "https://api.groq.com/openai/v1/chat/completions";
    }

    async invoke(input) {
        let content = "";

        // Handle Object input (our framework standard)
        if (typeof input === 'object') {
            if (Array.isArray(input)) {
                // Should extract conversation history if possible, but for now take last message
                const lastMsg = input[input.length - 1];
                content = lastMsg.content;
            } else {
                content = input.query || input.input || input.content || JSON.stringify(input);
            }
        } else {
            content = input;
        }

        try {
            const res = await fetch(this.baseUrl, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${this.apiKey}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    model: this.modelName,
                    messages: [
                        { role: "user", content: content }
                    ],
                    temperature: 0.7
                })
            });

            if (!res.ok) {
                const errData = await res.json();
                throw new Error(`Groq API Error: ${errData.error?.message || res.statusText}`);
            }

            const data = await res.json();
            const answer = data.choices[0]?.message?.content || "";

            return {
                content: answer
            };

        } catch (error) {
            console.error("Groq API Error:", error);
            return { content: `Error: ${error.message}` };
        }
    }
}
