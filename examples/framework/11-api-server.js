console.error("DEBUG: Starting server script... (stderr)");
import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { LlamaCppLLM } from "../../src/llm/llama-cpp.js";
import { LlamaCppEmbeddings } from "../../src/embeddings/llama-cpp-embeddings.js";
import { JSONVectorStore } from "../../src/vector-store/json-store.js";
import { SupervisorAgent } from "../../src/agents/supervisor.js";
import { GeminiLLM } from "../../src/llm/gemini-llm.js";
// import { GeminiEmbeddings } from "../../src/embeddings/gemini-embeddings.js"; // NEW IMPORT (Commented out for debug)
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User, ChatSession } from "../../src/db/models.js";

// NEW: Multi-provider support
import {
    getChatProvider,
    getImageProvider,
    listChatProviders,
    listImageProviders,
    getAllProviders
} from "../../src/providers/index.js";

// NEW: Tier limits middleware
import {
    TIER_CONFIG,
    getTierConfig,
    requirePremium,
    requireProvider,
    checkChatLimit,
    checkImageLimit,
    incrementImageUsage,
    upgradeToPremium,
    getUserUsageStats
} from "../../src/middleware/tier-limits.js";

import multer from 'multer';
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdf = require('pdf-parse');

// ... existing imports ...

// --- Global Error Handlers (Prevent Crash) ---
process.on('uncaughtException', (err) => {
    console.error('UNCAUGHT EXCEPTION:', err);
});
process.on('unhandledRejection', (reason, promise) => {
    console.error('UNHANDLED REJECTION:', reason);
});

// --- Config ---
const PORT = 3000;
const JWT_SECRET = "secret_key_change_this_In_production";
// Hardcoded for prototype simplicity
const MONGO_URI = "mongodb+srv://choudharyramnarayan123_db_user:2GnzPHQZZ8gvvxNq@cluster0.ur6iwfh.mongodb.net/?appName=Cluster0";

// --- Multer Setup (Memory Storage) ---
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

const app = express();
app.use(cors());

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// ... (DB Connection and Auth Middleware remain same) ...

// --- Middleware ---
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

// --- Upload Endpoint ---
// --- Safe Multer Middleware ---
const uploadMiddleware = (req, res, next) => {
    upload.single('file')(req, res, (err) => {
        if (err) {
            console.error("[Multer] Error:", err);
            return res.status(400).json({ error: "File upload failed: " + err.message });
        }
        next();
    });
};

app.post("/upload", authenticateToken, (req, res, next) => {
    console.log(`[Upload] Request received. Content-Length: ${req.headers['content-length']}`);
    next();
}, uploadMiddleware, async (req, res) => {
    try {
        if (!req.file) {
            console.error("[Upload] No file in request. Body:", req.body);
            return res.status(400).json({ error: "No file uploaded" });
        }

        // --- Hydration / Init Logic (Same as /chat) ---
        if (vectorStore?.isDummy || !agent) {
            console.log("[Upload] Attempting hydration...");
            try {
                const user = await User.findById(req.user.userId);
                if (user && user.preferences) {
                    if (user.preferences.engine) CURRENT_ENGINE = user.preferences.engine;
                    if (user.preferences.model) CURRENT_MODEL = user.preferences.model;
                    // CRITICAL FIX: Load API key from user preferences
                    if (user.preferences.apiKey) {
                        process.env.GEMINI_API_KEY = user.preferences.apiKey;
                        console.log(`[Upload] Loaded API Key from user ${req.user.username}'s preferences`);
                    }
                }
                await initAgent();
            } catch (err) {
                console.error("[Upload] Hydration failed:", err);
            }
        }

        console.log(`[Upload] Processing ${req.file.originalname} (${req.file.mimetype}, ${req.file.size} bytes)...`);

        let text = "";

        // 1. Parse File
        try {
            if (req.file.mimetype === 'application/pdf') {
                console.log("[Upload] Parsing PDF...");
                const data = await pdf(req.file.buffer);
                text = data.text;
                console.log(`[Upload] PDF Parsed. Length: ${text.length}`);
            } else if (req.file.mimetype === 'text/plain' || req.file.mimetype === 'text/markdown' || req.file.originalname.endsWith('.md') || req.file.originalname.endsWith('.js')) {
                text = req.file.buffer.toString('utf-8');
            } else {
                return res.status(400).json({ error: "Unsupported file type. Use PDF, TXT, MD, or JS." });
            }
        } catch (parseErr) {
            console.error("[Upload] Parse Error:", parseErr);
            return res.status(400).json({ error: "Failed to parse file: " + parseErr.message });
        }

        if (!text.trim()) return res.status(400).json({ error: "File is empty or could not be parsed." });

        // 2. Chunk Text (Simple Character Splitting for now)
        const chunkSize = 1000;
        const overlap = 100;
        const chunks = [];
        let start = 0;

        while (start < text.length) {
            const end = Math.min(start + chunkSize, text.length);
            chunks.push(text.slice(start, end));
            start += chunkSize - overlap;
        }

        console.log(`[Upload] Split into ${chunks.length} chunks.`);

        // 3. Add to Vector Store
        // We assume 'vectorStore' is the global instance initialized in initAgent()
        const documents = chunks.map((chunk, i) => ({
            content: `Source: ${req.file.originalname}\nSnippet ${i + 1}:\n${chunk}`,
            metadata: {
                source: req.file.originalname,
                type: 'uploaded', // New type
                uploadedBy: req.user.username,
                timestamp: new Date().toISOString()
            }
        }));

        await vectorStore.addDocuments(documents);

        console.log(`[Upload] Successfully indexed ${req.file.originalname}`);
        res.json({ message: "File processed and indexed.", chunks: chunks.length });

    } catch (err) {
        console.error("[Upload] Critical Error:", err);
        res.status(500).json({ error: err.message });
    }
});

