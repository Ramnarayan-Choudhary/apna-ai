/**
 * View Chat Logs - Displays all chat sessions and messages from MongoDB
 */
import mongoose from 'mongoose';

const MONGO_URI = "mongodb+srv://choudharyramnarayan123_db_user:2GnzPHQZZ8gvvxNq@cluster0.ur6iwfh.mongodb.net/?appName=Cluster0";

// Define schemas (same as in models.js)
const messageSchema = new mongoose.Schema({
    role: { type: String, enum: ['user', 'ai'], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now }
});

const chatSessionSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, default: 'New Chat' },
    messages: [messageSchema],
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    preferences: {
        engine: { type: String, default: 'custom-local' },
        model: { type: String, default: 'qwen-2.5-0.5b' },
        apiKey: { type: String, default: '' }
    },
    createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const ChatSession = mongoose.model('ChatSession', chatSessionSchema);

async function viewLogs() {
    console.log("🔗 Connecting to MongoDB...\n");
    await mongoose.connect(MONGO_URI);
    console.log("✅ Connected!\n");

    // Get all users
    const users = await User.find({}).select('username preferences createdAt');
    console.log("=".repeat(80));
    console.log("👥 REGISTERED USERS");
    console.log("=".repeat(80));

    for (const user of users) {
        console.log(`\n📧 User: ${user.username}`);
        console.log(`   Engine: ${user.preferences?.engine || 'not set'}`);
        console.log(`   Model: ${user.preferences?.model || 'not set'}`);
        console.log(`   API Key: ${user.preferences?.apiKey ? '***SET***' : 'not set'}`);
        console.log(`   Created: ${user.createdAt?.toLocaleString() || 'unknown'}`);
    }

    // Get all chat sessions with messages
    console.log("\n\n" + "=".repeat(80));
    console.log("💬 CHAT SESSIONS & MESSAGES");
    console.log("=".repeat(80));

    const sessions = await ChatSession.find({}).populate('userId', 'username').sort({ updatedAt: -1 });

    if (sessions.length === 0) {
        console.log("\n⚠️  No chat sessions found.");
    } else {
        console.log(`\n📊 Total Sessions: ${sessions.length}\n`);

        for (const session of sessions) {
            console.log("-".repeat(80));
            console.log(`📝 Session: ${session.title}`);
            console.log(`   User: ${session.userId?.username || 'Unknown'}`);
            console.log(`   Created: ${session.createdAt?.toLocaleString()}`);
            console.log(`   Updated: ${session.updatedAt?.toLocaleString()}`);
            console.log(`   Messages: ${session.messages.length}`);
            console.log("");

            // Show messages
            for (const msg of session.messages) {
                const icon = msg.role === 'user' ? '👤' : '🤖';
                const label = msg.role === 'user' ? 'USER' : 'AI';
                const content = msg.content.length > 200
                    ? msg.content.substring(0, 200) + '...'
                    : msg.content;
                console.log(`   ${icon} [${label}] ${content}`);
                console.log(`      ⏰ ${msg.timestamp?.toLocaleString() || ''}`);
                console.log("");
            }
        }
    }

    // Summary stats
    console.log("\n" + "=".repeat(80));
    console.log("📈 SUMMARY");
    console.log("=".repeat(80));
    console.log(`   Total Users: ${users.length}`);
    console.log(`   Total Sessions: ${sessions.length}`);
    console.log(`   Total Messages: ${sessions.reduce((sum, s) => sum + s.messages.length, 0)}`);

    await mongoose.disconnect();
    console.log("\n✅ Done!");
}

viewLogs().catch(err => {
    console.error("Error:", err);
    process.exit(1);
});
