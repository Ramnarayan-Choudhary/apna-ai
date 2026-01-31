import { useState, useEffect } from 'react';
import { Bot, Lock, User, ArrowRight, Loader2, Cpu, Cloud, Key, Check, Zap, Image, MessageCircle, Sparkles, Star, Crown } from 'lucide-react';

const API_URL = 'http://localhost:3000';

export default function Login({ onLogin }) {
    const [step, setStep] = useState('auth'); // 'auth' | 'tier'
    const [isLogin, setIsLogin] = useState(true);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');

    // Tier selection state
    const [selectedTier, setSelectedTier] = useState('free');
    const [tiers, setTiers] = useState([]);

    // Engine State (legacy)
    const [engine, setEngine] = useState('integrated-cloud');
    const [apiKey, setApiKey] = useState('');

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Fetch tiers on mount
    useEffect(() => {
        fetchTiers();
    }, []);

    const fetchTiers = async () => {
        try {
            const res = await fetch(`${API_URL}/tiers`);
            const data = await res.json();
            setTiers(data.tiers || []);
        } catch (err) {
            console.error('Failed to fetch tiers:', err);
        }
    };

    const handleAuthSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (isLogin) {
            // Login flow - no tier selection needed
            await doLogin();
        } else {
            // Signup flow - show tier selection
            setStep('tier');
        }
    };

    const handleTierContinue = async () => {
        await doSignup();
    };

    const doLogin = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Login failed');

            // Store tier info
            localStorage.setItem('userTier', data.tier || 'free');
            localStorage.setItem('userUsage', JSON.stringify(data.usage || {}));

            onLogin(data.token, data.username, data.tier, data.usage);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const doSignup = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/auth/signup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username,
                    password,
                    tier: selectedTier
                })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Signup failed');

            // Auto-login after signup
            localStorage.setItem('userTier', data.tier || 'free');

            onLogin(data.token, data.username, data.tier, data.usage);
        } catch (err) {
            setError(err.message);
            setStep('auth'); // Go back to auth step on error
        } finally {
            setLoading(false);
        }
    };

    // Tier Selection Screen
    if (step === 'tier') {
        return (
            <div className="login-container">
                <div className="tier-box">
                    <div className="tier-header">
                        <div className="logo-large">
                            <Crown size={40} className="text-accent" />
                        </div>
                        <h1>Choose Your Plan</h1>
                        <p>Start free or unlock all features instantly</p>
                    </div>

                    <div className="tiers-grid">
                        {/* Free Tier */}
                        <div
                            className={`tier-card ${selectedTier === 'free' ? 'active' : ''}`}
                            onClick={() => setSelectedTier('free')}
                        >
                            <div className="tier-badge free">Free</div>
                            <div className="tier-price">
                                <span className="amount">$0</span>
                                <span className="period">forever</span>
                            </div>
                            <ul className="tier-features">
                                <li><Check size={16} /> Local AI (unlimited)</li>
                                <li><Check size={16} /> Gemini chat (50/day)</li>
                                <li><Check size={16} /> 1 file upload for RAG</li>
                                <li><Check size={16} /> 7-day chat history</li>
                            </ul>
                            <div className="tier-limits">
                                <span>No image/video generation</span>
                            </div>
                        </div>

                        {/* Premium Tier */}
                        <div
                            className={`tier-card premium ${selectedTier === 'premium' ? 'active' : ''}`}
                            onClick={() => setSelectedTier('premium')}
                        >
                            <div className="popular-badge">✨ Popular</div>
                            <div className="tier-badge premium">Premium</div>
                            <div className="tier-price">
                                <span className="amount">$9</span>
                                <span className="period">/month</span>
                            </div>
                            <ul className="tier-features">
                                <li><Check size={16} /> <strong>Everything in Free</strong></li>
                                <li><Check size={16} /> <Zap size={14} /> Groq (⚡ ultra fast)</li>
                                <li><Check size={16} /> DeepSeek (💰 cheap)</li>
                                <li><Check size={16} /> OpenAI GPT (🏆 best)</li>
                                <li><Check size={16} /> <Image size={14} /> 100 images/month</li>
                                <li><Check size={16} /> Unlimited file uploads</li>
                                <li><Check size={16} /> Forever chat history</li>
                            </ul>
                        </div>
                    </div>

                    {error && <div className="error-msg">{error}</div>}

                    <button
                        className={`continue-btn ${selectedTier === 'premium' ? 'premium' : ''}`}
                        onClick={handleTierContinue}
                        disabled={loading}
                    >
                        {loading ? <Loader2 className="animate-spin" /> : (
                            <>
                                {selectedTier === 'premium' ? 'Start Premium' : 'Continue with Free'}
                                <ArrowRight size={18} />
                            </>
                        )}
                    </button>

                    <button className="back-btn" onClick={() => setStep('auth')}>
                        ← Back to Sign Up
                    </button>
                </div>

                <style>{`
                    .tier-box {
                        background: rgba(30, 41, 59, 0.7);
                        backdrop-filter: blur(20px);
                        padding: 2rem;
                        border-radius: 1.5rem;
                        border: 1px solid rgba(255,255,255,0.1);
                        width: 100%;
                        max-width: 700px;
                        text-align: center;
                        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
                    }
                    .tier-header { margin-bottom: 2rem; }
                    .tier-header h1 { margin: 0 0 0.5rem; font-size: 1.8rem; }
                    .tier-header p { color: #94a3b8; margin: 0; }
                    
                    .tiers-grid {
                        display: grid;
                        grid-template-columns: 1fr 1fr;
                        gap: 1.5rem;
                        margin-bottom: 1.5rem;
                    }
                    
                    .tier-card {
                        background: rgba(15, 23, 42, 0.5);
                        border: 2px solid #334155;
                        border-radius: 1rem;
                        padding: 1.5rem;
                        cursor: pointer;
                        transition: all 0.3s;
                        position: relative;
                        text-align: left;
                    }
                    .tier-card:hover { border-color: #475569; transform: translateY(-2px); }
                    .tier-card.active {
                        border-color: #3b82f6;
                        background: rgba(59, 130, 246, 0.1);
                        box-shadow: 0 0 0 1px #3b82f6, 0 10px 30px rgba(59, 130, 246, 0.2);
                    }
                    .tier-card.premium.active {
                        border-color: #f59e0b;
                        background: rgba(245, 158, 11, 0.1);
                        box-shadow: 0 0 0 1px #f59e0b, 0 10px 30px rgba(245, 158, 11, 0.2);
                    }
                    
                    .popular-badge {
                        position: absolute;
                        top: -12px;
                        right: 1rem;
                        background: linear-gradient(135deg, #f59e0b, #d97706);
                        padding: 0.25rem 0.75rem;
                        border-radius: 1rem;
                        font-size: 0.7rem;
                        font-weight: 600;
                        color: white;
                    }
                    
                    .tier-badge {
                        display: inline-block;
                        padding: 0.25rem 0.75rem;
                        border-radius: 0.5rem;
                        font-size: 0.8rem;
                        font-weight: 700;
                        text-transform: uppercase;
                        margin-bottom: 0.75rem;
                    }
                    .tier-badge.free { background: rgba(100, 116, 139, 0.3); color: #94a3b8; }
                    .tier-badge.premium { background: rgba(245, 158, 11, 0.2); color: #fbbf24; }
                    
                    .tier-price {
                        margin-bottom: 1rem;
                    }
                    .tier-price .amount {
                        font-size: 2.5rem;
                        font-weight: 700;
                        color: white;
                    }
                    .tier-price .period {
                        font-size: 1rem;
                        color: #64748b;
                        margin-left: 0.25rem;
                    }
                    
                    .tier-features {
                        list-style: none;
                        padding: 0;
                        margin: 0 0 1rem;
                    }
                    .tier-features li {
                        display: flex;
                        align-items: center;
                        gap: 0.5rem;
                        padding: 0.4rem 0;
                        font-size: 0.9rem;
                        color: #cbd5e1;
                    }
                    .tier-features li svg { color: #22c55e; flex-shrink: 0; }
                    .tier-features li strong { color: white; }
                    
                    .tier-limits {
                        padding-top: 0.75rem;
                        border-top: 1px solid #334155;
                        font-size: 0.8rem;
                        color: #64748b;
                    }
                    
                    .continue-btn {
                        width: 100%;
                        background: #3b82f6;
                        color: white;
                        border: none;
                        padding: 1rem;
                        border-radius: 0.75rem;
                        font-weight: 600;
                        font-size: 1rem;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 0.5rem;
                        transition: 0.2s;
                        margin-bottom: 1rem;
                    }
                    .continue-btn:hover { background: #2563eb; transform: translateY(-2px); }
                    .continue-btn.premium {
                        background: linear-gradient(135deg, #f59e0b, #d97706);
                    }
                    .continue-btn.premium:hover {
                        background: linear-gradient(135deg, #d97706, #b45309);
                    }
                    .continue-btn:disabled { opacity: 0.7; cursor: not-allowed; transform: none; }
                    
                    .back-btn {
                        background: none;
                        border: none;
                        color: #64748b;
                        cursor: pointer;
                        font-size: 0.9rem;
                    }
                    .back-btn:hover { color: #94a3b8; }
                    
                    @media (max-width: 640px) {
                        .tiers-grid { grid-template-columns: 1fr; }
                        .tier-box { max-width: 400px; }
                    }
                `}</style>
            </div>
        );
    }

    // Auth Screen (Login/Signup)
    return (
        <div className="login-container">
            <div className="login-box">
                <div className="login-header">
                    <div className="logo-large">
                        <Bot size={40} className="text-accent" />
                    </div>
                    <h1>{isLogin ? 'Welcome Back' : 'Create Account'}</h1>
                    <p>AgentOS: Your Private AI Workspace</p>
                </div>

                <form onSubmit={handleAuthSubmit} className="login-form">
                    <div className="input-group">
                        <User size={18} />
                        <input
                            type="text"
                            placeholder="Username"
                            value={username}
                            onChange={e => setUsername(e.target.value)}
                            required
                        />
                    </div>
                    <div className="input-group">
                        <Lock size={18} />
                        <input
                            type="password"
                            placeholder="Password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            required
                        />
                    </div>

                    {error && <div className="error-msg">{error}</div>}

                    <button type="submit" disabled={loading} className="auth-btn">
                        {loading ? <Loader2 className="animate-spin" /> : (isLogin ? 'Sign In' : 'Next: Choose Plan')}
                        {!loading && <ArrowRight size={18} />}
                    </button>
                </form>

                <div className="toggle-auth">
                    {isLogin ? "Don't have an account? " : "Already have an account? "}
                    <button onClick={() => { setIsLogin(!isLogin); setError(''); }}>
                        {isLogin ? 'Sign Up' : 'Log In'}
                    </button>
                </div>
            </div>

            <style>{`
                .login-container {
                    height: 100vh;
                    width: 100vw;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: radial-gradient(circle at top right, #1e293b, #0f172a);
                }
                .login-box {
                    background: rgba(30, 41, 59, 0.7);
                    backdrop-filter: blur(20px);
                    padding: 3rem;
                    border-radius: 1.5rem;
                    border: 1px solid rgba(255,255,255,0.1);
                    width: 100%;
                    max-width: 420px;
                    text-align: center;
                    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
                }
                .login-header { margin-bottom: 2rem; }
                .logo-large { 
                    background: rgba(59, 130, 246, 0.1); 
                    width: 80px; height: 80px; 
                    border-radius: 50%; 
                    display: flex; align-items: center; justify-content: center;
                    margin: 0 auto 1.5rem;
                }
                h1 { margin: 0 0 0.5rem; font-size: 1.8rem; }
                p { color: #94a3b8; margin: 0; }
                
                .login-form { display: flex; flex-direction: column; gap: 1rem; }
                .input-group {
                    background: rgba(15, 23, 42, 0.5);
                    border: 1px solid #334155;
                    border-radius: 0.75rem;
                    padding: 0.75rem 1rem;
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    color: #94a3b8;
                    transition: 0.2s;
                }
                .input-group:focus-within { border-color: #3b82f6; color: #3b82f6; }
                .input-group input {
                    background: none;
                    border: none;
                    outline: none;
                    color: white;
                    width: 100%;
                    font-size: 1rem;
                }

                .auth-btn {
                    background: #3b82f6;
                    color: white;
                    border: none;
                    padding: 1rem;
                    border-radius: 0.75rem;
                    font-weight: 600;
                    font-size: 1rem;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 0.5rem;
                    transition: 0.2s;
                    margin-top: 1rem;
                }
                .auth-btn:hover { background: #2563eb; transform: translateY(-2px); }
                .auth-btn:disabled { opacity: 0.7; cursor: not-allowed; transform: none; }
                
                .error-msg {
                    color: #ef4444;
                    background: rgba(239, 68, 68, 0.1);
                    padding: 0.75rem;
                    border-radius: 0.5rem;
                    font-size: 0.9rem;
                }
                
                .toggle-auth { margin-top: 2rem; color: #94a3b8; font-size: 0.9rem; }
                .toggle-auth button {
                    background: none;
                    border: none;
                    color: #3b82f6;
                    font-weight: 600;
                    cursor: pointer;
                    padding: 0;
                    margin-left: 0.5rem;
                }
                .toggle-auth button:hover { text-decoration: underline; }
            `}</style>
        </div>
    );
}
