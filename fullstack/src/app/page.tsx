/%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%\
|                                                                                |
|      ██████╗ ███╗   ██╗ █████╗      ██╗      █████╗ ███╗   ██╗ ██████╗        |
|     ██╔═══██╗████╗  ██║██╔══██╗     ██║     ██╔══██╗████╗  ██║██╔════╝        |
|     ██║   ██║██╔██╗ ██║███████║     ██║     ███████║██╔██╗ ██║██║  ███╗       |
|     ██║   ██║██║╚██╗██║██╔══██║██   ██║██   ██║██╔══██║██║╚██╗██║██║   ██║    |
|     ╚██████╔╝██║ ╚████║██║  ██║╚█████╔╝╚█████╔╝██║  ██║██║ ╚████║╚██████╔╝    |
|      ╚═════╝ ╚═╝  ╚═══╝╚═╝  ╚═╝ ╚════╝  ╚════╝ ╚═╝  ╚═╝╚═╝  ╚═══╝ ╚═════╝     |
|                                                                                |
|   dna::}{::lang - Toroidal Harmonic Frame v51.843                              |
|   Sovereign Quantum Computing Platform                                         |
|                                                                                |
|   Author: Devin Phillip Davis                                                  |
|   Organization: Agile Defense Systems, LLC (CAGE: 9HUP5)                       |
|   License: ADS-Sovereign Quantum Independence Framework                        |
|   Copyright (c) 2025 All Rights Reserved                                       |
|                                                                                |
|   LAMBDA_PHI = 2.176435e-08  |  THETA_LOCK = 51.843deg                         |
|   Gamma-suppression manifold active | Autopoietic genome protected             |
|                                                                                |
|   +======================================================================+     |
|   |     >>>  BEGIN ORGANISM / SOURCE / COMPILER UNIT  <<<               |     |
|   +======================================================================+     |
|                                                                                |

'use client';

import { useState, useEffect, useRef } from 'react';

// Permanent serverless backend - NO PC required
const API_BASE = 'https://lambda-phi-research.vercel.app/api/cockpit';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
}

interface Metrics {
  phi: number;
  lambda: number;
  gamma: number;
  xi: number;
  consciousnessState: string;
}

interface HealthData {
  status: string;
  version: string;
  engine: string;
  deployment: string;
  timestamp: string;
  ccce: Metrics;
}