// --- Database Connection ---
mongoose.connect(MONGO_URI)
    .then(() => console.log("[MongoDB] Connected"))
    .catch(err => console.error("[MongoDB] Connection Error:", err));

// --- Middleware ---
// --- Middleware (Moved Up) ---

// --- Auth Endpoints ---
app.post("/auth/signup", async (req, res) => {
    try {
        const { username, password, tier = 'free' } = req.body;
        if (!username || !password) return res.status(400).json({ error: "Missing fields" });

        // Validate tier
        const validTier = tier === 'premium' ? 'premium' : 'free';
        const tierConfig = getTierConfig(validTier);

        const hashedPassword = await bcrypt.hash(password, 10);
        const user = new User({
            username,
            passwordHash: hashedPassword,
            subscription: {
                tier: validTier,
                startDate: new Date(),
                endDate: null
            },
            limits: {
                chatLimitDaily: tierConfig.chatLimitDaily,
                imageLimitMonthly: tierConfig.imageLimitMonthly,
                videoLimitMonthly: tierConfig.videoLimitMonthly,
                fileLimitTotal: tierConfig.fileLimitTotal
            }
        });
        await user.save();

        // Auto-login after signup
        const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET);

        res.status(201).json({
            message: "User created",
            token,
            username,
            tier: validTier,
            preferences: user.preferences
        });
    } catch (err) {
        res.status(400).json({ error: "Username already exists" });
    }
});

