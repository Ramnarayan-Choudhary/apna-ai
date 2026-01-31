import { Runnable } from "../core/runnable.js";

export const END = "__END__";

/**
 * StateGraph - Defines a state machine workflow
 */
export class StateGraph {
    constructor({ channels, checkpointer }) {
        this.channels = channels || {};
        this.nodes = {};
        this.edges = {};
        this.entryPoint = null;
        this.checkpointer = checkpointer;
    }

    addNode(name, runnable) {
        this.nodes[name] = runnable;
        this.edges[name] = null;
        return this;
    }

    addEdge(from, to) {
        this.edges[from] = to;
        return this;
    }

    addConditionalEdges(from, condition, mapping) {
        this.edges[from] = (state) => {
            const route = condition(state);
            return mapping[route] || END; // Default to END if not found
        };
        return this;
    }

    setEntryPoint(name) {
        this.entryPoint = name;
        return this;
    }

    compile() {
        return new CompiledGraph(this, this.checkpointer);
    }
}

/**
 * CompiledGraph - executable version of the graph
 */
export class CompiledGraph extends Runnable {
    constructor(graph, checkpointer) {
        super();
        this.graph = graph;
        this.checkpointer = checkpointer;
    }

    async _call(input, config) {
        // 1. Initialize State
        let currentState = { ...input };

        // CHECKPOINT: Logic to restore
        if (this.checkpointer && config && config.threadId) {
            const savedState = await this.checkpointer.get(config);
            if (savedState) {
                console.log(`[Graph] Resume: Confirmed persistence found for ${config.threadId}.`);
                // Merge saved state over input (input acts as update if resumed)
                currentState = { ...input, ...savedState };
            }
        }

        let currentNodeName = this.graph.entryPoint;
        console.log(`[Graph] Started at ${currentNodeName}`);

        // 2. Execution Loop
        const maxSteps = 25; // Safety break
        let steps = 0;

        while (currentNodeName !== END && steps < maxSteps) {
            const node = this.graph.nodes[currentNodeName];
            if (!node) throw new Error(`Node ${currentNodeName} not found`);

            // Run the Node
            console.log(`[Graph] Executing ${currentNodeName} (PATCHED)...`);

            let output;
            if (typeof node.invoke === 'function') {
                output = await node.invoke(currentState, config);
            } else if (typeof node === 'function') {
                output = await node(currentState, config);
            } else {
                throw new Error(`Node ${currentNodeName} must be a Runnable or a function.`);
            }

            // Update State (Simple merge)
            if (typeof output === 'object') {
                currentState = { ...currentState, ...output };
            }

            // CHECKPOINT: Save after every step
            if (this.checkpointer && config && config.threadId) {
                await this.checkpointer.put(config, currentState);
            }

            // Move to next node
            const nextParams = this.graph.edges[currentNodeName];

            if (typeof nextParams === 'function') {
                // CONDITIONAL EDGE SUPPORT
                // Execute the function to get the next node name
                currentNodeName = nextParams(currentState);
            } else if (nextParams) {
                // Static Edge
                currentNodeName = nextParams;
            } else {
                currentNodeName = END;
            }

            steps++;
        }

        return currentState;
    }
}
