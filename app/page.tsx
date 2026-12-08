'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  Building2, 
  Send, 
  Bot, 
  User, 
  HelpCircle, 
  Briefcase, 
  Laptop, 
  DollarSign, 
  Megaphone, 
  Compass, 
  FileText, 
  ArrowRight, 
  Database, 
  Filter, 
  CheckCircle, 
  AlertCircle, 
  Loader2, 
  Sparkles,
  History,
  Plus,
  X,
  Clock,
  MessageSquare
} from 'lucide-react';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface RetrievedDoc {
  content: string;
  metadata: {
    department: string;
    source: string;
  };
}

interface SavedThread {
  thread_id: string;
  title: string;
  message_count: number;
  department: string;
}

const DEPARTMENTS = [
  { id: 'Auto', name: 'Auto-Detect', icon: Compass, desc: 'Let the agent automatically classify the target department.', color: 'from-indigo-500 to-violet-600' },
  { id: 'HR', name: 'Human Resources', icon: Briefcase, desc: 'Leave policies, code of conduct, parental benefits, performance reviews.', color: 'from-blue-500 to-sky-600' },
  { id: 'IT', name: 'Information Technology', icon: Laptop, desc: 'Hardware orders, password security, VPN remote work, licensing.', color: 'from-emerald-500 to-teal-600' },
  { id: 'Finance', name: 'Finance & Payroll', icon: DollarSign, desc: 'Payroll processing dates, travel expenses, claim thresholds.', color: 'from-amber-500 to-orange-600' },
  { id: 'Marketing', name: 'Marketing & Brand', icon: Megaphone, desc: 'Brand assets, logo style, social media rules, PR contacts.', color: 'from-rose-500 to-pink-600' },
  { id: 'Operations', name: 'Operations & Facilities', icon: Building2, desc: 'Office hours, guest passes, security, fire safety, room booking.', color: 'from-fuchsia-500 to-purple-600' }
];

