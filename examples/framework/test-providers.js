/**
 * Test Multi-Provider System
 * 
 * Run: node examples/framework/test-providers.js
 * 
 * This tests the new provider infrastructure without making real API calls.
 */

import {
    getChatProvider,
    getImageProvider,
    listChatProviders,
    listImageProviders,
    getAllProviders
} from "../../src/providers/index.js";

console.log("=".repeat(60));
console.log("🧪 MULTI-PROVIDER SYSTEM TEST");
console.log("=".repeat(60));

// Test 1: List all providers
console.log("\n📋 Available Providers:\n");

const allProviders = getAllProviders();

console.log("💬 CHAT PROVIDERS:");
console.log("-".repeat(40));
allProviders.chat.forEach(p => {
    console.log(`  • ${p.name} (${p.id})`);
    console.log(`    ${p.description}`);
    console.log(`    Badges: ${p.badges?.join(', ') || 'none'}`);
    console.log(`    Models: ${p.models.map(m => m.name).join(', ')}`);
    console.log("");
});

console.log("\n🎨 IMAGE PROVIDERS:");
console.log("-".repeat(40));
allProviders.image.forEach(p => {
    console.log(`  • ${p.name} (${p.id})`);
    console.log(`    ${p.description}`);
    console.log(`    Badges: ${p.badges?.join(', ') || 'none'}`);
    console.log(`    Models: ${p.models.map(m => `${m.name} ($${m.pricing.perImage}/img)`).join(', ')}`);
    console.log("");
});

// Test 2: Instantiate providers (without API keys - should work)
console.log("\n🔧 Instantiation Tests:\n");

try {
    const groq = getChatProvider('groq', { model: 'llama-3.3-70b-versatile' });
    console.log("✅ Groq provider instantiated");
    console.log(`   Model: ${groq.model}`);
    console.log(`   Provider: ${groq._providerName}`);
} catch (e) {
    console.log("❌ Groq failed:", e.message);
}

try {
    const deepseek = getChatProvider('deepseek', { model: 'deepseek-chat' });
    console.log("✅ DeepSeek provider instantiated");
    console.log(`   Model: ${deepseek.model}`);
} catch (e) {
    console.log("❌ DeepSeek failed:", e.message);
}

try {
    const openai = getChatProvider('openai', { model: 'gpt-4o-mini' });
    console.log("✅ OpenAI provider instantiated");
    console.log(`   Model: ${openai.model}`);
} catch (e) {
    console.log("❌ OpenAI failed:", e.message);
}

try {
    const ideogram = getImageProvider('ideogram', { model: 'V_3_TURBO' });
    console.log("✅ Ideogram provider instantiated");
    console.log(`   Model: ${ideogram.model}`);
} catch (e) {
    console.log("❌ Ideogram failed:", e.message);
}

try {
    const stability = getImageProvider('stability', { model: 'sd3.5-large' });
    console.log("✅ Stability provider instantiated");
    console.log(`   Model: ${stability.model}`);
} catch (e) {
    console.log("❌ Stability failed:", e.message);
}

// Test 3: API key validation
console.log("\n🔑 API Key Validation Tests:\n");

import { GroqChatProvider } from "../../src/providers/chat/groq-chat.js";
import { DeepSeekChatProvider } from "../../src/providers/chat/deepseek-chat.js";
import { OpenAIChatProvider } from "../../src/providers/chat/openai-chat.js";
import { IdeogramImageProvider } from "../../src/providers/image/ideogram-image.js";

console.log("Groq key 'gsk_abc123':", GroqChatProvider.validateApiKey('gsk_abc123') ? '✅ Valid' : '❌ Invalid');
console.log("Groq key 'sk-abc123':", GroqChatProvider.validateApiKey('sk-abc123') ? '✅ Valid' : '❌ Invalid');
console.log("DeepSeek key 'sk-abc':", DeepSeekChatProvider.validateApiKey('sk-abc') ? '✅ Valid' : '❌ Invalid');
console.log("OpenAI key 'sk-abc':", OpenAIChatProvider.validateApiKey('sk-abc') ? '✅ Valid' : '❌ Invalid');
console.log("Ideogram key (valid):", IdeogramImageProvider.validateApiKey('test_key_longer_than_20') ? '✅ Valid' : '❌ Invalid');

// Test 4: Check static metadata methods
console.log("\n📊 Provider Metadata:\n");

console.log("Groq Info:", JSON.stringify(GroqChatProvider.getProviderInfo(), null, 2));
console.log("\nGroq Pricing:", JSON.stringify(GroqChatProvider.getPricing(), null, 2));

// Summary
console.log("\n" + "=".repeat(60));
console.log("✅ ALL TESTS COMPLETED");
console.log("=".repeat(60));
console.log(`
📦 CREATED FILES:
  • src/providers/index.js (Factory)
  • src/providers/chat/base-chat.js
  • src/providers/chat/groq-chat.js
  • src/providers/chat/deepseek-chat.js
  • src/providers/chat/openai-chat.js
  • src/providers/image/base-image.js
  • src/providers/image/ideogram-image.js
  • src/providers/image/stability-image.js

🔌 NEW API ENDPOINTS:
  • GET  /providers        - List all providers
  • GET  /providers/chat   - List chat providers
  • GET  /providers/image  - List image providers
  • POST /settings/providers - Save multi-provider settings
  • POST /generate/image   - Generate image with user's configured provider

📝 DATABASE UPDATES:
  • Added chatPreferences (provider, model, apiKey, temperature)
  • Added imagePreferences (provider, model, apiKey, defaultSize)
  • Added videoPreferences (provider, model, apiKey, defaultDuration)
  • Added usage tracking (totalChat, totalImages, totalVideos)
`);

console.log("\n🚀 Next Steps:");
console.log("  1. Restart the server to load new code");
console.log("  2. Update frontend SettingsModal to use new providers");
console.log("  3. Add chat provider selection to chat interface");
console.log("  4. Test with real API keys (Groq, Ideogram have free tiers)");
