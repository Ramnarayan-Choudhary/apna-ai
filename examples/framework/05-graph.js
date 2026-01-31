import { StateGraph, END } from "../../src/graph/graph.js";
import { Runnable } from "../../src/core/runnable.js";

// 1. Define Nodes (Runnables)
// Nodes take State and return State Updates

class AddOneNode extends Runnable {
    async _call(state) {
        console.log(`  (AddOne) Current value: ${state.value}`);
        return { value: state.value + 1 };
    }
}

class MultiplyTwoNode extends Runnable {
    async _call(state) {
        console.log(`  (MultiplyTwo) Current value: ${state.value}`);
        return { value: state.value * 2 };
    }
}

async function main() {
    // 2. Define the Graph
    const graph = new StateGraph({
        channels: { value: null } // Define expected state shape
    })
        .addNode("add_one", new AddOneNode())
        .addNode("multiply_two", new MultiplyTwoNode())
        .addEdge("add_one", "multiply_two")     // After add, do multiply
        .addEdge("multiply_two", END)           // After multiply, stop
        .setEntryPoint("add_one");

    // 3. Compile it
    const app = graph.compile();

    console.log("--- Testing State Graph ---");
    console.log("Graph: Output = (Input + 1) * 2");

    // 4. Run it
    const result = await app.invoke({ value: 5 });

    console.log("\nFinal State:", result);
}

main();
