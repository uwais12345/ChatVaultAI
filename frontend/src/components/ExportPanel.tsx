"use client";

import { useState } from "react";
import { FileText, Download, Check, Sparkles } from "lucide-react";

interface ExportPanelProps {
  conversationId: string;
  title: string;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export default function ExportPanel({ conversationId, title }: ExportPanelProps) {
  const [downloadingFormat, setDownloadingFormat] = useState<string | null>(null);

  const handleDownload = async (format: "pdf" | "docx" | "md") => {
    setDownloadingFormat(format);
    try {
      const url = `${API_BASE_URL}/api/conversations/${conversationId}/export/${format}`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Failed to generate ${format.toUpperCase()}`);
      }

      // Read header filename or build a fallback
      let filename = `${title.replace(/[^a-zA-Z0-9]/g, "_").substring(0, 50)}_export.${format}`;
      const disposition = res.headers.get("content-disposition");
      if (disposition) {
        const matches = /filename="([^"]+)"/.exec(disposition);
        if (matches && matches[1]) {
          filename = matches[1];
        }
      }

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error(err);
      alert(`Error exporting conversation as ${format.toUpperCase()}. Please try again.`);
    } finally {
      setDownloadingFormat(null);
    }
  };

  const formats = [
    {
      id: "pdf" as const,
      name: "Professional PDF",
      description: "Includes Cover Page, Table of Contents, syntax highlighting, page numbers, and print-ready typography.",
      icon: "pdf"
    },
    {
      id: "docx" as const,
      name: "Microsoft Word (DOCX)",
      description: "Fully editable Word document, cleanly mapped to headings, lists, tables, and borders around code blocks.",
      icon: "word"
    },
    {
      id: "md" as const,
      name: "Markdown (.md)",
      description: "Clean plain-text formatting with original code fencing and layout. Best for notes or importing into other tools.",
      icon: "markdown"
    }
  ];

  return (
    <div className="bg-card rounded-2xl border border-border p-6 shadow-2xs space-y-6">
      <div>
        <h3 className="font-bold text-lg text-foreground/90 font-serif flex items-center space-x-2">
          <span>Export Document</span>
        </h3>
        <p className="text-xs text-foreground/50 mt-1">
          Compile and download your conversation in various formats.
        </p>
      </div>

      <div className="space-y-4">
        {formats.map((fmt) => {
          const isCurrent = downloadingFormat === fmt.id;
          return (
            <div 
              key={fmt.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-background border border-border/80 rounded-xl hover:border-accent-primary/45 transition-colors duration-200 gap-4"
            >
              <div className="space-y-1">
                <h4 className="font-semibold text-sm text-foreground/90 flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${fmt.id === "pdf" ? "bg-red-500" : fmt.id === "docx" ? "bg-blue-500" : "bg-gray-500"}`} />
                  {fmt.name}
                </h4>
                <p className="text-xs text-foreground/60 leading-relaxed max-w-sm">
                  {fmt.description}
                </p>
              </div>

              <button
                onClick={() => handleDownload(fmt.id)}
                disabled={downloadingFormat !== null}
                className="self-start sm:self-center px-4 py-2 bg-foreground text-background hover:bg-foreground/90 font-medium rounded-lg text-xs flex items-center justify-center space-x-1.5 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isCurrent ? (
                  <>
                    <div className="w-3.5 h-3.5 border border-background/30 border-t-background rounded-full animate-spin" />
                    <span>Building...</span>
                  </>
                ) : (
                  <>
                    <Download size={13} />
                    <span>Download</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
