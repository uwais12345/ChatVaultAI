import puppeteer from "puppeteer";
import TurndownService from "turndown";
// @ts-ignore
import { gfm } from "turndown-plugin-gfm";
import { Conversation, Message } from "./storageService.js";

// Initialize turndown service for HTML to Markdown conversion
const turndownService = new TurndownService({
  headingStyle: "atx",
  codeBlockStyle: "fenced",
  emDelimiter: "*"
});
turndownService.use(gfm);

// Custom rules for turndown to clean up code blocks and copy buttons
turndownService.addRule("cleanCodeBlocks", {
  filter: ["pre"],
  replacement: function (content, node) {
    const codeEl = node.querySelector("code");
    if (!codeEl) return content;
    
    // Attempt to detect language from class
    let lang = "";
    const className = codeEl.getAttribute("class") || "";
    const langMatch = className.match(/language-(\w+)/) || className.match(/hljs\s+(\w+)/);
    if (langMatch) {
      lang = langMatch[1];
    }
    
    // Get raw code text (ignoring HTML tags inside <code>)
    const codeText = codeEl.textContent || "";
    return `\n\`\`\`${lang}\n${codeText.trim()}\n\`\`\`\n`;
  }
});

export class ScraperService {
  static validateUrl(urlStr: string): boolean {
    try {
      const url = new URL(urlStr);
      const isDomainValid = 
        url.hostname === "chatgpt.com" || 
        url.hostname === "chat.openai.com" || 
        url.hostname.endsWith(".chatgpt.com");
      const isPathValid = url.pathname.startsWith("/share/");
      return isDomainValid && isPathValid;
    } catch {
      return false;
    }
  }

  static extractShareId(urlStr: string): string | null {
    try {
      const url = new URL(urlStr);
      const parts = url.pathname.split("/");
      // Pathname is /share/:id
      const shareIndex = parts.indexOf("share");
      if (shareIndex !== -1 && parts[shareIndex + 1]) {
        return parts[shareIndex + 1];
      }
      return null;
    } catch {
      return null;
    }
  }

  static async scrape(urlStr: string): Promise<Conversation> {
    if (!this.validateUrl(urlStr)) {
      throw new Error("Invalid ChatGPT share URL. Must start with https://chatgpt.com/share/ or https://chat.openai.com/share/");
    }

    const shareId = this.extractShareId(urlStr);
    if (!shareId) {
      throw new Error("Could not extract share ID from URL");
    }

    // Launch puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-blink-features=AutomationControlled"
      ]
    });

    try {
      const page = await browser.newPage();
      
      // Set realistic headers
      await page.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      );
      await page.setViewport({ width: 1280, height: 800 });

      // Navigate
      await page.goto(urlStr, { waitUntil: "networkidle2", timeout: 30000 });

      // Check if page contains cloudflare protection or is 404
      const title = await page.title();
      if (title.includes("Attention Required!") || title.includes("Cloudflare")) {
        throw new Error("Access blocked by Cloudflare protection. Headless browser scraping is restricted.");
      }

      // First pass: try parsing __NEXT_DATA__
      const nextDataContent = await page.evaluate(() => {
        const script = document.getElementById("__NEXT_DATA__");
        return script ? script.textContent : null;
      });

      if (nextDataContent) {
        try {
          const parsed = JSON.parse(nextDataContent);
          const serverResponse = parsed?.props?.pageProps?.serverResponse;
          const data = serverResponse?.data;
          
          if (data && data.mapping) {
            const chatTitle = data.title || "Shared Conversation";
            const nodes = Object.values(data.mapping) as any[];
            const messagesWithTime = nodes
              .filter(node => node.message && node.message.content && node.message.content.parts)
              .map(node => {
                const role = node.message.author?.role;
                const contentParts = node.message.content.parts;
                const textContent = contentParts
                  .map((part: any) => typeof part === "string" ? part : "")
                  .join("");
                
                return {
                  role: role as "user" | "assistant" | "system",
                  content: textContent,
                  createTime: node.message.create_time || 0
                };
              })
              .filter(msg => msg.role === "user" || msg.role === "assistant")
              .sort((a, b) => a.createTime - b.createTime);

            if (messagesWithTime.length > 0) {
              const messages: Message[] = messagesWithTime.map(m => ({
                role: m.role as "user" | "assistant",
                content: m.content
              }));

              return {
                id: shareId,
                title: chatTitle,
                url: urlStr,
                scrapedAt: Date.now(),
                messageCount: messages.length,
                messages
              };
            }
          }
        } catch (e) {
          console.warn("Failed to parse __NEXT_DATA__, falling back to DOM scraping:", e);
        }
      }

      // Second pass: scrape DOM directly
      // Wait for chat content (either markdown container or turns)
      try {
        await page.waitForSelector('[data-message-author-role], .markdown', { timeout: 10000 });
      } catch {
        throw new Error("Timeout waiting for conversation elements. The shared chat page structure might have changed or page failed to load.");
      }

      const domData = await page.evaluate(() => {
        const titleEl = document.querySelector("h1") || document.querySelector("title");
        const title = titleEl ? titleEl.textContent?.trim() || "Shared Conversation" : "Shared Conversation";

        // Find elements with author role
        const roleEls = Array.from(document.querySelectorAll("[data-message-author-role]"));
        
        const extracted = roleEls.map(el => {
          const role = el.getAttribute("data-message-author-role") || "user";
          
          // Locate the message container
          // For ChatGPT, Assistant messages have class "markdown". User messages might not.
          const markdownContainer = el.querySelector(".markdown") || el;
          
          // Clone the container to clean up SVGs/buttons/copy buttons
          const clone = markdownContainer.cloneNode(true) as HTMLElement;
          
          // Remove elements we don't want (copy button headers, etc.)
          clone.querySelectorAll("button").forEach(btn => btn.remove());
          clone.querySelectorAll("svg").forEach(svg => svg.remove());
          
          // Extract internal HTML for assistant (since assistant has lists, tables, code blocks)
          // For user, plain text or simple HTML is fine
          return {
            role: role === "assistant" ? "assistant" : "user",
            html: clone.innerHTML,
            text: clone.textContent?.trim() || ""
          };
        });

        return { title, messages: extracted };
      });

      if (!domData.messages || domData.messages.length === 0) {
        throw new Error("No messages found in the shared page DOM.");
      }

      const messages: Message[] = domData.messages.map(msg => {
        let content = "";
        if (msg.role === "assistant") {
          // Convert assistant HTML back to Markdown
          content = turndownService.turndown(msg.html).trim();
        } else {
          // User messages are parsed as simple markdown or plain text
          content = msg.text;
        }
        
        return {
          role: msg.role as "user" | "assistant",
          content
        };
      });

      return {
        id: shareId,
        title: domData.title,
        url: urlStr,
        scrapedAt: Date.now(),
        messageCount: messages.length,
        messages
      };

    } finally {
      await browser.close();
    }
  }
}
