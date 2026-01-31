
import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = "AIzaSyBIUYC4NH7_v4BKxiIKFmN_pxySmTTdXnE";
const genAI = new GoogleGenerativeAI(API_KEY);

const modelsToTest = [
    "gemini-flash-latest", // Known good
    "gemini-2.0-flash-lite-preview-02-05", // Try lite
    "gemini-2.0-flash",
    "gemini-pro-latest",
    "gemini-2.0-pro-exp-02-05", // Guessing? No, stick to list
    "gemini-2.5-flash" // New?
];

async function testAll() {
    console.log("--- Testing Models Availability ---");

    for (const modelName of modelsToTest) {
        process.stdout.write(`Testing ${modelName}... `);
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            // specific prompt to be cheap/fast
            const result = await model.generateContent("Hi");
            const response = await result.response;
            console.log("✅ SUCCESS");
        } catch (error) {
            let msg = error.message;
            if (msg.includes("404")) msg = "404 Not Found";
            else if (msg.includes("429")) msg = "429 Rate Limit";
            else if (msg.includes("503")) msg = "503 Overloaded";
            else msg = msg.split(']')[1] || msg.substring(0, 50);

            console.log(`❌ FAILED (${msg.trim()})`);
        }
        // Small delay to avoid self-inflicted rate limits during test
        await new Promise(r => setTimeout(r, 1000));
    }
}

testAll();
