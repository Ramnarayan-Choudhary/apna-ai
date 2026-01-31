import { Runnable } from "../../src/core/runnable.js";

// 1. Create a simple Runnable that echoes input
class EchoRunnable extends Runnable {
    async _call(input) {
        return `Echo: ${input}`;
    }
}

// 2. Create a Runnable that shouts (uppercase)
class ShoutRunnable extends Runnable {
    async _call(input) {
        return input.toUpperCase();
    }
}

// 3. Chain them together!
const echo = new EchoRunnable();
const shout = new ShoutRunnable();

// This sequence does: Input -> Echo -> Shout
const pipeline = echo.pipe(shout);

// Test it
console.log("--- Testing Pipeline ---");
const result = await pipeline.invoke("hello world");
console.log(result); // Should be "ECHO: HELLO WORLD"

console.log("\n--- Testing Batch ---");
const batchResult = await pipeline.batch(["one", "two", "three"]);
console.log(batchResult);
