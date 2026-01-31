import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Loader2, Menu, Plus, MessageSquare, LogOut, Paperclip, X, Settings, Crown, Zap } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import Login from './Login'
import SettingsModal from './SettingsModal' // NEW

export default function App() {
    // Auth State
    const [token, setToken] = useState(localStorage.getItem('token'));
    const [username, setUsername] = useState(localStorage.getItem('username') || 'User');
    const [tier, setTier] = useState(localStorage.getItem('userTier') || 'free');
    const [usage, setUsage] = useState(JSON.parse(localStorage.getItem('userUsage') || '{}'));

    // Application State
    const [messages, setMessages] = useState([
        { role: 'ai', content: `## Welcome back, ${username}! \nI am your private AI Agent.` }
    ])
    const [sessionId, setSessionId] = useState(null)
    const [sessions, setSessions] = useState([])
    const [input, setInput] = useState('')
    const [loading, setLoading] = useState(false)
    const [sidebarOpen, setSidebarOpen] = useState(true)
    const bottomRef = useRef(null)
    const fileInputRef = useRef(null)

    // New: Attachment State (Delayed Upload)
    const [attachment, setAttachment] = useState(null)
    const [uploading, setUploading] = useState(false)

    // New: Settings State
    const [showSettings, setShowSettings] = useState(false);
    const [settings, setSettings] = useState({
        engine: 'integrated-cloud',
        model: 'gemini-2.0-flash-exp',
        apiKey: ''
    });

    // 1. Fetch History & Settings on Token Change
    useEffect(() => {
        if (token) {
            fetchHistory();
            fetchSettings();
            fetchUsage();
        }
    }, [token]);

    const fetchUsage = async () => {
        try {
            const res = await fetch('http://localhost:3000/usage', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setUsage(data);
                setTier(data.tier || 'free');
                localStorage.setItem('userUsage', JSON.stringify(data));
                localStorage.setItem('userTier', data.tier || 'free');
            }
        } catch (err) {
            console.error("Failed to fetch usage", err);
        }
    };

    const fetchSettings = async () => {
        try {
            const res = await fetch('http://localhost:3000/settings', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                if (data && data.engine) setSettings(data);
            }
        } catch (err) {
            console.error("Failed to fetch settings", err);
        }
    };

    // ...

    const fetchHistory = async () => {
        try {
            const res = await fetch('http://localhost:3000/history', {
                headers: { 'Authorization': `Bearer ${token}` }
            })
            if (res.ok) setSessions(await res.json())
        } catch (e) {
            console.error(e)
        }
    }

    const startNewChat = () => {
        setSessionId(null)
        setMessages([{ role: 'ai', content: `## Welcome back, ${username}! \nI am your private AI Agent.` }])
        setInput('')
    }

    const loadSession = async (id) => {
        try {
            const res = await fetch(`http://localhost:3000/history/${id}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            })
            if (res.ok) {
                const data = await res.json()
                setSessionId(id)
                setMessages(data.messages)
            }
        } catch (e) {
            console.error(e)
        }
    }

    const handleLogout = () => {
        localStorage.removeItem('token')
        localStorage.removeItem('username')
        localStorage.removeItem('userTier')
        localStorage.removeItem('userUsage')
        setToken(null)
        setUsername('')
        setTier('free')
        setUsage({})
    }

    const handleFileSelect = (e) => {
        if (e.target.files && e.target.files[0]) {
            setAttachment(e.target.files[0])
        }
    }

    const clearAttachment = () => {
        setAttachment(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if ((!input.trim() && !attachment) || loading) return

        const userMsg = input
        const currentAttachment = attachment
        setInput('')
        setAttachment(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
        setLoading(true)

        const newMessages = [...messages, { role: 'user', content: userMsg + (currentAttachment ? `\n*[Attached: ${currentAttachment.name}]*` : '') }]
        setMessages(newMessages)

        try {
            let fileId = null
            if (currentAttachment) {
                const formData = new FormData()
                formData.append('file', currentAttachment)
                const uploadRes = await fetch('http://localhost:3000/upload', {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` },
                    body: formData
                })
                if (uploadRes.ok) {
                    const data = await uploadRes.json()
                    fileId = data.fileId
                }
            }

            const res = await fetch('http://localhost:3000/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    query: userMsg,
                    sessionId,
                    fileId
                })
            })

            const data = await res.json()
            const aiResponse = data.answer || data.error || "System: Received empty response from agent."
            setMessages([...newMessages, { role: 'ai', content: aiResponse }])
            if (data.sessionId) {
                setSessionId(data.sessionId)
                fetchHistory()
            }
        } catch (err) {
            console.error(err);
            setMessages([...newMessages, { role: 'ai', content: `Error: ${err.message || "Server connection failed."}` }])
        } finally {
            setLoading(false)
        }
    }

    const saveSettings = async (engine, apiKey, model) => {
        try {
            const res = await fetch('http://localhost:3000/settings/engine', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ engine, apiKey, model })
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to save settings');
            }

            setSettings({ engine, apiKey, model });
            // Add system message to chat
            setMessages(prev => [...prev, { role: 'ai', content: `*System: Engine switched to ${engine} (${model}).*` }]);
        } catch (e) {
            console.error("Save Settings Error:", e);
            throw e; // Re-throw so SettingsModal can display it
        }
    }

    return (
        <>
            {!token ? (
                <Login onLogin={(t, u, userTier, userUsage) => {
                    localStorage.setItem('token', t);
                    localStorage.setItem('username', u);
                    localStorage.setItem('userTier', userTier || 'free');
                    localStorage.setItem('userUsage', JSON.stringify(userUsage || {}));
                    setToken(t);
                    setUsername(u);
                    setTier(userTier || 'free');
                    setUsage(userUsage || {});
                }} />
            ) : (
                <div className="app-container">
                    <SettingsModal
                        isOpen={showSettings}
                        onClose={() => setShowSettings(false)}
                        token={token}
                        initialSettings={settings}
                        onSave={saveSettings}
                    />

                    {/* Sidebar */}
                    <div className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
                        <div className="sidebar-header">
                            <div className="logo">
                                <Bot size={24} className="text-accent" />
                                <span className="logo-text">Agent<span className="text-accent">OS</span></span>
                            </div>
                            <button className="icon-btn" onClick={() => setSidebarOpen(false)}>
                                <Menu size={20} />
                            </button>
                        </div>

                        <button className="new-chat-btn" onClick={startNewChat}>
                            <Plus size={18} />
                            <span>New Chat</span>
                        </button>

                        <div className="history-list">
                            <div className="history-label">Recent Chats</div>
                            {(Array.isArray(sessions) ? sessions : []).map(session => (
                                <div
                                    key={session._id}
                                    className={`history-item ${sessionId === session._id ? 'active' : ''}`}
                                    onClick={() => loadSession(session._id)}
                                >
                                    <MessageSquare size={16} />
                                    <span className="text-truncate">{session.title || 'Untitled Chat'}</span>
                                </div>
                            ))}
                        </div>

                        <div className="sidebar-footer">
                            {/* Usage Meter */}
                            {tier === 'free' && usage.chat && (
                                <div className="usage-meter">
                                    <div className="usage-label">
                                        <span>Chat: {usage.chat.used}/{usage.chat.limit} today</span>
                                    </div>
                                    <div className="usage-bar">
                                        <div
                                            className="usage-fill"
                                            style={{ width: `${Math.min(100, (usage.chat.used / usage.chat.limit) * 100)}%` }}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Tier Badge */}
                            <div className={`tier-badge ${tier}`}>
                                {tier === 'premium' ? <Crown size={14} /> : <Zap size={14} />}
                                <span>{tier === 'premium' ? 'Premium' : 'Free Plan'}</span>
                            </div>

                            {/* SETTINGS BUTTON */}
                            <div className="history-item" onClick={() => setShowSettings(true)}>
                                <Settings size={16} />
                                <span>Settings</span>
                            </div>
                            <div className="history-item" onClick={handleLogout}>
                                <LogOut size={16} />
                                <span>Log Out ({username})</span>
                            </div>
                        </div>
                    </div>

                    {/* Main Chat Area */}
                    <div className="main-content">
                        <div className="top-bar">
                            {!sidebarOpen && (
                                <button className="icon-btn" onClick={() => setSidebarOpen(true)}>
                                    <Menu size={20} />
                                </button>
                            )}
                            <div className="model-status">
                                <div className={`status-dot ${settings.engine === 'integrated-cloud' ? 'cloud' : ''}`}></div>
                                <span>{settings.engine === 'custom-local' ? 'Custom Engine (Local)' : 'Integrated (Cloud)'}</span>
                            </div>
                        </div>

                        <div className="chat-area">
                            {messages.length === 0 ? (
                                <div className="empty-state">
                                    <div className="empty-icon"><Bot size={48} /></div>
                                    <h2>How can I help you today?</h2>
                                    <div className="suggestion-grid">
                                        <button onClick={() => setInput("What is Antigravity?")}>What is Antigravity?</button>
                                        <button onClick={() => setInput("Explain the code")}>Explain code</button>
                                    </div>
                                </div>
                            ) : (
                                <div className="messages-list">
                                    {messages.map((msg, i) => (
                                        <div key={i} className={`message-row ${msg.role}`}>
                                            <div className={`avatar ${msg.role}`}>
                                                {msg.role === 'ai' ? <Bot size={20} /> : <User size={20} />}
                                            </div>
                                            <div className="message-content">
                                                <div className="sender-name">{msg.role === 'ai' ? 'Agent' : 'You'}</div>
                                                <div className="bubble">
                                                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                    {loading && (
                                        <div className="message-row ai">
                                            <div className="avatar ai"><Bot size={20} /></div>
                                            <div className="message-content">
                                                <div className="sender-name">Agent</div>
                                                <div className="bubble loading-bubble">
                                                    <span className="dot"></span><span className="dot"></span><span className="dot"></span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                    <div ref={bottomRef} />
                                </div>
                            )}
                        </div>

                        <div className="input-container">
                            {/* Attachment Preview */}
                            {attachment && (
                                <div className="attachment-preview" style={{
                                    padding: '8px 12px',
                                    background: 'rgba(59, 130, 246, 0.1)',
                                    border: '1px solid rgba(59, 130, 246, 0.2)',
                                    borderRadius: '8px',
                                    marginBottom: '8px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    color: '#e2e8f0',
                                    fontSize: '0.9rem',
                                    width: 'fit-content'
                                }}>
                                    <Paperclip size={16} className="text-accent" />
                                    <span>{attachment.name}</span>
                                    <button onClick={clearAttachment} style={{
                                        background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0, display: 'flex'
                                    }}>
                                        <X size={16} />
                                    </button>
                                </div>
                            )}

                            <div className="input-box-wrapper" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <button
                                    type="button"
                                    className="icon-btn"
                                    onClick={() => fileInputRef.current.click()}
                                    disabled={uploading || loading}
                                    title="Attach File"
                                >
                                    <Paperclip size={20} />
                                </button>
                                <input
                                    type="file"
                                    hidden
                                    ref={fileInputRef}
                                    onChange={handleFileSelect}
                                    accept=".pdf,.txt,.md,.js"
                                />

                                <form onSubmit={handleSubmit} className="input-form" style={{ flex: 1 }}>
                                    <input
                                        type="text"
                                        placeholder={attachment ? "Start chat with file..." : "Message AgentOS..."}
                                        value={input}
                                        onChange={e => setInput(e.target.value)}
                                        autoFocus
                                        disabled={loading || uploading}
                                    />
                                    <button type="submit" disabled={loading || uploading || (!input.trim() && !attachment)} className="send-btn">
                                        {loading || uploading ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
                                    </button>
                                </form>
                            </div>
                            <div className="footer-text">
                                Agent uses local RAG.
                            </div>
                        </div>
                    </div>
                    <style>{`
                .status-dot.cloud { background: #a855f7; box-shadow: 0 0 10px #a855f7; }
            `}</style>
                </div>
            )}
        </>
    )
}
