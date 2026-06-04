import { Router, Request, Response } from "express";
import { ScraperService } from "../services/scraperService.js";
import { StorageService } from "../services/storageService.js";
import { PdfService } from "../services/pdfService.js";
import { DocxService } from "../services/docxService.js";
import { AiService } from "../services/aiService.js";

export const apiRouter = Router();

// 1. Scrape ChatGPT Shared URL
apiRouter.post("/scrape", async (req: Request, res: Response) => {
  const { url } = req.body;
  if (!url) {
    return res.status(400).json({ error: "Missing 'url' parameter in request body." });
  }

  if (!ScraperService.validateUrl(url)) {
    return res.status(400).json({
      error: "Invalid URL. Must be a valid ChatGPT shared conversation link (e.g., https://chatgpt.com/share/xxxx)."
    });
  }

  const shareId = ScraperService.extractShareId(url);
  if (!shareId) {
    return res.status(400).json({ error: "Could not parse share ID from URL." });
  }

  // Check if already scraped to avoid double-scraping
  const existing = await StorageService.getConversation(shareId);
  if (existing) {
    return res.json({ message: "Loaded from cache", conversation: existing });
  }

  try {
    const conversation = await ScraperService.scrape(url);
    await StorageService.saveConversation(conversation);
    res.json({ message: "Successfully scraped and saved", conversation });
  } catch (error: any) {
    console.error("Scraping error:", error);
    res.status(500).json({ error: error.message || "Failed to scrape the conversation link." });
  }
});

// 2. List all conversations (metadata only)
apiRouter.get("/conversations", async (req: Request, res: Response) => {
  try {
    const list = await StorageService.listConversations();
    res.json({ conversations: list });
  } catch (error: any) {
    res.status(500).json({ error: "Failed to list conversations." });
  }
});

// 3. Get single conversation details
apiRouter.get("/conversations/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const conversation = await StorageService.getConversation(id);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found." });
    }
    res.json({ conversation });
  } catch (error: any) {
    res.status(500).json({ error: "Failed to retrieve conversation." });
  }
});

// 4. Delete single conversation
apiRouter.get("/conversations/:id/delete", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const conversation = await StorageService.getConversation(id);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found." });
    }
    await StorageService.deleteConversation(id);
    res.json({ message: `Successfully deleted conversation ${id}` });
  } catch (error: any) {
    res.status(500).json({ error: "Failed to delete conversation." });
  }
});

// 5. Export as PDF
apiRouter.get("/conversations/:id/export/pdf", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const conversation = await StorageService.getConversation(id);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found." });
    }

    const pdfBuffer = await PdfService.generate(conversation);
    
    // Clean filename
    const safeTitle = conversation.title
      .replace(/[^a-zA-Z0-9]/g, "_")
      .substring(0, 50);
      
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${safeTitle}_export.pdf"`);
    res.send(pdfBuffer);
  } catch (error: any) {
    console.error("PDF generation error:", error);
    res.status(500).json({ error: "Failed to generate PDF document: " + error.message });
  }
});

// 6. Export as DOCX
apiRouter.get("/conversations/:id/export/docx", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const conversation = await StorageService.getConversation(id);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found." });
    }

    const docxBuffer = await DocxService.generate(conversation);
    
    const safeTitle = conversation.title
      .replace(/[^a-zA-Z0-9]/g, "_")
      .substring(0, 50);

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("Content-Disposition", `attachment; filename="${safeTitle}_export.docx"`);
    res.send(docxBuffer);
  } catch (error: any) {
    console.error("DOCX generation error:", error);
    res.status(500).json({ error: "Failed to generate DOCX document: " + error.message });
  }
});

// 7. Export as Markdown (Plain Text)
apiRouter.get("/conversations/:id/export/md", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const conversation = await StorageService.getConversation(id);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found." });
    }

    // Build raw Markdown representation
    let md = `# ${conversation.title}\n\n`;
    md += `*Generated on: ${new Date(conversation.scrapedAt).toLocaleString()}*\n`;
    md += `*Source Link: [ChatGPT Share](${conversation.url})*\n\n---\n\n`;

    conversation.messages.forEach((msg, idx) => {
      md += `## ${msg.role.toUpperCase()} (Turn #${idx + 1})\n\n`;
      md += `${msg.content}\n\n`;
      md += `---\n\n`;
    });

    const safeTitle = conversation.title
      .replace(/[^a-zA-Z0-9]/g, "_")
      .substring(0, 50);

    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${safeTitle}_export.md"`);
    res.send(Buffer.from(md, "utf8"));
  } catch (error: any) {
    res.status(500).json({ error: "Failed to generate Markdown document." });
  }
});

// 8. Generate AI features
apiRouter.post("/conversations/:id/ai/:feature", async (req: Request, res: Response) => {
  const { id, feature } = req.params;
  try {
    const conversation = await StorageService.getConversation(id);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found." });
    }

    let result: any;

    if (feature === "summary") {
      if (conversation.aiSummary) {
        result = conversation.aiSummary;
      } else {
        result = await AiService.generateSummary(conversation);
        conversation.aiSummary = result;
        await StorageService.saveConversation(conversation);
      }
      return res.json({ feature, data: result });
    }
    
    if (feature === "keypoints") {
      if (conversation.aiKeyPoints && conversation.aiKeyPoints.length > 0) {
        result = conversation.aiKeyPoints;
      } else {
        result = await AiService.generateKeyPoints(conversation);
        conversation.aiKeyPoints = result;
        await StorageService.saveConversation(conversation);
      }
      return res.json({ feature, data: result });
    }
    
    if (feature === "notes") {
      if (conversation.aiStudyNotes) {
        result = conversation.aiStudyNotes;
      } else {
        result = await AiService.generateStudyNotes(conversation);
        conversation.aiStudyNotes = result;
        await StorageService.saveConversation(conversation);
      }
      return res.json({ feature, data: result });
    }
    
    if (feature === "questions") {
      if (conversation.aiInterviewQuestions && conversation.aiInterviewQuestions.length > 0) {
        result = conversation.aiInterviewQuestions;
      } else {
        result = await AiService.generateInterviewQuestions(conversation) as any;
        conversation.aiInterviewQuestions = result;
        await StorageService.saveConversation(conversation);
      }
      return res.json({ feature, data: result });
    }

    res.status(400).json({ error: `Invalid AI feature: '${feature}'. Must be one of summary, keypoints, notes, questions.` });

  } catch (error: any) {
    console.error(`AI Feature generation error (${feature}):`, error);
    res.status(500).json({ error: error.message || "Failed to generate AI analysis." });
  }
});
