
import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = "AIzaSyBIUYC4NH7_v4BKxiIKFmN_pxySmTTdXnE";

async function testWorkingModels() {
    console.log("--- Testing Valid Models ---");
    const genAI = new GoogleGenerativeAI(API_KEY);

    const modelsToTry = [
        "gemini-flash-latest",
        "gemini-2.0-flash"
    ];

    for (const modelName of modelsToTry) {
        console.log(`\n> Trying model: ${modelName}`);
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent("Hello!");
            const response = await result.response;
            console.log(`  SUCCESS! Response: ${response.text()}`);
        } catch (error) {
            console.error(`  FAILED: ${error.message.split(']')[1] || error.message}`);
        }
    }
}

testWorkingModels();
