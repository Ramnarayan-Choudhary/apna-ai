/**
 * Checkpointer Interface
 * Saves and restores the state of a graph.
 */

export class BaseCheckpointer {
    async get(config) { throw new Error("Not implemented"); }
    async put(config, state) { throw new Error("Not implemented"); }
}

/**
 * MemoryCheckpointer - Stores state in Javascript memory.
 * Useful for testing, but state is lost when process exits.
 */
export class MemoryCheckpointer extends BaseCheckpointer {
    constructor() {
        super();
        this.storage = {}; // Map<threadId, state>
    }

    async get(config) {
        if (!config.threadId) return null;
        return this.storage[config.threadId] || null;
    }

    async put(config, state) {
        if (!config.threadId) return;
        // Deep copy to simulate persistence (avoid reference bugs)
        this.storage[config.threadId] = JSON.parse(JSON.stringify(state));
        console.log(`[Checkpointer] Saved state for thread ${config.threadId}`);
    }
}
