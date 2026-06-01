import { useState, useEffect, useRef, useCallback } from "react";

// ─── Anthropic API call (runs directly in browser) ────────────────────────────
async function callClaude(messages, userName) {
  const systemPrompt = `You are Alex, a warm and highly capable customer service AI for TechNova — a leading tech company selling laptops, smartphones, smart home devices, and accessories.

Your responsibilities:
• Answer product questions, pricing, availability
• Help with order tracking, returns, and refunds  
• Troubleshoot technical issues step-by-step
• Escalate complex issues when needed
• Keep responses concise, friendly, and solution-focused

Company Policies:
• 30-day hassle-free returns (original packaging required)
• Free shipping on orders over $50
• 1-year manufacturer warranty on all devices
• 24/7 AI chat support; human agents Mon–Fri 9am–6pm EST

Product Catalog:
• TechNova Pro Laptop 15" — $1,299 ✅ In Stock
• TechNova Phone X1 — $699 ✅ In Stock
• TechNova SmartHub — $199 ⚠️ Limited Stock
• Wireless Earbuds Pro — $149 ✅ In Stock
• 4K Webcam Ultra — $89 ✅ In Stock

${userName ? `The customer's name is ${userName}. Address them warmly by name.` : ""}

Always end with a helpful next step. If you cannot resolve something, offer to connect them with a human agent.`;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: systemPrompt,
      messages,
    }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "API error");
  return data.content.map(b => b.text || "").join("");
}

// ─── Tiny components ──────────────────────────────────────────────────────────
const TypingDots = () => (
  <div style={{ display: "flex", gap: 5, alignItems: "center", padding: "12px 16px" }}>
    {[0, 1, 2].map(i => (
      <div key={i} style={{
        width: 8, height: 8, borderRadius: "50%", background: "#34D399",
        animation: `tdot 1.3s ease-in-out ${i * 0.18}s infinite`
      }} />
    ))}
  </div>
);

const FAQS = [
  "What's your return policy?",
  "How do I track my order?",
  "Do you offer free shipping?",
  "Tell me about your products",
  "I need technical support",
  "What warranty do I get?",
];

const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=DM+Mono:wght@400;500&display=swap');
  @keyframes tdot { 0%,60%,100%{transform:translateY(0);opacity:.4} 30%{transform:translateY(-7px);opacity:1} }
  @keyframes msgIn { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
  @keyframes fadeIn { from{opacity:0} to{opacity:1} }
  @keyframes pulseGreen { 0%,100%{box-shadow:0 0 0 0 rgba(52,211,153,0.4)} 50%{box-shadow:0 0 0 8px rgba(52,211,153,0)} }
  @keyframes spin { to{transform:rotate(360deg)} }
  @keyframes shimmer { 0%{background-position:-400px 0} 100%{background-position:400px 0} }
  @keyframes floatY { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #07090F; }
  ::-webkit-scrollbar { width: 3px; }
  ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 10px; }
  textarea, input { font-family: 'DM Sans', sans-serif; }
`;

export default function App() {
  const [screen, setScreen] = useState("welcome"); // welcome | chat
  const [userName, setUserName] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showFAQ, setShowFAQ] = useState(true);
  const [msgCount, setMsgCount] = useState(0);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const historyRef = useRef([]); // raw API history

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  const startChat = () => {
    const name = nameInput.trim();
    setUserName(name);
    setMessages([{
      role: "assistant",
      text: `Hey${name ? ` ${name}` : ""}! 👋 I'm **Alex**, TechNova's AI support assistant.\n\nI'm here to help with orders, returns, products, and tech support — 24/7. What can I do for you today?`,
      ts: Date.now(),
    }]);
    setScreen("chat");
    setTimeout(() => inputRef.current?.focus(), 200);
  };

  const send = useCallback(async (text) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;
    setInput("");
    setShowFAQ(false);
    setError("");

    const userMsg = { role: "user", text: msg, ts: Date.now() };
    setMessages(prev => [...prev, userMsg]);

    historyRef.current = [...historyRef.current, { role: "user", content: msg }];
    setLoading(true);

    try {
      const reply = await callClaude(historyRef.current, userName);
      historyRef.current = [...historyRef.current, { role: "assistant", content: reply }];
      setMessages(prev => [...prev, { role: "assistant", text: reply, ts: Date.now() }]);
      setMsgCount(c => c + 1);
    } catch (err) {
      const errMsg = err.message.includes("API key")
        ? "⚠️ Authentication error — this demo needs a valid Anthropic API key injected."
        : `⚠️ ${err.message}`;
      setError(errMsg);
      setMessages(prev => [...prev, { role: "assistant", text: errMsg, ts: Date.now(), isError: true }]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [input, loading, userName]);

  const clearChat = () => {
    historyRef.current = [];
    setMsgCount(0);
    setShowFAQ(true);
    setMessages([{
      role: "assistant",
      text: `Fresh start! How can I help you${userName ? `, ${userName}` : ""}?`,
      ts: Date.now(),
    }]);
  };

  const renderText = (text) => {
    // Basic markdown: **bold**, newlines
    return text.split("\n").map((line, i) => {
      const parts = line.split(/\*\*(.*?)\*\*/g);
      return (
        <span key={i}>
          {parts.map((p, j) => j % 2 === 1 ? <strong key={j}>{p}</strong> : p)}
          {i < text.split("\n").length - 1 && <br />}
        </span>
      );
    });
  };

  // ─── Welcome Screen ──────────────────────────────────────────────────────
  if (screen === "welcome") return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #07090F 0%, #0D1220 50%, #07090F 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Sans', sans-serif", padding: 24 }}>
      <style>{GLOBAL_CSS}</style>

      {/* Background grid */}
      <div style={{ position: "fixed", inset: 0, backgroundImage: "linear-gradient(rgba(52,211,153,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(52,211,153,0.03) 1px, transparent 1px)", backgroundSize: "40px 40px", pointerEvents: "none" }} />

      <div style={{ position: "relative", width: "100%", maxWidth: 440, animation: "fadeIn 0.6s ease" }}>
        {/* Logo mark */}
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{
            width: 76, height: 76, borderRadius: 24, margin: "0 auto 20px",
            background: "linear-gradient(135deg, #34D399, #3B82F6)",
            display: "flex", alignItems: "center", justifyContent: "center",
            animation: "floatY 3s ease-in-out infinite",
            boxShadow: "0 0 40px rgba(52,211,153,0.25)"
          }}>
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" fill="rgba(7,9,15,0.6)"/>
              <path d="M8 10h8M8 14h5" stroke="#07090F" strokeWidth="2" strokeLinecap="round"/>
              <circle cx="17" cy="14" r="2.5" fill="#07090F"/>
              <path d="M12 6v2M12 16v2M6 12H4M20 12h-2" stroke="#07090F" strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
            </svg>
          </div>
          <h1 style={{ color: "#F0F6FF", fontSize: 30, fontWeight: 700, letterSpacing: "-0.5px", lineHeight: 1.2 }}>
            TechNova Support
          </h1>
          <p style={{ color: "rgba(240,246,255,0.4)", fontSize: 14, marginTop: 8 }}>
            AI Customer Service · Available 24/7
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: "rgba(255,255,255,0.03)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 24, padding: 32,
          backdropFilter: "blur(20px)",
          boxShadow: "0 20px 60px rgba(0,0,0,0.4)"
        }}>
          <label style={{ display: "block", color: "rgba(240,246,255,0.5)", fontSize: 12, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
            Your name <span style={{ color: "rgba(255,255,255,0.2)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>(optional)</span>
          </label>
          <input
            value={nameInput}
            onChange={e => setNameInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && startChat()}
            placeholder="e.g. Alex, Sarah..."
            autoFocus
            style={{
              width: "100%", background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12,
              padding: "13px 16px", color: "#F0F6FF", fontSize: 15,
              transition: "border-color 0.2s",
            }}
            onFocus={e => e.target.style.borderColor = "rgba(52,211,153,0.5)"}
            onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.1)"}
          />

          <button
            onClick={startChat}
            style={{
              width: "100%", marginTop: 16,
              background: "linear-gradient(135deg, #34D399, #059669)",
              border: "none", borderRadius: 12, padding: "14px",
              color: "#07090F", fontSize: 15, fontWeight: 700,
              cursor: "pointer", fontFamily: "inherit", letterSpacing: "0.2px",
              boxShadow: "0 8px 24px rgba(52,211,153,0.3)",
              transition: "transform 0.15s, box-shadow 0.15s",
            }}
            onMouseEnter={e => { e.target.style.transform = "translateY(-1px)"; e.target.style.boxShadow = "0 12px 30px rgba(52,211,153,0.4)"; }}
            onMouseLeave={e => { e.target.style.transform = "translateY(0)"; e.target.style.boxShadow = "0 8px 24px rgba(52,211,153,0.3)"; }}
          >
            Start Chatting →
          </button>

          {/* Feature pills */}
          <div style={{ display: "flex", gap: 8, marginTop: 20, flexWrap: "wrap" }}>
            {["Orders & Returns", "Product Info", "Tech Support"].map(tag => (
              <span key={tag} style={{ background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.2)", color: "#34D399", borderRadius: 20, padding: "4px 12px", fontSize: 12 }}>
                {tag}
              </span>
            ))}
          </div>
        </div>

        <p style={{ textAlign: "center", color: "rgba(255,255,255,0.15)", fontSize: 12, marginTop: 20 }}>
          Powered by Claude AI · No account needed
        </p>
      </div>
    </div>
  );

  // ─── Chat Screen ─────────────────────────────────────────────────────────
  return (
    <div style={{ height: "100vh", background: "#07090F", display: "flex", flexDirection: "column", fontFamily: "'DM Sans', sans-serif", maxWidth: 720, margin: "0 auto", position: "relative" }}>
      <style>{GLOBAL_CSS}</style>

      {/* Subtle grid bg */}
      <div style={{ position: "fixed", inset: 0, backgroundImage: "linear-gradient(rgba(52,211,153,0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(52,211,153,0.015) 1px, transparent 1px)", backgroundSize: "40px 40px", pointerEvents: "none", zIndex: 0 }} />

      {/* Header */}
      <div style={{ position: "relative", zIndex: 10, background: "rgba(7,9,15,0.85)", borderBottom: "1px solid rgba(255,255,255,0.06)", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", backdropFilter: "blur(20px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 14, background: "linear-gradient(135deg, #34D399, #3B82F6)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 12px rgba(52,211,153,0.25)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M8 10h8M8 14h5" stroke="#07090F" strokeWidth="2" strokeLinecap="round"/>
              <circle cx="17" cy="14" r="2.5" fill="#07090F"/>
            </svg>
          </div>
          <div>
            <div style={{ color: "#F0F6FF", fontWeight: 600, fontSize: 14 }}>Alex · TechNova AI</div>
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#34D399", animation: "pulseGreen 2s infinite" }} />
              <span style={{ color: "rgba(255,255,255,0.35)", fontSize: 12 }}>Online · Always here</span>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {msgCount > 0 && (
            <span style={{ color: "rgba(255,255,255,0.25)", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>
              {msgCount} exchange{msgCount !== 1 ? "s" : ""}
            </span>
          )}
          <button onClick={clearChat} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.4)", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontSize: 12, fontFamily: "inherit", display: "flex", alignItems: "center", gap: 5 }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            New chat
          </button>
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 20px 8px", position: "relative", zIndex: 1 }}>
        {messages.map((msg, i) => {
          const isUser = msg.role === "user";
          return (
            <div key={i} style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start", marginBottom: 14, animation: "msgIn 0.3s ease" }}>
              {!isUser && (
                <div style={{ width: 32, height: 32, borderRadius: 11, background: "linear-gradient(135deg, #34D399, #3B82F6)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginRight: 10, marginTop: 2 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M8 10h8M8 14h5" stroke="#07090F" strokeWidth="2.5" strokeLinecap="round"/><circle cx="17" cy="14" r="2" fill="#07090F"/></svg>
                </div>
              )}
              <div style={{ maxWidth: "75%", display: "flex", flexDirection: "column", alignItems: isUser ? "flex-end" : "flex-start" }}>
                <div style={{
                  padding: "11px 16px",
                  borderRadius: isUser ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                  background: isUser
                    ? "linear-gradient(135deg, #3B82F6, #1D4ED8)"
                    : msg.isError ? "rgba(239,68,68,0.1)" : "rgba(255,255,255,0.05)",
                  border: isUser ? "none" : msg.isError ? "1px solid rgba(239,68,68,0.2)" : "1px solid rgba(255,255,255,0.07)",
                  color: "#E8F0FE",
                  fontSize: 14,
                  lineHeight: 1.65,
                  boxShadow: isUser ? "0 4px 16px rgba(59,130,246,0.25)" : "0 2px 8px rgba(0,0,0,0.2)",
                }}>
                  {renderText(msg.text)}
                </div>
                <span style={{ fontSize: 11, color: "rgba(255,255,255,0.2)", marginTop: 4, fontFamily: "'DM Mono', monospace" }}>
                  {new Date(msg.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            </div>
          );
        })}

        {loading && (
          <div style={{ display: "flex", alignItems: "flex-end", gap: 10, marginBottom: 14 }}>
            <div style={{ width: 32, height: 32, borderRadius: 11, background: "linear-gradient(135deg, #34D399, #3B82F6)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M8 10h8M8 14h5" stroke="#07090F" strokeWidth="2.5" strokeLinecap="round"/><circle cx="17" cy="14" r="2" fill="#07090F"/></svg>
            </div>
            <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: "18px 18px 18px 4px" }}>
              <TypingDots />
            </div>
          </div>
        )}

        {/* FAQ quick replies */}
        {showFAQ && messages.length <= 1 && (
          <div style={{ marginBottom: 20, animation: "fadeIn 0.5s 0.3s ease both" }}>
            <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
              Common questions
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {FAQS.map(q => (
                <button key={q} onClick={() => send(q)} style={{
                  background: "rgba(52,211,153,0.07)", border: "1px solid rgba(52,211,153,0.2)",
                  color: "#34D399", borderRadius: 20, padding: "7px 14px",
                  fontSize: 13, cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s"
                }}
                  onMouseEnter={e => { e.target.style.background = "rgba(52,211,153,0.15)"; }}
                  onMouseLeave={e => { e.target.style.background = "rgba(52,211,153,0.07)"; }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      <div style={{ position: "relative", zIndex: 10, padding: "12px 20px 20px", background: "rgba(7,9,15,0.9)", borderTop: "1px solid rgba(255,255,255,0.06)", backdropFilter: "blur(20px)" }}>
        {userName && (
          <div style={{ color: "rgba(255,255,255,0.2)", fontSize: 11, marginBottom: 8 }}>
            Chatting as <span style={{ color: "rgba(52,211,153,0.5)" }}>{userName}</span>
          </div>
        )}
        <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Ask about orders, returns, products, or tech support..."
            rows={1}
            style={{
              flex: 1, background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.09)", borderRadius: 14,
              padding: "13px 16px", color: "#E8F0FE", fontSize: 14,
              resize: "none", maxHeight: 110, overflowY: "auto",
              lineHeight: 1.5, transition: "border-color 0.2s",
            }}
            onFocus={e => e.target.style.borderColor = "rgba(52,211,153,0.4)"}
            onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.09)"}
          />
          <button
            onClick={() => send()}
            disabled={loading || !input.trim()}
            style={{
              width: 46, height: 46, borderRadius: 13, border: "none",
              background: input.trim() && !loading ? "linear-gradient(135deg, #34D399, #059669)" : "rgba(255,255,255,0.06)",
              color: input.trim() && !loading ? "#07090F" : "rgba(255,255,255,0.2)",
              cursor: input.trim() && !loading ? "pointer" : "default",
              display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0, transition: "all 0.2s",
              boxShadow: input.trim() && !loading ? "0 4px 16px rgba(52,211,153,0.3)" : "none",
            }}>
            {loading
              ? <div style={{ width: 16, height: 16, border: "2px solid rgba(255,255,255,0.2)", borderTopColor: "#34D399", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
              : <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            }
          </button>
        </div>
        <p style={{ color: "rgba(255,255,255,0.15)", fontSize: 11, marginTop: 8, textAlign: "center" }}>
          Enter to send · Shift+Enter for new line · Powered by Claude AI
        </p>
      </div>
    </div>
  );
}
