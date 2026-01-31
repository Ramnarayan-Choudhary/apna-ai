
import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = "AIzaSyBIUYC4NH7_v4BKxiIKFmN_pxySmTTdXnE";
const genAI = new GoogleGenerativeAI(API_KEY);

async function testEmbeddings() {
    console.log("--- Testing Gemini Embeddings ---");
    const modelName = "text-embedding-004";
    console.log(`Testing model: ${modelName}`);

    try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const text = "This is a test document to check embedding generation.";

        console.log("Generating embedding...");
        const result = await model.embedContent(text);
        const embedding = result.embedding.values;

        console.log(`✅ Success! Generated embedding of length: ${embedding.length}`);
    } catch (error) {
        console.error(`❌ Failed: ${error.message}`);
    }
}

testEmbeddings();
