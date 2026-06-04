"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { 
  Sparkles, 
  Search, 
  Trash2, 
  ExternalLink, 
  ArrowRight, 
  Moon, 
  Sun, 
  Plus, 
  MessageSquare, 
  Calendar, 
  Hash,
  Compass
} from "lucide-react";

interface ConversationMeta {
  id: string;
  title: string;
  url: string;
  scrapedAt: number;
  messageCount: number;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export default function Home() {
  const [conversations, setConversations] = useState<ConversationMeta[]>([]);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Sync Dark Mode state
  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = saved === "dark" || (!saved && systemPrefersDark);
    setDarkMode(isDark);
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const toggleDarkMode = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  // Fetch saved conversations
  const fetchConversations = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/conversations`);
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } catch (err) {
      console.error("Failed to load conversations:", err);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  // Handle scrap submission
  const handleScrape = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_BASE_URL}/api/scrape`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to process shared conversation URL.");
      }

      setUrl("");
      // Refresh list
      await fetchConversations();
      
      // Redirect to the newly scraped conversation page
      const convId = data.conversation?.id;
      if (convId) {
        window.location.href = `/chat/${convId}`;
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  // Handle deletion
  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!confirm("Are you sure you want to delete this conversation?")) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/conversations/${id}/delete`);
      if (res.ok) {
        setConversations(conversations.filter(c => c.id !== id));
      } else {
        const data = await res.json();
        alert(data.error || "Failed to delete conversation.");
      }
    } catch (err) {
      alert("Failed to delete conversation due to server error.");
    }
  };

  // Filter conversations
  const filteredConversations = conversations.filter(c => 
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-background text-foreground selection:bg-accent-light selection:text-accent-primary">
      {/* Top Header */}
      <header className="border-b border-border py-4 px-6 md:px-12 flex justify-between items-center bg-card shadow-xs transition-colors duration-200">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-lg bg-accent-primary flex items-center justify-center text-white font-bold shadow-md shadow-amber-500/20">
            C
          </div>
          <span className="font-semibold text-lg tracking-tight">
            ChatExporter
          </span>
          <span className="text-xs bg-accent-light text-accent-primary px-2 py-0.5 rounded-full font-medium hidden sm:inline-block">
            Local v1.0
          </span>
        </div>

        <div className="flex items-center space-x-4">
          <button 
            onClick={toggleDarkMode}
            className="p-2 rounded-lg border border-border hover:bg-sidebar text-foreground/80 hover:text-foreground transition-colors duration-200"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12 md:py-16 flex flex-col justify-start">
        {/* Intro Hero */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground/90 mb-4 font-serif">
            ChatGPT Conversation Exporter
          </h1>
          <p className="text-lg text-foreground/75 max-w-2xl mx-auto">
            Paste a ChatGPT shared URL to extract the complete chat history, search keywords, review with AI, and download it as professional PDF, Word, or Markdown files.
          </p>
        </div>

        {/* URL Input Section */}
        <div className="w-full bg-card rounded-2xl border border-border p-6 md:p-8 shadow-sm mb-12 transition-colors duration-200">
          <form onSubmit={handleScrape} className="space-y-4">
            <div className="flex flex-col space-y-2">
              <label htmlFor="chatUrl" className="text-sm font-semibold text-foreground/85">
                Paste ChatGPT Shared Link
              </label>
              <div className="relative flex flex-col md:flex-row md:space-x-3 space-y-3 md:space-y-0">
                <input
                  type="url"
                  id="chatUrl"
                  placeholder="https://chatgpt.com/share/..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="flex-1 px-4 py-3 bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-accent-primary/50 text-foreground transition-all duration-200"
                  required
                />
                <button
                  type="submit"
                  disabled={loading || !url.trim()}
                  className="px-6 py-3 bg-accent-primary hover:bg-accent-hover text-white font-medium rounded-xl flex items-center justify-center space-x-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-md shadow-amber-500/10"
                >
                  {loading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Extracting...</span>
                    </>
                  ) : (
                    <>
                      <span>Import Chat</span>
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {error && (
            <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 rounded-xl text-sm font-medium flex items-start space-x-2">
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Saved List Section */}
        <div className="flex-1">
          <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-border pb-4 mb-6">
            <h2 className="text-xl font-bold tracking-tight text-foreground/90 font-serif mb-3 md:mb-0">
              Scraped Conversations
            </h2>
            
            {/* Search Bar */}
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3 top-2.5 text-foreground/45" size={16} />
              <input
                type="text"
                placeholder="Search local chats..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 bg-card border border-border rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-accent-primary text-foreground transition-all duration-200"
              />
            </div>
          </div>

          {filteredConversations.length === 0 ? (
            <div className="text-center py-16 bg-card rounded-2xl border border-dashed border-border flex flex-col items-center justify-center transition-colors duration-200">
              <Compass size={40} className="text-foreground/35 mb-3" />
              <p className="text-foreground/60 font-medium">
                {searchQuery ? "No matching conversations found." : "No scraped conversations yet."}
              </p>
              <p className="text-xs text-foreground/45 mt-1">
                {searchQuery ? "Try another search query." : "Paste a shared URL above to populate your dashboard."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-1">
              {filteredConversations.map((conv) => (
                <Link
                  key={conv.id}
                  href={`/chat/${conv.id}`}
                  className="group block bg-card hover:bg-sidebar border border-border p-5 rounded-2xl shadow-2xs hover:shadow-xs transition-all duration-200"
                >
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <h3 className="font-semibold text-lg text-foreground/95 group-hover:text-accent-primary transition-colors duration-200 line-clamp-1">
                        {conv.title}
                      </h3>
                      
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-foreground/60 font-medium">
                        <span className="flex items-center space-x-1">
                          <MessageSquare size={13} />
                          <span>{conv.messageCount} messages</span>
                        </span>
                        
                        <span className="flex items-center space-x-1">
                          <Calendar size={13} />
                          <span>{new Date(conv.scrapedAt).toLocaleDateString()}</span>
                        </span>

                        <span className="flex items-center space-x-1 text-foreground/40 max-w-xs truncate">
                          <Hash size={13} />
                          <span>ID: {conv.id}</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 pl-4">
                      <button
                        onClick={(e) => handleDelete(conv.id, e)}
                        className="p-2 rounded-lg text-foreground/40 hover:text-red-500 hover:bg-red-500/10 transition-all duration-200 cursor-pointer"
                        title="Delete chat log"
                      >
                        <Trash2 size={16} />
                      </button>
                      <div className="p-2 rounded-lg text-foreground/40 group-hover:text-accent-primary group-hover:bg-accent-light transition-all duration-200">
                        <ExternalLink size={16} />
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-8 text-center text-xs text-foreground/50 transition-colors duration-200">
        <p>ChatGPT Conversation Exporter &copy; {new Date().getFullYear()} &middot; Built for Personal Use</p>
      </footer>
    </div>
  );
}
