import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },

    // Legacy preferences (for backward compatibility)
    preferences: {
        engine: { type: String, default: 'integrated-cloud' },
        model: { type: String, default: 'gemini-2.5-flash' },
        apiKey: { type: String, default: '' }
    },

    // NEW: Multi-provider preferences
    chatPreferences: {
        provider: { type: String, default: 'gemini' }, // gemini, groq, openai, deepseek, claude, local
        model: { type: String, default: 'gemini-2.5-flash' },
        apiKey: { type: String, default: '' },
        temperature: { type: Number, default: 0.7 }
    },

    imagePreferences: {
        provider: { type: String, default: 'disabled' }, // ideogram, stability, dalle, gemini, disabled
        model: { type: String, default: 'V_3_TURBO' },
        apiKey: { type: String, default: '' },
        defaultSize: { type: String, default: 'ASPECT_1_1' }
    },

    videoPreferences: {
        provider: { type: String, default: 'disabled' }, // runway, pika, luma, disabled
        model: { type: String, default: '' },
        apiKey: { type: String, default: '' },
        defaultDuration: { type: Number, default: 5 }
    },

    // Usage tracking
    usage: {
        totalChatMessages: { type: Number, default: 0 },
        totalImagesGenerated: { type: Number, default: 0 },
        totalVideosGenerated: { type: Number, default: 0 },
        lastActiveAt: { type: Date, default: Date.now }
    },

    // NEW: Subscription Tier System
    subscription: {
        tier: { type: String, enum: ['free', 'premium'], default: 'free' },
        startDate: { type: Date, default: Date.now },
        endDate: { type: Date, default: null },  // null = no expiry (free/lifetime)
        trialUsed: { type: Boolean, default: false },
        stripeCustomerId: { type: String, default: '' },  // For future payment integration
        stripeSubscriptionId: { type: String, default: '' }
    },

    // Daily/Monthly limits based on tier
    limits: {
        // Daily chat limits (resets at midnight)
        chatMessagesToday: { type: Number, default: 0 },
        chatLimitDaily: { type: Number, default: 50 },  // Free: 50, Premium: unlimited (-1)
        lastChatResetDate: { type: Date, default: Date.now },

        // Monthly image limits
        imagesThisMonth: { type: Number, default: 0 },
        imageLimitMonthly: { type: Number, default: 0 },  // Free: 0, Premium: 100

        // Monthly video limits
        videosThisMonth: { type: Number, default: 0 },
        videoLimitMonthly: { type: Number, default: 0 },  // Free: 0, Premium: 10

        // File upload limits
        filesUploaded: { type: Number, default: 0 },
        fileLimitTotal: { type: Number, default: 1 },  // Free: 1, Premium: unlimited (-1)

        lastMonthlyResetDate: { type: Date, default: Date.now }
    },

    createdAt: { type: Date, default: Date.now }
});

const messageSchema = new mongoose.Schema({
    role: { type: String, enum: ['user', 'ai'], required: true },
    content: { type: String, required: true },
    // NEW: Support image/video content
    type: { type: String, enum: ['text', 'image', 'video'], default: 'text' },
    mediaUrl: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now }
});

const chatSessionSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, default: 'New Chat' },
    messages: [messageSchema],
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

export const User = mongoose.model('User', userSchema);
export const ChatSession = mongoose.model('ChatSession', chatSessionSchema);