const SUGGESTED_QUESTIONS: Record<string, string[]> = {
  Auto: [
    "What is our annual leave allocation?",
    "What are the password security rules?",
    "When do salaries get credited?"
  ],
  HR: [
    "How many days of annual leave do I get?",
    "What is the company policy on maternity leave?",
    "How does the performance review rating scale work?"
  ],
  IT: [
    "How often do I need to change my password?",
    "What is the policy for using personal devices?",
    "What is the procedure to report a phishing email?"
  ],
  Finance: [
    "What day of the month is payroll processed?",
    "How long do I have to submit expense claims?",
    "What is the hotel budget limit for travel?"
  ],
  Marketing: [
    "What is the hex code of the primary brand color?",
    "What is the company policy on speaking to journalists?",
    "Where should I download slides and templates?"
  ],
  Operations: [
    "What are the standard hours the office is open?",
    "What should I do if I lose my office security badge?",
    "Where is the assembly point in case of a fire evacuation?"
  ]
};

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedDept, setSelectedDept] = useState<string>('Auto');
  const [input, setInput] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [activeClassifiedDept, setActiveClassifiedDept] = useState<string>('None');
  const [retrievedDocs, setRetrievedDocs] = useState<RetrievedDoc[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string>('');
  
  // Previous chats states
  const [threads, setThreads] = useState<SavedThread[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

  // Initialize or restore active thread on load
  useEffect(() => {
    const savedThread = localStorage.getItem('hr_rag_active_thread_id');
    if (savedThread) {
      setThreadId(savedThread);
      loadThreadHistory(savedThread, false);
    } else {
      const newId = 'thread_' + Math.random().toString(36).substring(2, 10);
      setThreadId(newId);
      localStorage.setItem('hr_rag_active_thread_id', newId);
    }
    fetchThreads();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Fetch threads list from backend
  const fetchThreads = async () => {
    try {
      const response = await fetch(`${backendUrl}/api/threads`);
      if (response.ok) {
        const data = await response.json();
        setThreads(data.threads || []);
      }
    } catch (err) {
      console.error('Failed to fetch past threads:', err);
    }
  };

  // Load a selected previous thread's conversation history
  const loadThreadHistory = async (targetId: string, closeModal: boolean = true) => {
    setIsLoadingHistory(true);
    try {
      const response = await fetch(`${backendUrl}/api/history/${targetId}`);
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
        setActiveClassifiedDept(data.classified_department || 'None');
        setRetrievedDocs(data.retrieved_docs || []);
        if (data.selected_department) {
          setSelectedDept(data.selected_department);
        }
        setThreadId(targetId);
        localStorage.setItem('hr_rag_active_thread_id', targetId);
        if (closeModal) setIsHistoryOpen(false);
      }
    } catch (err) {
      console.error('Failed to load thread history:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  // Start a new fresh chat session
  const startNewChat = () => {
    const newId = 'thread_' + Math.random().toString(36).substring(2, 10);
    setThreadId(newId);
    localStorage.setItem('hr_rag_active_thread_id', newId);
    setMessages([]);
    setRetrievedDocs([]);
    setActiveClassifiedDept('None');
    setIsHistoryOpen(false);
  };

  const handleSend = async (text: string) => {
    if (!text.trim() || isLoading) return;

    setError(null);
    const userMessage: ChatMessage = { role: 'user', content: text };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const historyPayload = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      const activeId = threadId || 'thread_' + Math.random().toString(36).substring(2, 10);

      const response = await fetch(`${backendUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          department: selectedDept,
          thread_id: activeId,
          history: historyPayload
        })
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: data.response
      };

      setMessages(prev => [...prev, assistantMessage]);
      setActiveClassifiedDept(data.classified_department);
      setRetrievedDocs(data.retrieved_docs || []);

      // Refresh threads list in background so new/updated thread appears
      fetchThreads();

    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Could not connect to the backend server. Make sure it is running.');
    } finally {
      setIsLoading(false);
    }
  };

  const currentIcon = () => {
    const dept = DEPARTMENTS.find(d => d.id === selectedDept);
    const IconComponent = dept ? dept.icon : Compass;
    return <IconComponent className="w-5 h-5" />;
  };

  return (
    <div className="flex h-screen w-full bg-[#080d19] text-slate-100 overflow-hidden font-sans relative pt-12 sm:pt-14 md:pt-16 pb-6">
      {/* Decorative Radial Backgrounds */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-900/10 blur-[120px] rounded-full pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-900/10 blur-[120px] rounded-full pointer-events-none"></div>

      {/* Main Grid Layout */}
      <div className="flex w-full h-full px-4 lg:px-6 gap-6 relative z-10">
        
        {/* Left Side: App Branding & Department Filter Panel */}
        <div className="w-[320px] shrink-0 hidden md:flex flex-col gap-4 h-full">
          {/* Logo Section */}
          <div className="glass-panel rounded-2xl p-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="font-bold text-lg leading-tight bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
                  ABC Solutions
                </h1>
                <p className="text-xs text-indigo-400 font-medium">HR Hybrid RAG Portal</p>
              </div>
            </div>
          </div>

          {/* New Chat & Past Chats Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={startNewChat}
              className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs transition-all shadow-md shadow-indigo-600/20 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Chat</span>
            </button>
            <button
              onClick={() => {
                fetchThreads();
                setIsHistoryOpen(true);
              }}
              className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-white/10 hover:border-indigo-500/40 text-slate-200 hover:text-white font-medium text-xs transition-all active:scale-95 cursor-pointer"
            >
              <History className="w-4 h-4 text-indigo-400" />
              <span>Past Chats</span>
              {threads.length > 0 && (
                <span className="ml-1 px-1.5 py-0.2 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-mono">
                  {threads.length}
                </span>
              )}
            </button>
          </div>

          {/* Department Selector */}
          <div className="glass-panel rounded-2xl p-5 flex-1 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between mb-4 shrink-0">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-indigo-400" />
                <h2 className="font-semibold text-sm tracking-wide uppercase text-slate-300">
                  Department Filter
                </h2>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">5 Manuals</span>
            </div>

            {/* List of department cards */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {DEPARTMENTS.map(dept => {
                const IconComponent = dept.icon;
                const isSelected = selectedDept === dept.id;
                return (
                  <button
                    key={dept.id}
                    onClick={() => {
                      setSelectedDept(dept.id);
                    }}
                    className={`w-full text-left p-3.5 rounded-xl transition-all duration-300 flex items-start gap-3 border ${
                      isSelected 
                        ? 'bg-slate-800/80 border-indigo-500/50 shadow-md shadow-indigo-500/5' 
                        : 'bg-slate-900/40 hover:bg-slate-850/60 border-white/5 hover:border-white/10'
                    }`}
                  >
                    <div className={`p-2 rounded-lg bg-gradient-to-br ${dept.color} shrink-0`}>
                      <IconComponent className="w-4 h-4 text-white" />
                    </div>
                    <div className="overflow-hidden">
                      <div className="flex items-center justify-between">
                        <span className={`font-semibold text-sm ${isSelected ? 'text-indigo-300' : 'text-slate-200'}`}>
                          {dept.name}
                        </span>
                        {isSelected && (
                          <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse"></div>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-normal line-clamp-2">
                        {dept.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Status Indicators */}
            <div className="mt-4 pt-3 border-t border-white/5 space-y-1.5 text-[11px] text-slate-400 shrink-0">
              <div className="flex items-center justify-between">
                <span>Vector Store</span>
                <span className="flex items-center gap-1 text-emerald-400">
                  <CheckCircle className="w-3.5 h-3.5" />
                  FAISS Local
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Memory & Sessions</span>
                <span className="flex items-center gap-1 text-cyan-400">
                  <CheckCircle className="w-3.5 h-3.5" />
                  Postgres (NeonDB)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Middle Area: Chat Feed */}
        <div className="flex-1 flex flex-col h-full glass-panel rounded-3xl overflow-hidden relative">
          {/* Top Panel Header */}
          <div className="p-4 border-b border-white/5 flex items-center justify-between bg-slate-900/20 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-slate-850 border border-white/5">
                {currentIcon()}
              </div>
              <div>
                <h2 className="font-semibold text-slate-200 flex items-center gap-2 text-sm md:text-base">
                  HR Portal Agent
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-900/60 text-indigo-300 border border-indigo-500/20 font-mono">
                    Groq LLM
                  </span>
                </h2>
                <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                  <span>Filter: <strong className="text-indigo-400">{DEPARTMENTS.find(d => d.id === selectedDept)?.name}</strong></span>
                  {threadId && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800/80 text-slate-400 border border-white/5">
                      Session: {threadId.substring(0, 15)}
                    </span>
                  )}
                </div>
              </div>
            </div>
            
            {/* Action buttons on header */}
            <div className="flex items-center gap-2">
              <button
                onClick={startNewChat}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs text-slate-200 hover:text-white transition-all cursor-pointer"
                title="Start a new chat"
              >
                <Plus className="w-3.5 h-3.5 text-indigo-400" />
                <span className="hidden sm:inline">New</span>
              </button>
              
              <button
                onClick={() => {
                  fetchThreads();
                  setIsHistoryOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-xs text-indigo-300 hover:text-indigo-200 transition-all cursor-pointer font-medium"
                title="View previous chats"
              >
                <History className="w-3.5 h-3.5 text-indigo-400" />
                <span>Past Chats</span>
                {threads.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-indigo-500/30 text-indigo-200 text-[10px]">
                    {threads.length}
                  </span>
                )}
              </button>

              {/* Mobile Department Selector Dropdown */}
              <div className="md:hidden">
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  {DEPARTMENTS.map(dept => (
                    <option key={dept.id} value={dept.id}>{dept.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center max-w-lg mx-auto text-center space-y-6">
                <div className="w-16 h-16 rounded-2xl bg-indigo-950/40 border border-indigo-500/20 flex items-center justify-center shadow-inner">
                  <Bot className="w-8 h-8 text-indigo-400" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-slate-200">Ask the Company Guidelines</h3>
                  <p className="text-sm text-slate-400">
                    Hello! I have loaded all 5 department guidelines for ABC Solutions. You can ask single or composite questions across departments, and your conversation will be saved automatically.
                  </p>
                </div>

                {/* Suggested Questions Grid */}
                <div className="w-full text-left space-y-3">
                  <span className="text-xs font-semibold text-slate-400 tracking-wider uppercase flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5" />
                    Suggested Prompts for {DEPARTMENTS.find(d => d.id === selectedDept)?.name}
                  </span>
                  <div className="grid grid-cols-1 gap-2">
                    {SUGGESTED_QUESTIONS[selectedDept]?.map((q, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSend(q)}
                        className="w-full text-left p-3.5 rounded-xl bg-slate-900/40 hover:bg-slate-800/80 border border-white/5 hover:border-indigo-500/20 text-xs font-medium text-slate-300 hover:text-white transition-all flex items-center justify-between group"
                      >
                        <span>{q}</span>
                        <ArrowRight className="w-3 h-3 text-slate-500 group-hover:text-indigo-400 transition-colors shrink-0 ml-2" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4 max-w-3xl mx-auto">
                {messages.map((msg, index) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div 
                      key={index} 
                      className={`flex gap-3.5 max-w-full animate-slide-in ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {/* Avatar */}
                      {!isUser && (
                        <div className="w-9 h-9 rounded-xl bg-indigo-900/60 border border-indigo-500/20 flex items-center justify-center shrink-0 shadow-md">
                          <Bot className="w-4.5 h-4.5 text-indigo-400" />
                        </div>
                      )}
                      
                      {/* Message Content */}
                      <div className={`p-4 rounded-2xl max-w-[85%] leading-relaxed text-sm ${
                        isUser 
                          ? 'bg-gradient-to-br from-indigo-500 to-blue-600 text-white rounded-tr-none font-medium' 
                          : 'bg-slate-900/70 border border-white/5 text-slate-200 rounded-tl-none shadow-sm'
                      }`}>
                        {msg.content.split('\n').map((line, i) => (
                          <p key={i} className={line.trim() === '' ? 'h-3' : 'mb-1.5 last:mb-0'}>
                            {line}
                          </p>
                        ))}
                      </div>

                      {isUser && (
                        <div className="w-9 h-9 rounded-xl bg-slate-800 border border-white/5 flex items-center justify-center shrink-0">
                          <User className="w-4.5 h-4.5 text-slate-300" />
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Loading skeleton */}
                {isLoading && (
                  <div className="flex gap-3.5 justify-start">
                    <div className="w-9 h-9 rounded-xl bg-indigo-900/60 border border-indigo-500/20 flex items-center justify-center shrink-0">
                      <Bot className="w-4.5 h-4.5 text-indigo-400" />
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-900/70 border border-white/5 rounded-tl-none shadow-sm flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-indigo-400 typing-dot"></span>
                      <span className="w-2 h-2 rounded-full bg-indigo-400 typing-dot"></span>
                      <span className="w-2 h-2 rounded-full bg-indigo-400 typing-dot"></span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Backend Error Alert */}
          {error && (
            <div className="mx-4 mb-2 p-3.5 rounded-xl bg-red-950/30 border border-red-500/20 flex items-start gap-2.5 text-xs text-red-300 max-w-3xl md:mx-auto md:w-full md:px-4">
              <AlertCircle className="w-4.5 h-4.5 text-red-400 shrink-0" />
              <div className="flex-1">
                <span className="font-semibold">Backend Connection Issue:</span> {error}
                <p className="mt-1 text-[11px] text-red-400/80">
                  Please verify that the FastAPI backend server is running locally on port 8000 and your GROQ_API_KEY and POSTGRES_URL are configured in your backend/.env file.
                </p>
              </div>
            </div>
          )}

          {/* Message Input Panel */}
          <div className="p-4 border-t border-white/5 bg-slate-900/20 shrink-0">
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                handleSend(input);
              }}
              className="max-w-3xl mx-auto flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Ask ${DEPARTMENTS.find(d => d.id === selectedDept)?.name}...`}
                disabled={isLoading}
                className="flex-1 bg-slate-900 border border-white/5 focus:border-indigo-500/50 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none transition-all focus:ring-1 focus:ring-indigo-500/20 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="p-3 bg-indigo-650 hover:bg-indigo-650/90 disabled:bg-slate-800/80 disabled:opacity-50 text-white rounded-xl transition-all shadow-md shadow-indigo-600/10 cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                {isLoading ? (
                  <Loader2 className="w-4.5 h-4.5 animate-spin" />
                ) : (
                  <Send className="w-4.5 h-4.5" />
                )}
              </button>
            </form>
            <p className="text-[10px] text-center text-slate-500 mt-2">
              Chats are automatically saved to your PostgreSQL (NeonDB) database. You can review them anytime using the <strong>Past Chats</strong> button.
            </p>
          </div>
        </div>

        {/* Right Side: RAG Retrieval Inspector Panel */}
        <div className="w-[340px] shrink-0 hidden xl:flex flex-col gap-4 h-full">
          <div className="glass-panel rounded-2xl p-5 flex-1 flex flex-col overflow-hidden">
            <div className="flex items-center gap-2 mb-3 shrink-0">
              <Database className="w-4.5 h-4.5 text-indigo-400" />
              <h2 className="font-bold text-sm tracking-wide uppercase text-slate-300">
                RAG Inspector
              </h2>
            </div>
            <p className="text-xs text-slate-400 leading-normal mb-4 shrink-0">
              Validate semantic search results, matching scores, and document sources used in this session.
            </p>

            {/* Diagnostics Stats */}
            <div className="space-y-2 mb-4 shrink-0">
              <div className="bg-slate-950/40 border border-white/5 rounded-xl p-3 flex justify-between items-center text-xs">
                <span className="text-slate-400 font-medium">Active Thread ID</span>
                <span className="text-indigo-300 font-mono text-[11px] truncate max-w-[170px]" title={threadId}>
                  {threadId || 'New Session'}
                </span>
              </div>
              <div className="bg-slate-950/40 border border-white/5 rounded-xl p-3 flex justify-between items-center text-xs">
                <span className="text-slate-400 font-medium">Resolved Department</span>
                <span className={`font-semibold font-mono px-2 py-0.5 rounded text-[10px] ${
                  activeClassifiedDept === 'None' 
                    ? 'bg-slate-800 text-slate-400' 
                    : 'bg-indigo-900/60 text-indigo-300 border border-indigo-500/20'
                }`}>
                  {activeClassifiedDept}
                </span>
              </div>
              <div className="bg-slate-950/40 border border-white/5 rounded-xl p-3 flex justify-between items-center text-xs">
                <span className="text-slate-400 font-medium">Retrieved Chunks</span>
                <span className="text-emerald-400 font-bold font-mono">
                  {retrievedDocs.length} Chunks
                </span>
              </div>
            </div>

            {/* Source Documents Feed */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide shrink-0">
                Source Document Chunks
              </div>
              {retrievedDocs.length === 0 ? (
                <div className="h-[200px] border border-dashed border-white/5 rounded-xl flex flex-col items-center justify-center text-slate-500 text-center p-4">
                  <Database className="w-6 h-6 text-slate-650 mb-2" />
                  <p className="text-xs">No active search sources.</p>
                  <p className="text-[10px] mt-1 text-slate-600">Ask a question to see the matching metadata chunks retrieved from FAISS.</p>
                </div>
              ) : (
                retrievedDocs.map((doc, idx) => (
                  <div key={idx} className="bg-slate-950/30 border border-white/5 rounded-xl p-3.5 space-y-2.5 animate-slide-in">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="flex items-center gap-1 text-indigo-400 font-medium font-mono">
                        <FileText className="w-3 h-3" />
                        {doc.metadata.source}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-400 border border-emerald-500/20 font-semibold font-mono">
                        Dept: {doc.metadata.department}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-350 leading-relaxed font-mono whitespace-pre-wrap bg-slate-950/60 p-2.5 rounded-lg max-h-[160px] overflow-y-auto border border-white/5">
                      {doc.content}
                    </div>
                    <div className="flex items-center justify-between text-[9px] text-slate-500">
                      <span className="text-emerald-400/80 flex items-center gap-0.5 font-medium">
                        <CheckCircle className="w-2.5 h-2.5" /> Checked Metadata
                      </span>
                      <span>Chunk {idx + 1}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

      </div>

      {/* PAST CHATS SLIDE-OUT MODAL / DRAWER */}
      {isHistoryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4 animate-fadeIn">
          <div className="bg-[#0f172a] border border-white/10 rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-white/10 flex items-center justify-between bg-slate-900/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-100 flex items-center gap-2">
                    Previous Chat Sessions
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-900/50 text-indigo-300 font-mono">
                      {threads.length} saved
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Click any conversation to reload it into your dashboard.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={startNewChat}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-all shadow-md shadow-indigo-600/20 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Start New Chat</span>
                </button>
                <button
                  onClick={() => setIsHistoryOpen(false)}
                  className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body: List of Previous Chats */}
            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {isLoadingHistory ? (
                <div className="h-48 flex flex-col items-center justify-center gap-2 text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
                  <span className="text-xs">Loading conversation history...</span>
                </div>
              ) : threads.length === 0 ? (
                <div className="h-48 border border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center text-slate-400 text-center p-6 space-y-2">
                  <MessageSquare className="w-8 h-8 text-slate-600" />
                  <p className="text-sm font-medium">No previous chats found.</p>
                  <p className="text-xs text-slate-500 max-w-sm">
                    Start asking questions to your HR agent and each conversation will automatically be saved here.
                  </p>
                </div>
              ) : (
                threads.map((t) => {
                  const isActive = t.thread_id === threadId;
                  return (
                    <div
                      key={t.thread_id}
                      onClick={() => loadThreadHistory(t.thread_id, true)}
                      className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center justify-between group ${
                        isActive
                          ? 'bg-indigo-950/40 border-indigo-500/60 shadow-lg shadow-indigo-500/5'
                          : 'bg-slate-900/50 hover:bg-slate-850/80 border-white/5 hover:border-indigo-500/30'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 overflow-hidden pr-3">
                        <div className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${
                          isActive 
                            ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30' 
                            : 'bg-slate-800 text-slate-400 group-hover:text-indigo-300'
                        }`}>
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <div className="overflow-hidden">
                          <div className="flex items-center gap-2">
                            <h4 className={`text-sm font-semibold truncate ${
                              isActive ? 'text-indigo-200' : 'text-slate-200 group-hover:text-white'
                            }`}>
                              {t.title}
                            </h4>
                            {isActive && (
                              <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-semibold border border-indigo-500/30 shrink-0">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                            <span className="flex items-center gap-1 font-mono text-[11px]">
                              <Clock className="w-3 h-3 text-slate-500" />
                              {t.message_count} messages
                            </span>
                            <span className="text-[11px] text-slate-500">•</span>
                            <span className="text-[11px] text-indigo-400 font-medium">
                              Dept: {t.department}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center text-slate-500 group-hover:text-indigo-400 transition-colors">
                        <ArrowRight className="w-4 h-4" />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-white/10 bg-slate-900/30 flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-cyan-400" />
                Persistent NeonDB Checkpointer
              </span>
              <button
                onClick={() => setIsHistoryOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
