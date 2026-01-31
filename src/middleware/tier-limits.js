/**
 * Tier Limits Middleware
 * 
 * Enforces subscription-based access control and usage limits.
 * Free tier: 50 chat/day, no images/video, 1 file
 * Premium: Unlimited chat, 100 images/mo, 10 videos/mo, unlimited files
 */

import { User } from '../db/models.js';

// Tier configuration
export const TIER_CONFIG = {
    free: {
        name: 'Free',
        chatLimitDaily: 50,
        imageLimitMonthly: 0,
        videoLimitMonthly: 0,
        fileLimitTotal: 1,
        allowedProviders: ['gemini', 'local'],  // Chat providers
        allowedImageProviders: [],              // No image gen for free
        allowedVideoProviders: [],              // No video gen for free
        features: {
            rag: true,          // Can upload 1 file
            chatHistory: 7,     // Days to keep history
            prioritySupport: false
        }
    },
    premium: {
        name: 'Premium',
        chatLimitDaily: -1,      // Unlimited
        imageLimitMonthly: 100,
        videoLimitMonthly: 10,
        fileLimitTotal: -1,      // Unlimited
        allowedProviders: ['gemini', 'local', 'groq', 'deepseek', 'openai', 'claude'],
        allowedImageProviders: ['ideogram', 'stability', 'dalle', 'gemini'],
        allowedVideoProviders: ['runway', 'pika', 'luma'],
        features: {
            rag: true,
            chatHistory: -1,    // Forever
            prioritySupport: true
        }
    }
};

/**
 * Reset daily/monthly limits if needed
 */
async function checkAndResetLimits(user) {
    const now = new Date();
    const lastChatReset = new Date(user.limits.lastChatResetDate);
    const lastMonthlyReset = new Date(user.limits.lastMonthlyResetDate);

    let needsUpdate = false;
    const updates = {};

    // Check if daily reset needed (different day)
    if (now.toDateString() !== lastChatReset.toDateString()) {
        updates['limits.chatMessagesToday'] = 0;
        updates['limits.lastChatResetDate'] = now;
        needsUpdate = true;
    }

    // Check if monthly reset needed (different month)
    if (now.getMonth() !== lastMonthlyReset.getMonth() ||
        now.getFullYear() !== lastMonthlyReset.getFullYear()) {
        updates['limits.imagesThisMonth'] = 0;
        updates['limits.videosThisMonth'] = 0;
        updates['limits.lastMonthlyResetDate'] = now;
        needsUpdate = true;
    }

    if (needsUpdate) {
        await User.findByIdAndUpdate(user._id, { $set: updates });
        // Merge updates into user object
        Object.keys(updates).forEach(key => {
            const path = key.split('.');
            if (path.length === 2) {
                user[path[0]][path[1]] = updates[key];
            }
        });
    }

    return user;
}

/**
 * Get user's tier configuration
 */
export function getTierConfig(tier) {
    return TIER_CONFIG[tier] || TIER_CONFIG.free;
}

/**
 * Middleware: Require Premium tier
 */
export function requirePremium(req, res, next) {
    const user = req.user;
    if (!user || user.subscription?.tier !== 'premium') {
        return res.status(403).json({
            error: 'Premium subscription required',
            code: 'PREMIUM_REQUIRED',
            upgrade: true,
            upgradeUrl: '/upgrade'
        });
    }
    next();
}

/**
 * Middleware: Check if user can use a specific provider
 */
export function requireProvider(providerType = 'chat') {
    return async (req, res, next) => {
        try {
            const provider = req.body.provider || req.query.provider;
            if (!provider) return next();

            const user = await User.findById(req.user.userId);
            if (!user) {
                return res.status(401).json({ error: 'User not found' });
            }

            const tierConfig = getTierConfig(user.subscription?.tier || 'free');
            const allowedList = providerType === 'image'
                ? tierConfig.allowedImageProviders
                : providerType === 'video'
                    ? tierConfig.allowedVideoProviders
                    : tierConfig.allowedProviders;

            if (!allowedList.includes(provider)) {
                return res.status(403).json({
                    error: `${provider} is a Premium feature`,
                    code: 'PROVIDER_RESTRICTED',
                    upgrade: true,
                    currentTier: user.subscription?.tier || 'free',
                    requiredTier: 'premium'
                });
            }

            next();
        } catch (err) {
            console.error('Provider check error:', err);
            next(err);
        }
    };
}

/**
 * Middleware: Check and decrement chat limit
 */
