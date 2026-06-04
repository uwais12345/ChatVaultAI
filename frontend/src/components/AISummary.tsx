"use client";

import { useState } from "react";
import { 
  Sparkles, 
  FileText, 
  ListChecks, 
  BookOpen, 
  HelpCircle, 
  ChevronDown, 
  ChevronUp, 
  Check, 
  Copy 
} from "lucide-react";
import { marked } from "marked";

interface AISummaryProps {
  conversationId: string;
  initialData: {
    aiSummary?: string;
    aiKeyPoints?: string[];
    aiStudyNotes?: string;
    aiInterviewQuestions?: { question: string; answer: string }[];
  };
  onUpdate: (updatedFields: any) => void;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

type Tab = "summary" | "keypoints" | "notes" | "questions";

export default function AISummary({ conversationId, initialData, onUpdate }: AISummaryProps) {
  const [activeTab, setActiveTab] = useState<Tab>("summary");
  const [loadingFeature, setLoadingFeature] = useState<string | null>(null);
  const [openQuestionIdx, setOpenQuestionIdx] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (feature: Tab) => {
    setLoadingFeature(feature);
    try {
      const res = await fetch(`${API_BASE_URL}/api/conversations/${conversationId}/ai/${feature}`, {
        method: "POST"
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to generate ${feature}`);
      }

      // Map feature key to conversation field name
      const fieldMap: Record<Tab, string> = {
        summary: "aiSummary",
        keypoints: "aiKeyPoints",
        notes: "aiStudyNotes",
        questions: "aiInterviewQuestions"
      };

      onUpdate({ [fieldMap[feature]]: data.data });
    } catch (err: any) {
      alert(err.message || "Failed to contact Groq API. Make sure GROQ_API_KEY is configured.");
    } finally {
      setLoadingFeature(null);
    }
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error(err);
    }
  };

  const tabs = [
    { id: "summary" as const, label: "Summary", icon: FileText },
    { id: "keypoints" as const, label: "Key Points", icon: ListChecks },
    { id: "notes" as const, label: "Study Notes", icon: BookOpen },
    { id: "questions" as const, label: "Interview Q&A", icon: HelpCircle }
  ];

  return (
    <div className="bg-card rounded-2xl border border-border p-6 shadow-2xs space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold text-lg text-foreground/90 font-serif flex items-center space-x-1.5">
            <Sparkles size={18} className="text-amber-500 fill-amber-500/20" />
            <span>AI Revision Tool</span>
          </h3>
          <p className="text-xs text-foreground/50 mt-1">
            Analyze this chat using Llama 3 via Groq.
          </p>
        </div>
      </div>

      {/* Tabs list */}
      <div className="flex border-b border-border text-xs select-none overflow-x-auto whitespace-nowrap">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center space-x-1.5 px-3 pb-2.5 border-b-2 font-medium transition-all duration-150 cursor-pointer ${
                isActive 
                  ? "border-accent-primary text-accent-primary" 
                  : "border-transparent text-foreground/50 hover:text-foreground/80"
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panel */}
      <div className="min-h-[200px]">
        {/* Loading State */}
        {loadingFeature === activeTab ? (
          <div className="flex flex-col items-center justify-center py-12 space-y-3">
            <div className="w-8 h-8 border-3 border-accent-light border-t-accent-primary rounded-full animate-spin" />
            <div className="text-center space-y-1">
              <p className="text-xs font-semibold text-foreground/80">Groq is thinking...</p>
              <p className="text-[10px] text-foreground/45">Extracting key insights via Llama-3.3-70b</p>
            </div>
          </div>
        ) : (
          <>
            {/* 1. Summary Tab */}
            {activeTab === "summary" && (
              <div className="space-y-4">
                {initialData.aiSummary ? (
                  <div className="space-y-3">
                    <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">
                      {initialData.aiSummary}
                    </p>
                    <button
                      onClick={() => handleCopyText(initialData.aiSummary || "")}
                      className="text-xs text-foreground/45 hover:text-accent-primary flex items-center gap-1 cursor-pointer"
                    >
                      {copied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                      <span>{copied ? "Copied" : "Copy Summary"}</span>
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-xs text-foreground/50 mb-4">No summary generated yet.</p>
                    <button
                      onClick={() => handleGenerate("summary")}
                      className="px-4 py-2 bg-accent-primary hover:bg-accent-hover text-white text-xs font-medium rounded-lg shadow-sm shadow-amber-500/10 cursor-pointer"
                    >
                      Generate Summary
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 2. Key Points Tab */}
            {activeTab === "keypoints" && (
              <div className="space-y-4">
                {initialData.aiKeyPoints && initialData.aiKeyPoints.length > 0 ? (
                  <div className="space-y-4">
                    <ul className="space-y-2.5">
                      {initialData.aiKeyPoints.map((pt, i) => (
                        <li key={i} className="flex items-start text-sm text-foreground/85 leading-relaxed">
                          <span className="text-amber-500 font-bold mr-2 select-none">&bull;</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      onClick={() => handleCopyText(initialData.aiKeyPoints?.join("\n") || "")}
                      className="text-xs text-foreground/45 hover:text-accent-primary flex items-center gap-1 cursor-pointer"
                    >
                      {copied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                      <span>{copied ? "Copied" : "Copy Takeaways"}</span>
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-xs text-foreground/50 mb-4">No key points generated yet.</p>
                    <button
                      onClick={() => handleGenerate("keypoints")}
                      className="px-4 py-2 bg-accent-primary hover:bg-accent-hover text-white text-xs font-medium rounded-lg shadow-sm shadow-amber-500/10 cursor-pointer"
                    >
                      Extract Key Takeaways
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 3. Study Notes Tab */}
            {activeTab === "notes" && (
              <div className="space-y-4">
                {initialData.aiStudyNotes ? (
                  <div className="space-y-3">
                    <div 
                      className="prose dark:prose-invert max-w-none text-xs text-foreground/80 leading-relaxed
                        prose-headings:font-serif prose-headings:font-bold prose-headings:text-foreground/90 prose-headings:mt-4 prose-headings:mb-2
                        prose-headings:text-sm prose-ul:list-disc prose-ul:pl-4 prose-ul:mb-3
                        prose-code:text-[#b91c1c] dark:prose-code:text-[#f472b6] prose-code:bg-sidebar prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-[10px]
                        prose-pre:bg-sidebar prose-pre:p-3 prose-pre:rounded-lg prose-pre:overflow-x-auto"
                      dangerouslySetInnerHTML={{ __html: marked.parse(initialData.aiStudyNotes) as string }}
                    />
                    <button
                      onClick={() => handleCopyText(initialData.aiStudyNotes || "")}
                      className="text-xs text-foreground/45 hover:text-accent-primary flex items-center gap-1 cursor-pointer"
                    >
                      {copied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                      <span>{copied ? "Copied" : "Copy Markdown Notes"}</span>
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-xs text-foreground/50 mb-4">No study notes generated yet.</p>
                    <button
                      onClick={() => handleGenerate("notes")}
                      className="px-4 py-2 bg-accent-primary hover:bg-accent-hover text-white text-xs font-medium rounded-lg shadow-sm shadow-amber-500/10 cursor-pointer"
                    >
                      Generate Study Notes
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 4. Interview Q&A Tab */}
            {activeTab === "questions" && (
              <div className="space-y-4">
                {initialData.aiInterviewQuestions && initialData.aiInterviewQuestions.length > 0 ? (
                  <div className="space-y-3">
                    {initialData.aiInterviewQuestions.map((q, i) => {
                      const isOpen = openQuestionIdx === i;
                      return (
                        <div key={i} className="border border-border/80 rounded-xl overflow-hidden bg-background">
                          <button
                            onClick={() => setOpenQuestionIdx(isOpen ? null : i)}
                            className="w-full flex items-center justify-between p-3.5 text-left text-xs font-semibold text-foreground hover:bg-sidebar transition-colors duration-150 cursor-pointer"
                          >
                            <span className="line-clamp-2 pr-4">{q.question}</span>
                            {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                          
                          {isOpen && (
                            <div className="p-3.5 border-t border-border bg-card text-xs text-foreground/80 leading-relaxed">
                              <p className="font-semibold text-[10px] text-emerald-500 uppercase tracking-wider mb-1 select-none">Suggested Answer</p>
                              <p className="whitespace-pre-wrap">{q.answer}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-xs text-foreground/50 mb-4">No interview questions generated yet.</p>
                    <button
                      onClick={() => handleGenerate("questions")}
                      className="px-4 py-2 bg-accent-primary hover:bg-accent-hover text-white text-xs font-medium rounded-lg shadow-sm shadow-amber-500/10 cursor-pointer"
                    >
                      Generate Q&A Cards
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
