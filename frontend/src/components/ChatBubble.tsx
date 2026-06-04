"use client";

import { useEffect, useState } from "react";
import { marked, type Tokens } from "marked";
import hljs from "highlight.js";
import { Copy, Check, MessageSquare } from "lucide-react";
import "highlight.js/styles/github-dark.css";

// Configure marked with highlight.js syntax highlighting
const renderer = new marked.Renderer();
renderer.code = ({ text, lang }: { text: string; lang?: string }): string => {
  const validLanguage = lang && hljs.getLanguage(lang) ? lang : "plaintext";
  const highlighted = hljs.highlight(text, { language: validLanguage }).value;
  
  // Custom wrapper with language label and copy button
  return `
    <div class="code-block-wrapper my-4 rounded-lg overflow-hidden border border-border">
      <div class="code-block-header flex justify-between items-center px-4 py-1.5 bg-[#252526] text-[#c5c5c5] text-xs font-mono select-none border-b border-[#333]">
        <span>${validLanguage}</span>
        <button class="copy-code-btn hover:text-white flex items-center gap-1 transition-colors duration-150 cursor-pointer" data-code="${encodeURIComponent(text)}">
          Copy
        </button>
      </div>
      <pre class="hljs p-4 overflow-x-auto bg-[#1e1e1e] font-mono text-sm leading-relaxed"><code class="hljs language-${validLanguage}">${highlighted}</code></pre>
    </div>
  `;
};

// Custom table renderer — marked v12 passes the full token object, not pre-rendered strings
renderer.table = (token: Tokens.Table): string => {
  const headerCells = token.header
    .map(cell => `<th class="px-3 py-2 text-left">${cell.text}</th>`)
    .join("");
  const bodyRows = token.rows
    .map(row => {
      const cells = row.map(cell => `<td class="px-3 py-2">${cell.text}</td>`).join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");
  return `
    <div class="table-container my-4 overflow-x-auto rounded-lg border border-border">
      <table class="w-full text-left border-collapse text-sm">
        <thead class="bg-sidebar font-semibold border-b border-border"><tr>${headerCells}</tr></thead>
        <tbody class="divide-y divide-border">${bodyRows}</tbody>
      </table>
    </div>
  `;
};

marked.use({ renderer });

interface ChatBubbleProps {
  role: "user" | "assistant";
  content: string;
  index: number;
}

export default function ChatBubble({ role, content, index }: ChatBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [htmlContent, setHtmlContent] = useState("");

  useEffect(() => {
    // Generate HTML from markdown
    const getHtml = async () => {
      const parsed = await marked.parse(content);
      setHtmlContent(parsed);
    };
    getHtml();
  }, [content]);

  // Handle code block copy buttons inside dangerouslySetInnerHTML
  useEffect(() => {
    if (!htmlContent) return;

    const handleCopyClick = async (e: Event) => {
      const target = e.currentTarget as HTMLButtonElement;
      const rawCode = decodeURIComponent(target.getAttribute("data-code") || "");
      
      try {
        await navigator.clipboard.writeText(rawCode);
        target.textContent = "Copied!";
        target.classList.add("text-emerald-400");
        setTimeout(() => {
          target.textContent = "Copy";
          target.classList.remove("text-emerald-400");
        }, 2000);
      } catch (err) {
        console.error("Failed to copy code block:", err);
      }
    };

    // Find all copy buttons in code blocks
    const buttons = document.querySelectorAll(`.msg-turn-${index} .copy-code-btn`);
    buttons.forEach(btn => btn.addEventListener("click", handleCopyClick));

    return () => {
      buttons.forEach(btn => btn.removeEventListener("click", handleCopyClick));
    };
  }, [htmlContent, index]);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text:", err);
    }
  };

  const isUser = role === "user";

  return (
    <div className={`flex flex-col ${isUser ? "items-end" : "items-start"} mb-8 msg-turn-${index}`}>
      {/* Sender Header */}
      <div className="flex items-center space-x-2 mb-2 px-1 text-xs text-foreground/50 font-medium select-none">
        <span className={`w-2 h-2 rounded-full ${isUser ? "bg-amber-500" : "bg-emerald-500"}`} />
        <span>{isUser ? "User" : "Assistant"}</span>
        <span>&middot;</span>
        <span>#{index + 1}</span>
      </div>

      {/* Message Container */}
      <div className="relative group max-w-full md:max-w-3xl w-full">
        {isUser ? (
          // User Message
          <div className="bg-user-bubble border border-border/80 px-5 py-4 rounded-2xl text-foreground leading-relaxed whitespace-pre-wrap shadow-xs">
            {content}
          </div>
        ) : (
          // Assistant Message
          <div className="bg-card border border-border/50 px-6 py-5 rounded-2xl text-foreground leading-relaxed shadow-2xs">
            {/* HTML Render */}
            <div 
              className="prose dark:prose-invert max-w-none text-foreground/90 
                prose-p:mb-4 prose-p:leading-relaxed 
                prose-headings:font-serif prose-headings:font-bold prose-headings:text-foreground/95 prose-headings:mt-6 prose-headings:mb-3
                prose-h1:text-2xl prose-h2:text-xl prose-h3:text-lg
                prose-ul:list-disc prose-ul:pl-6 prose-ul:mb-4
                prose-ol:list-decimal prose-ol:pl-6 prose-ol:mb-4
                prose-li:mb-1
                prose-table:w-full prose-table:text-left prose-table:border-collapse
                prose-th:p-3 prose-th:bg-sidebar prose-th:font-semibold prose-th:border-b prose-th:border-border
                prose-td:p-3 prose-td:border-b prose-td:border-border
                prose-code:text-[#b91c1c] dark:prose-code:text-[#f472b6] prose-code:bg-sidebar prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-xs prose-code:font-mono
                prose-pre:p-0 prose-pre:bg-transparent"
              dangerouslySetInnerHTML={{ __html: htmlContent }}
            />
          </div>
        )}

        {/* Floating actions */}
        <button
          onClick={handleCopyText}
          className="absolute right-3 top-3 opacity-0 group-hover:opacity-100 p-1.5 rounded-lg border border-border bg-card text-foreground/50 hover:text-foreground hover:bg-sidebar shadow-xs transition-all duration-200 cursor-pointer"
          title="Copy full message markdown"
        >
          {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
        </button>
      </div>
    </div>
  );
}