export async function checkChatLimit(req, res, next) {
    try {
        let user = await User.findById(req.user.userId);
        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }

        // Reset limits if needed
        user = await checkAndResetLimits(user);

        const tierConfig = getTierConfig(user.subscription?.tier || 'free');
        const limit = tierConfig.chatLimitDaily;

        // -1 means unlimited
        if (limit !== -1 && user.limits.chatMessagesToday >= limit) {
            return res.status(429).json({
                error: 'Daily chat limit reached',
                code: 'CHAT_LIMIT_REACHED',
                limit: limit,
                used: user.limits.chatMessagesToday,
                resetsAt: getNextMidnight(),
                upgrade: user.subscription?.tier !== 'premium'
            });
        }

        // Increment counter
        await User.findByIdAndUpdate(user._id, {
            $inc: {
                'limits.chatMessagesToday': 1,
                'usage.totalChatMessages': 1
            },
            $set: { 'usage.lastActiveAt': new Date() }
        });

        // Attach remaining for response headers
        req.chatRemaining = limit === -1 ? -1 : limit - user.limits.chatMessagesToday - 1;
        req.chatLimit = limit;

        next();
    } catch (err) {
        console.error('Chat limit check error:', err);
        next(err);
    }
}

/**
 * Middleware: Check and decrement image generation limit
 */
export async function checkImageLimit(req, res, next) {
    try {
        let user = await User.findById(req.user.userId);
        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }

        user = await checkAndResetLimits(user);

        const tierConfig = getTierConfig(user.subscription?.tier || 'free');
        const limit = tierConfig.imageLimitMonthly;

        // Free users can't generate images at all
        if (limit === 0) {
            return res.status(403).json({
                error: 'Image generation requires Premium',
                code: 'IMAGE_PREMIUM_ONLY',
                upgrade: true
            });
        }

        if (limit !== -1 && user.limits.imagesThisMonth >= limit) {
            return res.status(429).json({
                error: 'Monthly image limit reached',
                code: 'IMAGE_LIMIT_REACHED',
                limit: limit,
                used: user.limits.imagesThisMonth,
                resetsAt: getNextMonthStart(),
                upgrade: false  // Already premium
            });
        }

        // Increment will happen after successful generation
        req.imageRemaining = limit === -1 ? -1 : limit - user.limits.imagesThisMonth;
        req.imageLimit = limit;

        next();
    } catch (err) {
        console.error('Image limit check error:', err);
        next(err);
    }
}

/**
 * Increment image usage after successful generation
 */
export async function incrementImageUsage(userId) {
    await User.findByIdAndUpdate(userId, {
        $inc: {
            'limits.imagesThisMonth': 1,
            'usage.totalImagesGenerated': 1
        }
    });
}

/**
 * Apply premium tier to a user
 */
export async function upgradeToPremium(userId, durationMonths = 1) {
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + durationMonths);

    const premiumConfig = TIER_CONFIG.premium;

    await User.findByIdAndUpdate(userId, {
        $set: {
            'subscription.tier': 'premium',
            'subscription.startDate': new Date(),
            'subscription.endDate': endDate,
            'limits.chatLimitDaily': premiumConfig.chatLimitDaily,
            'limits.imageLimitMonthly': premiumConfig.imageLimitMonthly,
            'limits.videoLimitMonthly': premiumConfig.videoLimitMonthly,
            'limits.fileLimitTotal': premiumConfig.fileLimitTotal
        }
    });
}

/**
 * Get user's current usage stats
 */
export async function getUserUsageStats(userId) {
    const user = await User.findById(userId);
    if (!user) return null;

    const tierConfig = getTierConfig(user.subscription?.tier || 'free');

    return {
        tier: user.subscription?.tier || 'free',
        tierName: tierConfig.name,
        chat: {
            used: user.limits.chatMessagesToday,
            limit: tierConfig.chatLimitDaily,
            remaining: tierConfig.chatLimitDaily === -1
                ? -1
                : Math.max(0, tierConfig.chatLimitDaily - user.limits.chatMessagesToday),
            unlimited: tierConfig.chatLimitDaily === -1
        },
        images: {
            used: user.limits.imagesThisMonth,
            limit: tierConfig.imageLimitMonthly,
            remaining: tierConfig.imageLimitMonthly === -1
                ? -1
                : Math.max(0, tierConfig.imageLimitMonthly - user.limits.imagesThisMonth),
            unlimited: tierConfig.imageLimitMonthly === -1
        },
        videos: {
            used: user.limits.videosThisMonth,
            limit: tierConfig.videoLimitMonthly,
            remaining: tierConfig.videoLimitMonthly === -1
                ? -1
                : Math.max(0, tierConfig.videoLimitMonthly - user.limits.videosThisMonth),
            unlimited: tierConfig.videoLimitMonthly === -1
        },
        files: {
            used: user.limits.filesUploaded,
            limit: tierConfig.fileLimitTotal,
            unlimited: tierConfig.fileLimitTotal === -1
        },
        allowedProviders: tierConfig.allowedProviders,
        allowedImageProviders: tierConfig.allowedImageProviders
    };
}

// Helper: Get next midnight
function getNextMidnight() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    return tomorrow.toISOString();
}

// Helper: Get first day of next month
function getNextMonthStart() {
    const next = new Date();
    next.setMonth(next.getMonth() + 1);
    next.setDate(1);
    next.setHours(0, 0, 0, 0);
    return next.toISOString();
}
