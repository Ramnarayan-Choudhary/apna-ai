
import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = "AIzaSyBIUYC4NH7_v4BKxiIKFmN_pxySmTTdXnE";

async function testMultipleModels() {
    console.log("--- Testing Multiple Models with New Key ---");
    const genAI = new GoogleGenerativeAI(API_KEY);

    const modelsToTry = [
        "gemini-1.5-flash",
        "gemini-1.5-flash-001",
        "gemini-pro",
        "gemini-1.5-pro"
    ];

    for (const modelName of modelsToTry) {
        console.log(`\n> Trying model: ${modelName}`);
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent("Hello!");
            const response = await result.response;
            console.log(`  SUCCESS! Response: ${response.text()}`);
            return; // Exit on first success
        } catch (error) {
            console.error(`  FAILED: ${error.message.split(']')[1] || error.message}`);
        }
    }
    console.log("\nAll models failed.");
}

testMultipleModels();
