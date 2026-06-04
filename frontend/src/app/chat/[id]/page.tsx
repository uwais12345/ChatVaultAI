"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { 
  ArrowLeft, 
  Search, 
  Moon, 
  Sun, 
  PanelRightClose, 
  PanelRightOpen,
  MessageSquare,
  Calendar,
  ExternalLink,
  Loader2
} from "lucide-react";
import ChatBubble from "@/components/ChatBubble";
import ExportPanel from "@/components/ExportPanel";
import AISummary from "@/components/AISummary";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface Conversation {
  id: string;
  title: string;
  url: string;
  scrapedAt: number;
  messageCount: number;
  messages: Message[];
  aiSummary?: string;
  aiKeyPoints?: string[];
  aiStudyNotes?: string;
  aiInterviewQuestions?: { question: string; answer: string }[];
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export default function ChatView() {
  const params = useParams();
  const id = params.id as string;

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [showSidePanel, setShowSidePanel] = useState(true);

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

  // Fetch conversation data
  useEffect(() => {
    const fetchChat = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/conversations/${id}`);
        if (!res.ok) {
          throw new Error("Failed to load this conversation. It might have been deleted.");
        }
        const data = await res.json();
        setConversation(data.conversation);
      } catch (err: any) {
        setError(err.message || "An unexpected error occurred.");
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchChat();
    }
  }, [id]);

  // Handle updates from AI features
  const handleUpdate = (updatedFields: any) => {
    if (!conversation) return;
    setConversation({
      ...conversation,
      ...updatedFields
    });
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen bg-background text-foreground">
        <Loader2 className="w-8 h-8 animate-spin text-accent-primary mb-2" />
        <p className="text-sm font-medium text-foreground/60">Loading conversation history...</p>
      </div>
    );
  }

  if (error || !conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen bg-background text-foreground px-6 text-center">
        <h2 className="text-2xl font-bold font-serif mb-2">Something went wrong</h2>
        <p className="text-sm text-foreground/60 max-w-sm mb-6">{error || "Could not retrieve the requested conversation log."}</p>
        <Link 
          href="/" 
          className="px-5 py-2.5 bg-accent-primary hover:bg-accent-hover text-white font-medium rounded-lg text-sm shadow-xs transition-colors duration-150"
        >
          Return to Dashboard
        </Link>
      </div>
    );
  }

  // Filter messages based on search query
  const filteredMessages = conversation.messages.map((msg, idx) => ({ ...msg, originalIndex: idx }))
    .filter(msg => 
      msg.content.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const dateStr = new Date(conversation.scrapedAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric"
  });

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-background text-foreground transition-colors duration-200">
      {/* Top Navigation */}
      <header className="border-b border-border py-3 px-6 flex justify-between items-center bg-card shadow-xs transition-colors duration-200 select-none">
        <div className="flex items-center space-x-4">
          <Link 
            href="/" 
            className="p-2 rounded-lg border border-border hover:bg-sidebar text-foreground/75 hover:text-foreground transition-colors duration-150"
            title="Back to Dashboard"
          >
            <ArrowLeft size={16} />
          </Link>
          <div className="flex flex-col">
            <h1 className="font-serif font-bold text-sm md:text-base text-foreground/95 max-w-[280px] sm:max-w-md md:max-w-xl truncate">
              {conversation.title}
            </h1>
            <div className="flex items-center space-x-2 text-[10px] text-foreground/50">
              <span className="flex items-center gap-0.5"><MessageSquare size={10} />{conversation.messageCount} turns</span>
              <span>&bull;</span>
              <span className="flex items-center gap-0.5"><Calendar size={10} />{dateStr}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* External original chat link */}
          <a 
            href={conversation.url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-lg border border-border hover:bg-sidebar text-foreground/75 hover:text-foreground hidden sm:flex items-center space-x-1 text-xs transition-colors duration-150"
          >
            <span>Original Link</span>
            <ExternalLink size={12} />
          </a>

          {/* Theme toggle */}
          <button 
            onClick={toggleDarkMode}
            className="p-2 rounded-lg border border-border hover:bg-sidebar text-foreground/75 hover:text-foreground transition-colors duration-150"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {/* Toggle Side Panel */}
          <button 
            onClick={() => setShowSidePanel(!showSidePanel)}
            className="p-2 rounded-lg border border-border hover:bg-sidebar text-foreground/75 hover:text-foreground transition-colors duration-150"
            title={showSidePanel ? "Collapse side panel" : "Expand side panel"}
          >
            {showSidePanel ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Side: Message turns (Scrollable) */}
        <div className="flex-1 overflow-y-auto px-6 py-8 md:px-12 md:py-12 flex flex-col justify-start">
          <div className="max-w-3xl w-full mx-auto space-y-6">
            
            {/* Search filter in chat */}
            <div className="relative w-full mb-8 select-none">
              <Search className="absolute left-3.5 top-3 text-foreground/40" size={16} />
              <input
                type="text"
                placeholder="Search words inside conversation..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-card border border-border rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-accent-primary text-foreground transition-all duration-200"
              />
              {searchQuery && (
                <div className="absolute right-3.5 top-3 text-[10px] bg-accent-light text-accent-primary px-1.5 py-0.5 rounded font-semibold">
                  Found {filteredMessages.length} results
                </div>
              )}
            </div>

            {/* Empty filter message */}
            {filteredMessages.length === 0 ? (
              <div className="text-center py-16 bg-card rounded-2xl border border-dashed border-border flex flex-col items-center justify-center transition-colors duration-200">
                <Search size={32} className="text-foreground/35 mb-2" />
                <p className="text-foreground/60 text-sm font-semibold">No results match your search.</p>
                <p className="text-xs text-foreground/45 mt-0.5">Try clearing the search query or look for another keyword.</p>
              </div>
            ) : (
              /* Chat bubbles list */
              filteredMessages.map((msg) => (
                <ChatBubble 
                  key={msg.originalIndex}
                  role={msg.role}
                  content={msg.content}
                  index={msg.originalIndex}
                />
              ))
            )}
          </div>
        </div>

        {/* Right Side: Tools & Exporters Panel */}
        {showSidePanel && (
          <aside className="w-full lg:w-96 border-l border-border bg-sidebar overflow-y-auto p-6 hidden lg:block space-y-6 transition-all duration-200">
            <ExportPanel 
              conversationId={conversation.id}
              title={conversation.title}
            />
            <AISummary 
              conversationId={conversation.id}
              initialData={{
                aiSummary: conversation.aiSummary,
                aiKeyPoints: conversation.aiKeyPoints,
                aiStudyNotes: conversation.aiStudyNotes,
                aiInterviewQuestions: conversation.aiInterviewQuestions
              }}
              onUpdate={handleUpdate}
            />
          </aside>
        )}
      </div>

      {/* Floating Bottom Drawer for Mobile/Tablet layout if side panel is closed or screen is small */}
      {showSidePanel && (
        <div className="border-t border-border bg-sidebar p-6 lg:hidden space-y-6 max-h-[50vh] overflow-y-auto select-none">
          <ExportPanel 
            conversationId={conversation.id}
            title={conversation.title}
          />
          <AISummary 
            conversationId={conversation.id}
            initialData={{
              aiSummary: conversation.aiSummary,
              aiKeyPoints: conversation.aiKeyPoints,
              aiStudyNotes: conversation.aiStudyNotes,
              aiInterviewQuestions: conversation.aiInterviewQuestions
            }}
            onUpdate={handleUpdate}
          />
        </div>
      )}
    </div>
  );
}
