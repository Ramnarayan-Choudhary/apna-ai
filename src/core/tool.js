import { Runnable } from "./runnable.js";

/**
 * Tool - Represents a function the AI can call.
 * 
 * @param {Object} options
 * @param {string} options.name - The name of the tool (e.g. "calculator")
 * @param {string} options.description - What the tool does
 * @param {Object} options.schema - JSON Schema for the arguments
 * @param {Function} options.func - The actual function to execute
 */
export class Tool extends Runnable {
    constructor({ name, description, schema, func }) {
        super();
        this.name = name;
        this.description = description;
        this.schema = schema || { type: "object", properties: {} };
        this.func = func;
    }

    /**
     * Tools are Runnables! Invoking them runs the function.
     */
    async _call(input, config) {
        try {
            return await this.func(input);
        } catch (error) {
            return `Error executing tool ${this.name}: ${error.message}`;
        }
    }
}
