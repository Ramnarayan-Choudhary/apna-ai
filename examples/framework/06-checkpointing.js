import { StateGraph, END } from "../../src/graph/graph.js";
import { MemoryCheckpointer } from "../../src/graph/checkpointer.js";
import { Runnable } from "../../src/core/runnable.js";

// 1. Define a simple counter node
class CounterNode extends Runnable {
    async _call(state) {
        const current = state.count || 0;
        console.log(`  (Counter) processing... ${current} -> ${current + 1}`);
        return { count: current + 1 };
    }
}

async function main() {
    // 2. Setup Persistence
    const checkpointer = new MemoryCheckpointer();

    // 3. Define Graph with Checkpointer
    const workflow = new StateGraph({
        channels: { count: null },
        checkpointer: checkpointer
    })
        .addNode("count", new CounterNode())
        .addEdge("count", END)
        .setEntryPoint("count");

    const app = workflow.compile();

    console.log("--- Run 1: Thread 'A' ---");
    // Thread A starts at 0 -> 1
    const res1 = await app.invoke({}, { threadId: "A" });
    console.log("Result 1:", res1);

    console.log("\n--- Run 2: Thread 'A' again ---");
    // Thread A should resume! So 1 -> 2
    // Note: Our current logic runs the full graph execution, 
    // but starts with the state loaded from memory.
    const res2 = await app.invoke({}, { threadId: "A" });
    console.log("Result 2:", res2);

    console.log("\n--- Run 3: Thread 'B' (New) ---");
    // Thread B is brand new. Starts 0 -> 1
    const res3 = await app.invoke({}, { threadId: "B" });
    console.log("Result 3:", res3);
}

main();