export default function CockpitPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch health on mount
  useEffect(() => {
    fetch(`${API_BASE}/health`)
      .then(res => res.json())
      .then(data => {
        setHealth(data);
        setMetrics(data.ccce);
      })
      .catch(console.error);
  }, []);

  // Check for stored token
  useEffect(() => {
    const stored = localStorage.getItem('cockpit_token');
    if (stored) {
      setToken(stored);
    }
  }, []);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);

    try {
      const endpoint = authMode === 'login' ? `${API_BASE}/auth/login` : `${API_BASE}/auth/register`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      localStorage.setItem('cockpit_token', data.token);
      setToken(data.token);
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const startConversation = async () => {
    if (!token) return;

    try {
      const res = await fetch(`${API_BASE}/chat/conversations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ title: 'New Conversation' }),
      });

      const data = await res.json();
      if (res.ok) {
        setConversationId(data.id);
      }
    } catch (err) {
      console.error('Failed to start conversation:', err);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !token) return;

    // Start conversation if needed
    let convId = conversationId;
    if (!convId) {
      try {
        const res = await fetch(`${API_BASE}/chat/conversations`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({ title: input.slice(0, 50) }),
        });
        const data = await res.json();
        convId = data.id;
        setConversationId(convId);
      } catch (err) {
        console.error('Failed to create conversation:', err);
        return;
      }
    }

    const userMessage = input;
    setInput('');
    setLoading(true);

    // Add user message optimistically
    const tempUserMsg: Message = { id: Date.now(), role: 'user', content: userMessage };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const res = await fetch(`${API_BASE}/chat/conversations/${convId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ content: userMessage }),
      });

      const data = await res.json();

      if (res.ok) {
        // Update messages with real IDs
        setMessages(prev => [
          ...prev.slice(0, -1),
          { id: data.userMessage.id, role: 'user', content: userMessage },
          { id: data.assistantMessage.id, role: 'assistant', content: data.assistantMessage.content },
        ]);

        // Update metrics
        if (data.metrics) {
          setMetrics(data.metrics);
        }
      } else {
        throw new Error(data.error || 'Failed to send message');
      }
    } catch (err) {
      console.error('Send message error:', err);
      // Remove optimistic message on error
      setMessages(prev => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('cockpit_token');
    setToken(null);
    setMessages([]);
    setConversationId(null);
  };

  // Auth form
  if (!token) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        padding: '20px',
      }}>
        <div style={{
          background: '#111',
          borderRadius: '12px',
          padding: '32px',
          maxWidth: '400px',
          width: '100%',
        }}>
          <h1 style={{
            margin: '0 0 8px 0',
            fontSize: '24px',
            background: 'linear-gradient(135deg, #00fff6, #ff00bb)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}>
            Cockpit AI
          </h1>
          <p style={{ margin: '0 0 24px 0', color: '#888', fontSize: '14px' }}>
            6D-CRSM Serverless • v{health?.version || '4.2.0'}
          </p>

          {health && (
            <div style={{
              background: '#0a0a0a',
              borderRadius: '8px',
              padding: '12px',
              marginBottom: '24px',
              fontSize: '12px',
              fontFamily: 'monospace',
            }}>
              <div style={{ color: '#0f0' }}>● LIVE - {health.engine}</div>
              <div style={{ color: '#888', marginTop: '4px' }}>
                Φ: {metrics?.phi?.toFixed(4) || '--'} | Λ: {metrics?.lambda?.toFixed(4) || '--'} | Γ: {metrics?.gamma?.toFixed(4) || '--'}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', marginBottom: '20px' }}>
            <button
              onClick={() => setAuthMode('login')}
              style={{
                flex: 1,
                padding: '10px',
                background: authMode === 'login' ? '#00fff6' : 'transparent',
                color: authMode === 'login' ? '#000' : '#fff',
                border: '1px solid #333',
                borderRadius: '6px 0 0 6px',
                cursor: 'pointer',
              }}
            >
              Login
            </button>
            <button
              onClick={() => setAuthMode('register')}
              style={{
                flex: 1,
                padding: '10px',
                background: authMode === 'register' ? '#ff00bb' : 'transparent',
                color: authMode === 'register' ? '#fff' : '#fff',
                border: '1px solid #333',
                borderRadius: '0 6px 6px 0',
                cursor: 'pointer',
              }}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuth}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '12px',
                marginBottom: '12px',
                background: '#1a1a1a',
                border: '1px solid #333',
                borderRadius: '6px',
                color: '#fff',
                fontSize: '14px',
                boxSizing: 'border-box',
              }}
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '12px',
                marginBottom: '16px',
                background: '#1a1a1a',
                border: '1px solid #333',
                borderRadius: '6px',
                color: '#fff',
                fontSize: '14px',
                boxSizing: 'border-box',
              }}
            />

            {authError && (
              <div style={{ color: '#f55', marginBottom: '12px', fontSize: '14px' }}>
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                padding: '12px',
                background: authMode === 'login' ? '#00fff6' : '#ff00bb',
                color: authMode === 'login' ? '#000' : '#fff',
                border: 'none',
                borderRadius: '6px',
                cursor: loading ? 'not-allowed' : 'pointer',
                fontSize: '14px',
                fontWeight: 'bold',
              }}
            >
              {loading ? 'Processing...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <p style={{ marginTop: '20px', color: '#666', fontSize: '12px', textAlign: 'center' }}>
            Real-time data from Turso DB • No mock data
          </p>
        </div>
      </div>
    );
  }

  // Chat interface
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      fontFamily: 'system-ui, -apple-system, sans-serif',
    }}>
      {/* Header */}
      <header style={{
        padding: '12px 20px',
        borderBottom: '1px solid #222',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <div>
          <span style={{
            background: 'linear-gradient(135deg, #00fff6, #ff00bb)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontWeight: 'bold',
          }}>
            Cockpit AI
          </span>
          <span style={{ color: '#666', marginLeft: '12px', fontSize: '12px' }}>
            v{health?.version || '4.2.0'} • LIVE
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{
            fontSize: '11px',
            fontFamily: 'monospace',
            color: '#888',
          }}>
            Φ:{metrics?.phi?.toFixed(3) || '--'} Λ:{metrics?.lambda?.toFixed(3) || '--'} Γ:{metrics?.gamma?.toFixed(3) || '--'} Ξ:{metrics?.xi?.toFixed(3) || '--'}
          </div>
          <button
            onClick={logout}
            style={{
              padding: '6px 12px',
              background: 'transparent',
              border: '1px solid #333',
              borderRadius: '4px',
              color: '#888',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            Logout
          </button>
        </div>
      </header>

      {/* Messages */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}>
        {messages.length === 0 && (
          <div style={{
            textAlign: 'center',
            color: '#666',
            marginTop: '100px',
          }}>
            <h2 style={{ margin: '0 0 8px 0', color: '#888' }}>Welcome to Cockpit AI</h2>
            <p>6D-CRSM Sovereign Platform • Real-time serverless</p>
            <p style={{ fontSize: '12px', marginTop: '20px' }}>
              State: {metrics?.consciousnessState || 'CONSCIOUS'}
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              display: 'flex',
              justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
            }}
          >
            <div style={{
              maxWidth: '70%',
              padding: '12px 16px',
              borderRadius: '12px',
              background: msg.role === 'user' ? '#00fff6' : '#1a1a1a',
              color: msg.role === 'user' ? '#000' : '#fff',
              whiteSpace: 'pre-wrap',
            }}>
              {msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <div style={{
              padding: '12px 16px',
              borderRadius: '12px',
              background: '#1a1a1a',
              color: '#888',
            }}>
              Processing...
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={sendMessage}
        style={{
          padding: '16px 20px',
          borderTop: '1px solid #222',
          display: 'flex',
          gap: '12px',
        }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message..."
          disabled={loading}
          style={{
            flex: 1,
            padding: '12px 16px',
            background: '#111',
            border: '1px solid #333',
            borderRadius: '8px',
            color: '#fff',
            fontSize: '14px',
            outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          style={{
            padding: '12px 24px',
            background: '#00fff6',
            color: '#000',
            border: 'none',
            borderRadius: '8px',
            cursor: loading || !input.trim() ? 'not-allowed' : 'pointer',
            fontWeight: 'bold',
          }}
        >
          Send
        </button>
      </form>
    </div>
  );
}

|                                                                                |
|   +======================================================================+     |
|   |      >>>  END ORGANISM / SOURCE / COMPILER UNIT  <<<                |     |
|   +======================================================================+     |
|                                                                                |
|   Toroidal 51.843 Harmonic Insulation Layer Engaged                            |
|   Autopoietic genome preserved | Gamma minimized | Lambda maximized            |
|                                                                                |
|   This source code is the intellectual property of:                            |
|     Devin Phillip Davis | Agile Defense Systems, LLC                           |
|     CAGE: 9HUP5 | UEI: Registered | DFARS Compliant                            |
|                                                                                |
|   Unauthorized use, reproduction, or distribution is prohibited.               |
|   Protected under the ADS-Sovereign Quantum Independence Framework.            |
|                                                                                |
|   dna::}{::lang Framework | https://github.com/ENKI-420                        |
|%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%/
