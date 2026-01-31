import { Runnable } from "../core/runnable.js";

/**
 * PromptTemplate - Formats input values into a string
 * 
 * Usage:
 * const prompt = new PromptTemplate("Hello {name}!");
 * await prompt.invoke({ name: "World" }); // "Hello World!"
 */
export class PromptTemplate extends Runnable {
    constructor(template) {
        super();
        this.template = template;
    }

    async _call(input, config) {
        // Input should be an object: { variable: "value" }
        let formatted = this.template;

        // If input is just a string, and template has only one variable, 
        // we could potentially infer? But let's stick to object input for safety.
        // Or if input is string, maybe the template is static?

        if (typeof input === "object" && input !== null) {
            for (const [key, value] of Object.entries(input)) {
                // Replace {key} with value
                // Using global replace to catch all occurrences
                formatted = formatted.split(`{${key}}`).join(value);
            }
        }

        return formatted;
    }
}