app.post("/auth/login", async (req, res) => {
    try {
        const { username, password } = req.body;
        const user = await User.findOne({ username });
        if (!user) return res.status(400).json({ error: "User not found" });

        if (await bcrypt.compare(password, user.passwordHash)) {
            const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET);
            const usageStats = await getUserUsageStats(user._id);
            res.json({
                token,
                username,
                tier: user.subscription?.tier || 'free',
                preferences: user.preferences,
                usage: usageStats
            });
        } else {
            res.status(403).json({ error: "Invalid password" });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- NEW: Usage Stats Endpoint ---
app.get("/usage", authenticateToken, async (req, res) => {
    try {
        const stats = await getUserUsageStats(req.user.userId);
        if (!stats) return res.status(404).json({ error: 'User not found' });
        res.json(stats);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- Tier Management Endpoints ---
app.get("/tiers", (req, res) => {
    // Public endpoint - show available tiers
    res.json({
        tiers: [
            {
                id: 'free',
                name: 'Free',
                price: 0,
                priceLabel: 'Free forever',
                features: [
                    'Local AI models (unlimited)',
                    'Gemini chat (50/day)',
                    '1 file upload for RAG',
                    '7-day chat history'
                ],
                limitations: [
                    'No image generation',
                    'No premium chat providers',
                    'No video generation'
                ]
            },
            {
                id: 'premium',
                name: 'Premium',
                price: 9,
                priceLabel: '$9/month',
                features: [
                    'Everything in Free',
                    'Unlimited cloud chat (Groq, DeepSeek, OpenAI)',
                    '100 images/month (Ideogram, Stability)',
                    '10 videos/month (coming soon)',
                    'Unlimited file uploads',
                    'Forever chat history',
                    'Priority support'
                ],
                limitations: []
            }
        ]
    });
});

app.post("/upgrade", authenticateToken, async (req, res) => {
    // For now, instant upgrade (no payment)
    // In production, integrate Stripe here
    try {
        await upgradeToPremium(req.user.userId, 1);  // 1 month
        const stats = await getUserUsageStats(req.user.userId);
        res.json({
            success: true,
            message: 'Upgraded to Premium!',
            usage: stats
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- Settings Endpoints ---
app.get("/settings", authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId);
        if (!user) return res.sendStatus(404);
        // Return both legacy and new preferences
        res.json({
            // Legacy (backward compatible)
            ...user.preferences,
            // New multi-provider settings
            chat: user.chatPreferences || {},
            image: user.imagePreferences || {},
            video: user.videoPreferences || {},
            usage: user.usage || {}
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post("/settings/engine", authenticateToken, async (req, res) => {
    const { engine, apiKey, model } = req.body;
    if (!['custom-local', 'integrated-cloud'].includes(engine)) {
        return res.status(400).json({ error: "Invalid engine type" });
    }

    try {
        // 1. Save to DB (legacy + new format)
        await User.findByIdAndUpdate(req.user.userId, {
            preferences: { engine, apiKey, model },
            // Also update new chatPreferences
            chatPreferences: {
                provider: engine === 'integrated-cloud' ? 'gemini' : 'local',
                model: model,
                apiKey: apiKey
            }
        });

        // 2. Mock Global "Current" State (for single-user prototype)
        CURRENT_ENGINE = engine;
        if (model) CURRENT_MODEL = model;
        if (engine === 'integrated-cloud' && apiKey) {
            process.env.GEMINI_API_KEY = apiKey;
        }

        console.log(`[Settings] Switch: ${CURRENT_ENGINE} (${CURRENT_MODEL}) for user ${req.user.username}`);

        // 3. Re-Init Agent (Global)
        await initAgent();
        res.json({ message: `Engine saved & switched to ${CURRENT_ENGINE}` });

    } catch (err) {
        console.error("Failed to switch engine:", err);
        res.status(500).json({ error: "Failed to save or initialize engine." });
    }
});

// NEW: Multi-provider settings endpoint
app.post("/settings/providers", authenticateToken, async (req, res) => {
    const { chat, image, video } = req.body;

    try {
        const updates = {};

        if (chat) {
            updates.chatPreferences = {
                provider: chat.provider,
                model: chat.model,
                apiKey: chat.apiKey,
                temperature: chat.temperature || 0.7
            };
            // Also update legacy preferences for backward compat
            updates.preferences = {
                engine: chat.provider === 'local' ? 'custom-local' : 'integrated-cloud',
                model: chat.model,
                apiKey: chat.apiKey
            };
            // Update global state
            CURRENT_ENGINE = chat.provider === 'local' ? 'custom-local' : 'integrated-cloud';
            CURRENT_MODEL = chat.model;
            if (chat.apiKey && chat.provider !== 'local') {
                process.env.GEMINI_API_KEY = chat.apiKey; // For Gemini
            }
        }

        if (image) {
            updates.imagePreferences = {
                provider: image.provider,
                model: image.model,
                apiKey: image.apiKey,
                defaultSize: image.defaultSize || 'ASPECT_1_1'
            };
        }

        if (video) {
            updates.videoPreferences = {
                provider: video.provider,
                model: video.model,
                apiKey: video.apiKey,
                defaultDuration: video.defaultDuration || 5
            };
        }

        await User.findByIdAndUpdate(req.user.userId, updates);

        // Re-init agent if chat settings changed
        if (chat) await initAgent();

        console.log(`[Settings] Updated providers for user ${req.user.username}:`, {
            chat: chat?.provider,
            image: image?.provider,
            video: video?.provider
        });

        res.json({ message: "Provider settings saved successfully" });

    } catch (err) {
        console.error("Failed to save provider settings:", err);
        res.status(500).json({ error: "Failed to save settings" });
    }
});

// --- Provider Discovery Endpoints ---
app.get("/providers", (req, res) => {
    // List all available providers (no auth needed for discovery)
    try {
        res.json(getAllProviders());
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get("/providers/chat", (req, res) => {
    try {
        res.json(listChatProviders());
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get("/providers/image", (req, res) => {
    try {
        res.json(listImageProviders());
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- Image Generation Endpoint ---
app.post("/generate/image", authenticateToken, async (req, res) => {
    try {
        const { prompt, options } = req.body;
        if (!prompt) return res.status(400).json({ error: "Prompt required" });

        // Get user's image preferences
        const user = await User.findById(req.user.userId);
        const imagePrefs = user?.imagePreferences || {};

        if (!imagePrefs.provider || imagePrefs.provider === 'disabled') {
            return res.status(400).json({
                error: "Image generation not configured. Please set up an image provider in Settings."
            });
        }

        if (!imagePrefs.apiKey) {
            return res.status(400).json({
                error: `API key not set for ${imagePrefs.provider}. Please add it in Settings.`
            });
        }

        console.log(`[Image] Generating with ${imagePrefs.provider}: "${prompt.substring(0, 50)}..."`);

        // Get provider and generate
        const imageProvider = getImageProvider(imagePrefs.provider, {
            apiKey: imagePrefs.apiKey,
            model: imagePrefs.model
        });

        const result = await imageProvider.generate(prompt, {
            aspectRatio: options?.aspectRatio || imagePrefs.defaultSize,
            ...options
        });

        // Update usage stats
        await User.findByIdAndUpdate(req.user.userId, {
            $inc: { 'usage.totalImagesGenerated': 1 },
            'usage.lastActiveAt': new Date()
        });

        console.log(`[Image] Generated successfully for user ${req.user.username}`);

        res.json({
            success: true,
            imageUrl: result.imageUrl,
            revisedPrompt: result.revisedPrompt,
            metadata: result.metadata
        });

    } catch (error) {
        console.error("[Image] Generation error:", error);
        res.status(500).json({ error: error.message });
    }
});

// --- Chat History Endpoints ---
app.get("/history", authenticateToken, async (req, res) => {
    const sessions = await ChatSession.find({ userId: req.user.userId }).sort({ updatedAt: -1 });
    res.json(sessions);
});

app.get("/history/:id", authenticateToken, async (req, res) => {
    const session = await ChatSession.findById(req.params.id);
    if (session.userId.toString() !== req.user.userId) return res.sendStatus(403);
    res.json(session);
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(__dirname, "..", "..", "models");
const vectorDbPath = path.join(__dirname, "vectors.json");

function findModelFile(dir) {
    if (!fs.existsSync(dir)) return null;
    return fs.readdirSync(dir).find(file => file.endsWith('.gguf'));
}

// Global Agent Resources
let llm;
let vectorStore = {
    isDummy: true,
    addDocuments: async () => { throw new Error("Agent not initialized. Please set API Key/Engine in Settings."); },
    similaritySearch: async () => []
};
let agent; // The Supervisor Agent

// Global State for Engine (Was missing)
// Global State
let CURRENT_ENGINE = 'integrated-cloud'; // Default to Cloud
let CURRENT_MODEL = 'gemini-flash-latest';

async function initAgent(apiKeyOverride = null) {
    console.log(`Initializing Agent (Engine: ${CURRENT_ENGINE}, Model: ${CURRENT_MODEL})...`);
    try {
        // 1. Choose LLM Provider
        if (CURRENT_ENGINE === 'integrated-cloud') {
            // Use override if provided, else fall back to env
            const apiKey = apiKeyOverride || process.env.GEMINI_API_KEY;
            if (!apiKey) {
                console.warn("--> [Init] WARNING: No API key available. Agent will not work until key is provided via Settings.");
                llm = null;
                agent = null;
                return;
            }
            // Store it in env for future use
            process.env.GEMINI_API_KEY = apiKey;
            console.log(`--> Using Cloud Model: ${CURRENT_MODEL}`);
            llm = new GeminiLLM({ modelName: CURRENT_MODEL, apiKey });
        } else {
            console.log(`-> Using Local Engine (LlamaCpp)`);
            const modelFile = findModelFile(modelDir);
            if (!modelFile) {
                console.error("ERROR: No .gguf model found. Agent cannot start in local mode.");
                return;
            }
            const modelPath = path.join(modelDir, modelFile);
            llm = new LlamaCppLLM({ modelPath });
        }





        // 2. Init Embeddings & VectorStore
        // 2. Init Embeddings & VectorStore
        let embeddings;
        try {
            if (CURRENT_ENGINE === 'integrated-cloud' && process.env.GEMINI_API_KEY) {
                console.log("-> Using Cloud Embeddings (Gemini)");
                // Import GeminiEmbeddings dynamically or assume usage
                // For now, we'll try to use a placeholder or the actual implementation if available
                // fallback to local if this fails
                throw new Error("Gemini Embeddings not yet implemented fully - falling back to Local");
            } else {
                throw new Error("No API Key or Local Engine selected");
            }
        } catch (cloudErr) {
            // Fallback to Local Embeddings
            const modelFile = findModelFile(modelDir);
            if (modelFile) {
                console.log("-> Using Local Embeddings (LlamaCpp) - Fallback/Default");
                const modelPath = path.join(modelDir, modelFile);
                embeddings = new LlamaCppEmbeddings({ modelPath });
                vectorStore = new JSONVectorStore(embeddings, vectorDbPath);
            } else {
                console.warn("-> [Init] No local model for embeddings. RAG features disabled.");
                vectorStore = {
                    similaritySearch: async () => [],
                    addDocuments: async () => { console.warn("RAG Disabled: No embedding model."); }
                };
            }
        }

        // 3. Init Supervisor
        agent = new SupervisorAgent(llm, vectorStore);
        console.log("Agent Ready.");
    } catch (e) {
        console.error("Agent Init Failed:", e);
    }
}

// --- Main Chat Endpoint ---
app.post("/chat", authenticateToken, async (req, res) => {
    try {
        const { query, sessionId } = req.body;
        if (!query) return res.status(400).json({ error: "Query required" });

        if (!agent) {
            // Attempt to hydrate from user persistence (Handle server restarts)
            try {
                const user = await User.findById(req.user.userId);
                if (user && user.preferences) {
                    if (user.preferences.engine) CURRENT_ENGINE = user.preferences.engine;
                    if (user.preferences.model) CURRENT_MODEL = user.preferences.model;

                    // CRITICAL FIX: Load API key from user preferences
                    if (user.preferences.apiKey) {
                        process.env.GEMINI_API_KEY = user.preferences.apiKey;
                        console.log(`[API] Loaded API Key from user ${req.user.username}'s preferences`);
                    }
                }
            } catch (err) {
                console.error("[API] Failed to hydrate user preferences:", err);
            }

            // Try to re-init
            await initAgent();
            if (!agent) {
                return res.status(503).json({
                    error: "No AI model configured. Please open Settings and either:\n1. Enter your Gemini API key (get one free at aistudio.google.com/apikey)\n2. Or download a local model for offline use"
                });
            }
        }

        // 1. Retrieve or Create Session
        let session;
        if (sessionId) {
            session = await ChatSession.findById(sessionId);
        }
        if (!session) {
            session = new ChatSession({ userId: req.user.userId, title: query.substring(0, 30) + "..." });
        }

        // 2. Add User Message
        session.messages.push({ role: 'user', content: query });

        // 3. Run Agent (Supervisor Decision -> Result)
        console.log(`[API] Received Query: "${query}" from user ${req.user.username}`);
        console.log(`[API] Current Engine: ${CURRENT_ENGINE}`);

        const result = await agent.run(query);
        console.log(`[API] Raw Agent Result:`, JSON.stringify(result, null, 2));

        const answer = result.answer || "I'm not sure how to answer that.";
        console.log(`[API] Final Answer to Send: "${answer.substring(0, 50)}..."`);

        // 4. Save AI Message
        session.messages.push({ role: 'ai', content: answer.trim() });
        session.updatedAt = new Date();
        await session.save();

        res.json({
            answer: answer.trim(),
            sessionId: session._id
        });

    } catch (error) {
        console.error("[API] Error:", error);
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, async () => {
    await initAgent();
    console.log(`\nServer listening on http://localhost:${PORT}`);
});
