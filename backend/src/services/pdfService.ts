import puppeteer from "puppeteer";
import { marked } from "marked";
import hljs from "highlight.js";
import { Conversation } from "./storageService.js";

// Custom marked renderer to output classes for highlight.js syntax highlighting
const renderer = new marked.Renderer();

// @ts-ignore – marked CJS types use old (code, infostring) signature; the new object form is ESM-only
renderer.code = (code: string, language: string | undefined): string => {
  const validLanguage = language && hljs.getLanguage(language) ? language : "plaintext";
  const highlighted = hljs.highlight(code, { language: validLanguage }).value;
  return `<pre><code class="hljs language-${validLanguage}">${highlighted}</code></pre>`;
};

// @ts-ignore – marked CJS types use old (header, body) signature
renderer.table = (header: string, body: string): string => {
  return `<div class="table-container"><table><thead>${header}</thead><tbody>${body}</tbody></table></div>`;
};

marked.use({ renderer });

export class PdfService {
  static async generate(conversation: Conversation): Promise<Buffer> {
    const title = conversation.title || "Shared Conversation";
    const dateStr = new Date(conversation.scrapedAt).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric"
    });

    // Generate Table of Contents items (select headers and user questions)
    let tocItemsHtml = "";
    let questionIndex = 1;
    conversation.messages.forEach((msg) => {
      if (msg.role === "user") {
        // Truncate user prompt for TOC
        const preview = msg.content.length > 50 ? msg.content.substring(0, 50) + "..." : msg.content;
        tocItemsHtml += `
          <div class="toc-item">
            <span class="toc-title">${questionIndex}. ${this.escapeHtml(preview)}</span>
            <span class="toc-dots"></span>
          </div>`;
        questionIndex++;
      }
    });

    // Generate messages HTML
    let messagesHtml = "";
    let turnIndex = 1;
    for (const msg of conversation.messages) {
      const parsedContent = await marked.parse(msg.content);
      const isUser = msg.role === "user";
      
      messagesHtml += `
        <div class="message-turn ${isUser ? "user-turn" : "assistant-turn"}">
          <div class="message-header">
            <div class="avatar">${isUser ? "U" : "AI"}</div>
            <div class="meta">
              <span class="sender-name">${isUser ? "User" : "Assistant"}</span>
              <span class="turn-num">#${turnIndex}</span>
            </div>
          </div>
          <div class="message-body markdown-content">
            ${parsedContent}
          </div>
        </div>`;
      turnIndex++;
    }

    // Build complete HTML
    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${this.escapeHtml(title)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Fira+Code:wght@400;500&display=swap');
    
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #1f2937;
      line-height: 1.6;
      margin: 0;
      padding: 0;
      font-size: 14px;
    }
    
    h1, h2, h3, h4, h5, h6 {
      color: #111827;
      font-weight: 600;
      margin-top: 1.5em;
      margin-bottom: 0.5em;
    }

    /* Cover Page */
    .cover-page {
      height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 60px;
      box-sizing: border-box;
      page-break-after: always;
      background: linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%);
    }
    .cover-header {
      font-size: 14px;
      font-weight: 600;
      color: #9ca3af;
      text-transform: uppercase;
      letter-spacing: 0.1em;
    }
    .cover-body {
      margin-top: auto;
      margin-bottom: auto;
    }
    .cover-title {
      font-size: 38px;
      font-weight: 700;
      line-height: 1.2;
      color: #111827;
      margin-bottom: 20px;
    }
    .cover-decorator {
      width: 80px;
      height: 6px;
      background-color: #2563eb;
      margin-bottom: 30px;
      border-radius: 3px;
    }
    .cover-subtitle {
      font-size: 18px;
      color: #4b5563;
      margin-bottom: 40px;
    }
    .cover-footer {
      display: flex;
      justify-content: space-between;
      border-top: 1px solid #e5e7eb;
      padding-top: 20px;
      font-size: 13px;
      color: #6b7280;
    }
    .meta-label {
      font-weight: 500;
      color: #374151;
    }

    /* Table of Contents */
    .toc-page {
      padding: 60px;
      page-break-after: always;
      box-sizing: border-box;
    }
    .toc-title-header {
      font-size: 24px;
      font-weight: 700;
      color: #111827;
      margin-bottom: 40px;
      border-bottom: 2px solid #e5e7eb;
      padding-bottom: 10px;
    }
    .toc-item {
      display: flex;
      align-items: baseline;
      margin-bottom: 15px;
      font-size: 14px;
    }
    .toc-title {
      color: #374151;
      font-weight: 500;
    }
    .toc-dots {
      flex-grow: 1;
      border-bottom: 1px dotted #d1d5db;
      margin: 0 10px;
    }

    /* Content Area */
    .content-area {
      padding: 40px 60px;
    }

    /* Message Turn styling - clean, Claude-like */
    .message-turn {
      margin-bottom: 40px;
      page-break-inside: avoid;
    }
    .user-turn {
      border-left: 4px solid #3b82f6;
      padding-left: 20px;
      background-color: #f8fafc;
      padding-top: 15px;
      padding-bottom: 15px;
      padding-right: 20px;
      border-radius: 0 8px 8px 0;
    }
    .assistant-turn {
      border-left: 4px solid #10b981;
      padding-left: 20px;
      padding-top: 15px;
      padding-bottom: 15px;
    }
    
    .message-header {
      display: flex;
      align-items: center;
      margin-bottom: 12px;
    }
    .avatar {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background-color: #e5e7eb;
      color: #4b5563;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 700;
      margin-right: 10px;
    }
    .user-turn .avatar {
      background-color: #dbeafe;
      color: #2563eb;
    }
    .assistant-turn .avatar {
      background-color: #d1fae5;
      color: #059669;
    }
    .meta {
      display: flex;
      align-items: center;
      font-size: 12px;
    }
    .sender-name {
      font-weight: 600;
      color: #374151;
      margin-right: 10px;
    }
    .turn-num {
      color: #9ca3af;
    }
    
    /* Markdown Styles */
    .markdown-content p {
      margin-top: 0;
      margin-bottom: 1em;
    }
    .markdown-content ul, .markdown-content ol {
      margin-top: 0;
      margin-bottom: 1em;
      padding-left: 20px;
    }
    .markdown-content li {
      margin-bottom: 0.25em;
    }
    
    /* Syntax Highlighting */
    pre {
      background-color: #1f2937;
      color: #f9fafb;
      padding: 16px;
      border-radius: 8px;
      overflow-x: auto;
      font-family: 'Fira Code', monospace;
      font-size: 12px;
      margin-top: 1em;
      margin-bottom: 1em;
    }
    code {
      font-family: 'Fira Code', monospace;
      font-size: 12px;
      background-color: #f3f4f6;
      color: #b91c1c;
      padding: 2px 4px;
      border-radius: 4px;
    }
    pre code {
      background-color: transparent;
      color: inherit;
      padding: 0;
      border-radius: 0;
    }
    
    /* Highlight.js Dark theme colors mapping */
    .hljs-comment, .hljs-quote { color: #9ca3af; font-style: italic; }
    .hljs-keyword, .hljs-selector-tag, .hljs-addition { color: #f472b6; font-weight: 500; }
    .hljs-number, .hljs-string, .hljs-meta, .hljs-symbol, .hljs-type, .hljs-template-tag, .hljs-name, .hljs-deletion { color: #34d399; }
    .hljs-title, .hljs-section, .hljs-attribute { color: #60a5fa; }
    .hljs-params, .hljs-variable, .hljs-template-variable { color: #fbbf24; }
    
    /* Tables */
    .table-container {
      overflow-x: auto;
      margin-top: 1em;
      margin-bottom: 1em;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
    }
    th, td {
      padding: 10px 12px;
      border-bottom: 1px solid #e5e7eb;
    }
    th {
      background-color: #f3f4f6;
      font-weight: 600;
      color: #374151;
    }
    tr:nth-child(even) td {
      background-color: #f9fafb;
    }

    /* Page Breaks */
    .page-break {
      page-break-after: always;
    }
  </style>
</head>
<body>
  
  <!-- Cover Page -->
  <div class="cover-page">
    <div class="cover-header">ChatGPT Conversation Export</div>
    <div class="cover-body">
      <div class="cover-title">${this.escapeHtml(title)}</div>
      <div class="cover-decorator"></div>
      <div class="cover-subtitle">Archived conversation log including users prompts, assistant replies, code blocks, and structured analysis.</div>
    </div>
    <div class="cover-footer">
      <div>
        <span class="meta-label">Date Generated:</span> ${dateStr}
      </div>
      <div>
        <span class="meta-label">Message Count:</span> ${conversation.messageCount} turns
      </div>
    </div>
  </div>

  <!-- Table of Contents -->
  <div class="toc-page">
    <div class="toc-title-header">Table of Contents</div>
    ${tocItemsHtml}
  </div>

  <!-- Main Messages Content -->
  <div class="content-area">
    ${messagesHtml}
  </div>

</body>
</html>
`;

    // Launch Puppeteer to generate PDF
    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"]
    });

    try {
      const page = await browser.newPage();
      await page.setContent(htmlContent, { waitUntil: "networkidle0" });
      
      const pdfBuffer = await page.pdf({
        format: "A4",
        margin: { top: "60px", bottom: "60px", left: "50px", right: "50px" },
        displayHeaderFooter: true,
        headerTemplate: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 8px; width: 100%; display: flex; justify-content: space-between; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; color: #9ca3af; padding-left: 40px; padding-right: 40px;">
            <span style="font-weight: 600;">ChatGPT Conversation Exporter</span>
            <span style="max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${title}</span>
          </div>`,
        footerTemplate: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 8px; width: 100%; display: flex; justify-content: space-between; border-top: 1px solid #e5e7eb; padding-top: 5px; color: #9ca3af; padding-left: 40px; padding-right: 40px;">
            <span>Generated on ${new Date().toLocaleDateString()}</span>
            <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
          </div>`,
        printBackground: true
      });

      return pdfBuffer;
    } finally {
      await browser.close();
    }
  }

  private static escapeHtml(str: string): string {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
}
