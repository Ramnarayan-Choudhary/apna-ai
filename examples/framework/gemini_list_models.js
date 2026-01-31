
import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = "AIzaSyBIUYC4NH7_v4BKxiIKFmN_pxySmTTdXnE";

async function listAvailableModels() {
    console.log("--- Listing Available Models ---");
    // Hack directly because listModels might also fail if 404 is deeper
    try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.error) {
            console.error("API Error:", data.error);
        } else if (data.models) {
            console.log("Available Models:");
            data.models.forEach(m => console.log(`- ${m.name} (${m.supportedGenerationMethods.join(', ')})`));
        } else {
            console.log("No models returned?", data);
        }
    } catch (e) {
        console.error("Fetch failed:", e);
    }
}

listAvailableModels();
