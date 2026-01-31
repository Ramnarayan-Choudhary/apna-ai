import { useState, useEffect } from 'react';
import { X, Cpu, Cloud, Save, Key, Image, Video, MessageCircle, Zap, Crown, Lock, ExternalLink } from 'lucide-react';

const API_URL = 'http://localhost:3000';

// Tier configuration - what each tier can access
const TIER_PERMISSIONS = {
    free: {
        allowedChatProviders: ['gemini', 'local'],
        allowImageTab: false,
        allowVideoTab: false,
        chatLimit: 50
    },
    premium: {
        allowedChatProviders: ['gemini', 'local', 'groq', 'deepseek', 'openai', 'claude'],
        allowImageTab: true,
        allowVideoTab: true,
        chatLimit: -1 // Unlimited
    }
};

export default function SettingsModal({ isOpen, onClose, token, initialSettings, onSave }) {
    const [activeTab, setActiveTab] = useState('chat');

    // Get user's tier from localStorage (set during login)
    const userTier = localStorage.getItem('userTier') || 'free';
    const permissions = TIER_PERMISSIONS[userTier] || TIER_PERMISSIONS.free;

    // Chat settings
    const [chatProvider, setChatProvider] = useState(initialSettings?.chat?.provider || 'gemini');
    const [chatModel, setChatModel] = useState(initialSettings?.chat?.model || 'gemini-2.5-flash');
    const [chatApiKey, setChatApiKey] = useState(initialSettings?.chat?.apiKey || '');

    // Image settings (premium only)
    const [imageProvider, setImageProvider] = useState(initialSettings?.image?.provider || 'disabled');
    const [imageApiKey, setImageApiKey] = useState(initialSettings?.image?.apiKey || '');

    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState('');
    const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);

    // Sync state when modal opens
    useEffect(() => {
        if (isOpen && initialSettings) {
            if (initialSettings.chat) {
                setChatProvider(initialSettings.chat.provider || 'gemini');
                setChatModel(initialSettings.chat.model || 'gemini-2.5-flash');
                setChatApiKey(initialSettings.chat.apiKey || '');
            }
            if (initialSettings.image) {
                setImageProvider(initialSettings.image.provider || 'disabled');
                setImageApiKey(initialSettings.image.apiKey || '');
            }
        }
    }, [isOpen, initialSettings]);

    if (!isOpen) return null;

    const handleSave = async () => {
        setLoading(true);
        setStatus('');
        try {
            // Validate tier permissions
            if (!permissions.allowedChatProviders.includes(chatProvider)) {
                throw new Error('This provider requires Premium subscription');
            }

            // Save settings
            const response = await fetch(`${API_URL}/settings/providers`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    chat: {
                        provider: chatProvider,
                        model: chatModel,
                        apiKey: chatApiKey
                    },
                    image: permissions.allowImageTab && imageProvider !== 'disabled' ? {
                        provider: imageProvider,
                        apiKey: imageApiKey
                    } : undefined
                })
            });

            if (!response.ok) throw new Error('Failed to save settings');

            // Call legacy onSave for backward compatibility
            await onSave(
                chatProvider === 'local' ? 'custom-local' : 'integrated-cloud',
                chatApiKey,
                chatModel
            );

            setStatus('✅ Settings saved!');
            setTimeout(() => {
                onClose();
                setStatus('');
            }, 1500);
        } catch (err) {
            console.error(err);
            setStatus(`❌ ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const handleUpgrade = async () => {
        try {
            const response = await fetch(`${API_URL}/upgrade`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                localStorage.setItem('userTier', 'premium');
                window.location.reload(); // Refresh to apply new tier
            }
        } catch (err) {
            console.error('Upgrade failed:', err);
        }
    };

    const isProviderLocked = (providerId) => {
        return !permissions.allowedChatProviders.includes(providerId);
    };

    const handleProviderClick = (providerId) => {
        if (isProviderLocked(providerId)) {
            setShowUpgradePrompt(true);
            return;
        }
        setChatProvider(providerId);
        // Set default model for provider
        if (providerId === 'gemini') setChatModel('gemini-2.5-flash');
        else if (providerId === 'local') setChatModel('qwen-2.5-0.5b');
        else if (providerId === 'groq') setChatModel('llama-3.3-70b-versatile');
        else if (providerId === 'deepseek') setChatModel('deepseek-chat');
        else if (providerId === 'openai') setChatModel('gpt-4o');
    };

    const handleTabClick = (tab) => {
        if (tab === 'image' && !permissions.allowImageTab) {
            setShowUpgradePrompt(true);
            return;
        }
        if (tab === 'video' && !permissions.allowVideoTab) {
            setShowUpgradePrompt(true);
            return;
        }
        setActiveTab(tab);
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content settings-modal">
                <div className="modal-header">
                    <h2>Settings</h2>
                    <div className="tier-indicator">
                        {userTier === 'premium' ? (
                            <span className="tier-badge-sm premium"><Crown size={12} /> Premium</span>
                        ) : (
                            <span className="tier-badge-sm free"><Zap size={12} /> Free</span>
                        )}
                    </div>
                    <button className="icon-btn" onClick={onClose}><X size={20} /></button>
                </div>

                {/* Upgrade Prompt Modal */}
                {showUpgradePrompt && (
                    <div className="upgrade-prompt-overlay">
                        <div className="upgrade-prompt">
                            <Crown size={32} className="upgrade-icon" />
                            <h3>Premium Feature</h3>
                            <p>Upgrade to Premium to unlock this feature and get:</p>
                            <ul>
                                <li>⚡ Groq (ultra fast)</li>
                                <li>💰 DeepSeek (cheapest)</li>
                                <li>🏆 OpenAI GPT-4 (best quality)</li>
                                <li>🎨 Image generation</li>
                                <li>📹 Video generation</li>
                            </ul>
                            <div className="upgrade-actions">
                                <button className="upgrade-btn" onClick={handleUpgrade}>
                                    Upgrade for $9/mo
                                </button>
                                <button className="cancel-btn" onClick={() => setShowUpgradePrompt(false)}>
                                    Maybe later
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Tab Navigation */}
                <div className="tabs-nav">
                    <button
                        className={`tab-btn ${activeTab === 'chat' ? 'active' : ''}`}
                        onClick={() => handleTabClick('chat')}
                    >
                        <MessageCircle size={16} />
                        Chat
                    </button>
                    <button
                        className={`tab-btn ${activeTab === 'image' ? 'active' : ''} ${!permissions.allowImageTab ? 'locked' : ''}`}
                        onClick={() => handleTabClick('image')}
                    >
                        {!permissions.allowImageTab && <Lock size={12} className="lock-icon" />}
                        <Image size={16} />
                        Image
                    </button>
                    <button
                        className={`tab-btn ${activeTab === 'video' ? 'active' : ''} ${!permissions.allowVideoTab ? 'locked' : ''}`}
                        onClick={() => handleTabClick('video')}
                    >
                        {!permissions.allowVideoTab && <Lock size={12} className="lock-icon" />}
                        <Video size={16} />
                        Video
                    </button>
                </div>

                <div className="settings-body">
                    {/* Chat Tab */}
                    {activeTab === 'chat' && (
                        <div className="tab-content fade-in">
                            <div className="section-label">Chat Provider</div>

                            <div className="provider-grid">
                                {/* Gemini - Available to all */}
                                <div
                                    className={`provider-card ${chatProvider === 'gemini' ? 'active' : ''}`}
                                    onClick={() => handleProviderClick('gemini')}
                                >
                                    <div className="provider-header">
                                        <Cloud size={20} />
                                        <span className="provider-name">Gemini</span>
                                    </div>
                                    <div className="provider-badges">
                                        <span className="badge free">✅ Free</span>
                                        <span className="badge">🚀 Default</span>
                                    </div>
                                    {userTier === 'free' && (
                                        <div className="limit-note">50 messages/day</div>
                                    )}
                                </div>

                                {/* Local - Available to all */}
                                <div
                                    className={`provider-card ${chatProvider === 'local' ? 'active' : ''}`}
                                    onClick={() => handleProviderClick('local')}
                                >
                                    <div className="provider-header">
                                        <Cpu size={20} />
                                        <span className="provider-name">Local AI</span>
                                    </div>
                                    <div className="provider-badges">
                                        <span className="badge free">✅ Free</span>
                                        <span className="badge">🔒 Private</span>
                                    </div>
                                    <div className="limit-note">No API key needed</div>
                                </div>

                                {/* Groq - Premium */}
                                <div
                                    className={`provider-card ${chatProvider === 'groq' ? 'active' : ''} ${isProviderLocked('groq') ? 'locked' : ''}`}
                                    onClick={() => handleProviderClick('groq')}
                                >
                                    {isProviderLocked('groq') && <div className="lock-overlay"><Lock size={16} /></div>}
                                    <div className="provider-header">
                                        <Zap size={20} />
                                        <span className="provider-name">Groq</span>
                                    </div>
                                    <div className="provider-badges">
                                        <span className="badge premium">⚡ Fastest</span>
                                    </div>
                                </div>

                                {/* DeepSeek - Premium */}
                                <div
                                    className={`provider-card ${chatProvider === 'deepseek' ? 'active' : ''} ${isProviderLocked('deepseek') ? 'locked' : ''}`}
                                    onClick={() => handleProviderClick('deepseek')}
                                >
                                    {isProviderLocked('deepseek') && <div className="lock-overlay"><Lock size={16} /></div>}
                                    <div className="provider-header">
                                        <span className="provider-name">DeepSeek</span>
                                    </div>
                                    <div className="provider-badges">
                                        <span className="badge premium">💰 Cheapest</span>
                                    </div>
                                </div>

                                {/* OpenAI - Premium */}
                                <div
                                    className={`provider-card ${chatProvider === 'openai' ? 'active' : ''} ${isProviderLocked('openai') ? 'locked' : ''}`}
                                    onClick={() => handleProviderClick('openai')}
                                >
                                    {isProviderLocked('openai') && <div className="lock-overlay"><Lock size={16} /></div>}
                                    <div className="provider-header">
                                        <span className="provider-name">OpenAI</span>
                                    </div>
                                    <div className="provider-badges">
                                        <span className="badge premium">🏆 Best</span>
                                    </div>
                                </div>
                            </div>

                            {/* API Key Section */}
                            {(chatProvider === 'gemini' || !isProviderLocked(chatProvider)) && chatProvider !== 'local' && (
                                <div className="api-key-section">
                                    <label><Key size={14} /> API Key</label>
                                    <input
                                        type="password"
                                        placeholder={`Enter your ${chatProvider} API key`}
                                        value={chatApiKey}
                                        onChange={(e) => setChatApiKey(e.target.value)}
                                    />
                                    <a
                                        href={getApiKeyUrl(chatProvider)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="get-key-link"
                                    >
                                        Get API Key <ExternalLink size={12} />
                                    </a>
                                </div>
                            )}

                            {/* Model Selection */}
                            {(chatProvider === 'gemini' || !isProviderLocked(chatProvider)) && (
                                <div className="model-section">
                                    <label>Model</label>
                                    <select value={chatModel} onChange={(e) => setChatModel(e.target.value)}>
                                        {getModelsForProvider(chatProvider).map(m => (
                                            <option key={m.id} value={m.id}>{m.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Image Tab (Premium Only) */}
                    {activeTab === 'image' && permissions.allowImageTab && (
                        <div className="tab-content fade-in">
                            <div className="section-label">Image Generation</div>

                            <div className="provider-grid">
                                <div
                                    className={`provider-card ${imageProvider === 'disabled' ? 'active' : ''}`}
                                    onClick={() => setImageProvider('disabled')}
                                >
                                    <div className="provider-header">
                                        <span className="provider-name">Disabled</span>
                                    </div>
                                    <div className="provider-badges">
                                        <span className="badge">No images</span>
                                    </div>
                                </div>

                                <div
                                    className={`provider-card ${imageProvider === 'ideogram' ? 'active' : ''}`}
                                    onClick={() => setImageProvider('ideogram')}
                                >
                                    <div className="provider-header">
                                        <span className="provider-name">Ideogram</span>
                                    </div>
                                    <div className="provider-badges">
                                        <span className="badge free">✅ Free Tier</span>
                                    </div>
                                </div>

                                <div
                                    className={`provider-card ${imageProvider === 'stability' ? 'active' : ''}`}
                                    onClick={() => setImageProvider('stability')}
                                >
                                    <div className="provider-header">
                                        <span className="provider-name">Stability AI</span>
                                    </div>
                                    <div className="provider-badges">
                                        <span className="badge">📷 Photorealistic</span>
                                    </div>
                                </div>
                            </div>

                            {imageProvider !== 'disabled' && (
                                <div className="api-key-section">
                                    <label><Key size={14} /> {imageProvider} API Key</label>
                                    <input
                                        type="password"
                                        placeholder={`Enter your ${imageProvider} API key`}
                                        value={imageApiKey}
                                        onChange={(e) => setImageApiKey(e.target.value)}
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* Video Tab (Premium Only - Coming Soon) */}
                    {activeTab === 'video' && permissions.allowVideoTab && (
                        <div className="tab-content fade-in coming-soon">
                            <div className="coming-soon-icon">🎬</div>
                            <h3>Video Generation</h3>
                            <p>Coming soon! We're working on integrating:</p>
                            <ul>
                                <li>Runway Gen-3</li>
                                <li>Pika Labs</li>
                                <li>Luma Dream Machine</li>
                            </ul>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="modal-footer">
                    {status && <div className="status-msg">{status}</div>}
                    <button className="save-btn" onClick={handleSave} disabled={loading}>
                        <Save size={16} />
                        {loading ? 'Saving...' : 'Save Settings'}
                    </button>
                </div>
            </div>

            <style>{`
                .modal-overlay {
                    position: fixed;
                    inset: 0;
                    background: rgba(0, 0, 0, 0.7);
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    z-index: 1000;
                    backdrop-filter: blur(4px);
                }
                .settings-modal {
                    background: #1e293b;
                    border-radius: 1rem;
                    width: 100%;
                    max-width: 500px;
                    max-height: 80vh;
                    display: flex;
                    flex-direction: column;
                    border: 1px solid #334155;
                    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
                }
                .modal-header {
                    padding: 1rem 1.5rem;
                    border-bottom: 1px solid #334155;
                    display: flex;
                    align-items: center;
                    gap: 1rem;
                }
                .modal-header h2 { margin: 0; flex: 1; font-size: 1.2rem; }
                
                .tier-badge-sm {
                    display: flex;
                    align-items: center;
                    gap: 0.25rem;
                    padding: 0.25rem 0.5rem;
                    border-radius: 0.25rem;
                    font-size: 0.7rem;
                    font-weight: 600;
                }
                .tier-badge-sm.free { background: rgba(100, 116, 139, 0.2); color: #94a3b8; }
                .tier-badge-sm.premium { background: rgba(245, 158, 11, 0.2); color: #fbbf24; }

                .tabs-nav {
                    display: flex;
                    border-bottom: 1px solid #334155;
                    padding: 0 1rem;
                }
                .tab-btn {
                    flex: 1;
                    background: none;
                    border: none;
                    color: #64748b;
                    padding: 0.75rem;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 0.5rem;
                    font-size: 0.85rem;
                    border-bottom: 2px solid transparent;
                    transition: all 0.2s;
                    position: relative;
                }
                .tab-btn:hover { color: #94a3b8; }
                .tab-btn.active { color: #3b82f6; border-bottom-color: #3b82f6; }
                .tab-btn.locked { color: #475569; }
                .tab-btn .lock-icon { position: absolute; top: 4px; right: 8px; }

                .settings-body {
                    flex: 1;
                    overflow-y: auto;
                    padding: 1rem 1.5rem;
                }
                
                .tab-content { animation: fadeIn 0.2s ease; }
                @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

                .section-label {
                    font-size: 0.75rem;
                    font-weight: 600;
                    color: #64748b;
                    text-transform: uppercase;
                    margin-bottom: 0.75rem;
                }

                .provider-grid {
                    display: grid;
                    grid-template-columns: repeat(2, 1fr);
                    gap: 0.75rem;
                    margin-bottom: 1rem;
                }
                .provider-card {
                    background: rgba(15, 23, 42, 0.5);
                    border: 1px solid #334155;
                    border-radius: 0.75rem;
                    padding: 0.75rem;
                    cursor: pointer;
                    transition: all 0.2s;
                    position: relative;
                }
                .provider-card:hover { border-color: #475569; }
                .provider-card.active { 
                    border-color: #3b82f6; 
                    background: rgba(59, 130, 246, 0.1);
                }
                .provider-card.locked {
                    opacity: 0.6;
                    cursor: not-allowed;
                }
                .lock-overlay {
                    position: absolute;
                    top: 0.5rem;
                    right: 0.5rem;
                    color: #64748b;
                }
                .provider-header {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    margin-bottom: 0.5rem;
                }
                .provider-name { font-weight: 600; font-size: 0.9rem; }
                .provider-badges { display: flex; flex-wrap: wrap; gap: 0.25rem; }
                .badge {
                    font-size: 0.65rem;
                    padding: 0.15rem 0.4rem;
                    border-radius: 0.25rem;
                    background: rgba(100, 116, 139, 0.2);
                    color: #94a3b8;
                }
                .badge.free { background: rgba(34, 197, 94, 0.15); color: #4ade80; }
                .badge.premium { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }
                .limit-note { font-size: 0.7rem; color: #64748b; margin-top: 0.5rem; }

                .api-key-section, .model-section {
                    margin-top: 1rem;
                }
                .api-key-section label, .model-section label {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    font-size: 0.8rem;
                    color: #94a3b8;
                    margin-bottom: 0.5rem;
                }
                .api-key-section input, .model-section select {
                    width: 100%;
                    background: rgba(15, 23, 42, 0.5);
                    border: 1px solid #334155;
                    border-radius: 0.5rem;
                    padding: 0.75rem;
                    color: white;
                    font-size: 0.9rem;
                }
                .api-key-section input:focus, .model-section select:focus {
                    outline: none;
                    border-color: #3b82f6;
                }
                .get-key-link {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.25rem;
                    font-size: 0.75rem;
                    color: #3b82f6;
                    margin-top: 0.5rem;
                    text-decoration: none;
                }
                .get-key-link:hover { text-decoration: underline; }

                .coming-soon {
                    text-align: center;
                    padding: 2rem;
                    color: #64748b;
                }
                .coming-soon-icon { font-size: 3rem; margin-bottom: 1rem; }
                .coming-soon h3 { color: white; margin-bottom: 0.5rem; }
                .coming-soon ul { list-style: none; padding: 0; }
                .coming-soon li { padding: 0.25rem 0; }

                .modal-footer {
                    padding: 1rem 1.5rem;
                    border-top: 1px solid #334155;
                    display: flex;
                    align-items: center;
                    gap: 1rem;
                }
                .status-msg { flex: 1; font-size: 0.85rem; }
                .save-btn {
                    background: #3b82f6;
                    color: white;
                    border: none;
                    padding: 0.75rem 1.5rem;
                    border-radius: 0.5rem;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    font-weight: 600;
                    transition: all 0.2s;
                }
                .save-btn:hover { background: #2563eb; }
                .save-btn:disabled { opacity: 0.6; cursor: not-allowed; }

                /* Upgrade Prompt */
                .upgrade-prompt-overlay {
                    position: absolute;
                    inset: 0;
                    background: rgba(0, 0, 0, 0.8);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 1rem;
                    z-index: 10;
                }
                .upgrade-prompt {
                    background: #1e293b;
                    border: 1px solid #334155;
                    border-radius: 1rem;
                    padding: 2rem;
                    text-align: center;
                    max-width: 300px;
                }
                .upgrade-icon { color: #fbbf24; margin-bottom: 1rem; }
                .upgrade-prompt h3 { margin: 0 0 0.5rem; }
                .upgrade-prompt p { color: #94a3b8; font-size: 0.9rem; margin-bottom: 1rem; }
                .upgrade-prompt ul { 
                    list-style: none; 
                    padding: 0; 
                    text-align: left;
                    margin-bottom: 1.5rem;
                }
                .upgrade-prompt li { 
                    padding: 0.25rem 0; 
                    font-size: 0.85rem;
                    color: #cbd5e1;
                }
                .upgrade-actions { display: flex; flex-direction: column; gap: 0.5rem; }
                .upgrade-btn {
                    background: linear-gradient(135deg, #f59e0b, #d97706);
                    color: white;
                    border: none;
                    padding: 0.75rem;
                    border-radius: 0.5rem;
                    font-weight: 600;
                    cursor: pointer;
                }
                .upgrade-btn:hover { opacity: 0.9; }
                .cancel-btn {
                    background: none;
                    border: none;
                    color: #64748b;
                    cursor: pointer;
                    padding: 0.5rem;
                }
            `}</style>
        </div>
    );
}

// Helper functions
function getApiKeyUrl(provider) {
    const urls = {
        gemini: 'https://aistudio.google.com/apikey',
        groq: 'https://console.groq.com/keys',
        deepseek: 'https://platform.deepseek.com/api_keys',
        openai: 'https://platform.openai.com/api-keys'
    };
    return urls[provider] || '#';
}

function getModelsForProvider(provider) {
    const models = {
        gemini: [
            { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
            { id: 'gemini-flash-latest', name: 'Gemini Flash (Fast)' }
        ],
        local: [
            { id: 'qwen-2.5-0.5b', name: 'Qwen 2.5 0.5B (Tiny)' },
            { id: 'deepseek-r1-1.5b', name: 'DeepSeek R1 1.5B' },
            { id: 'llama-3-8b', name: 'Llama 3 8B' }
        ],
        groq: [
            { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B' },
            { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B (Fast)' },
            { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B' }
        ],
        deepseek: [
            { id: 'deepseek-chat', name: 'DeepSeek Chat' },
            { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner' }
        ],
        openai: [
            { id: 'gpt-4o', name: 'GPT-4o' },
            { id: 'gpt-4o-mini', name: 'GPT-4o Mini' },
            { id: 'gpt-4-turbo', name: 'GPT-4 Turbo' }
        ]
    };
    return models[provider] || [];
}
