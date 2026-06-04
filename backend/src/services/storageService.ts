import fs from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config();

const STORAGE_DIR = process.env.STORAGE_DIR || "./storage";
const CONVERSATIONS_DIR = path.join(STORAGE_DIR, "conversations");

export interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp?: number;
}

export interface Conversation {
  id: string;
  title: string;
  url: string;
  scrapedAt: number;
  messageCount: number;
  messages: Message[];
  aiSummary?: string;
  aiKeyPoints?: string[];
  aiStudyNotes?: string;
  aiInterviewQuestions?: string[];
}

export class StorageService {
  private static async ensureDir() {
    await fs.mkdir(CONVERSATIONS_DIR, { recursive: true });
  }

  static async saveConversation(conversation: Conversation): Promise<void> {
    await this.ensureDir();
    const filePath = path.join(CONVERSATIONS_DIR, `${conversation.id}.json`);
    await fs.writeFile(filePath, JSON.stringify(conversation, null, 2), "utf8");
  }

  static async getConversation(id: string): Promise<Conversation | null> {
    await this.ensureDir();
    const filePath = path.join(CONVERSATIONS_DIR, `${id}.json`);
    try {
      const content = await fs.readFile(filePath, "utf8");
      return JSON.parse(content) as Conversation;
    } catch {
      return null;
    }
  }

  static async listConversations(): Promise<Omit<Conversation, "messages">[]> {
    await this.ensureDir();
    try {
      const files = await fs.readdir(CONVERSATIONS_DIR);
      const list: Omit<Conversation, "messages">[] = [];
      
      for (const file of files) {
        if (file.endsWith(".json")) {
          const filePath = path.join(CONVERSATIONS_DIR, file);
          try {
            const content = await fs.readFile(filePath, "utf8");
            const conv = JSON.parse(content) as Conversation;
            // Exclude full messages array for list endpoint to keep response lightweight
            const { messages, ...meta } = conv;
            list.push(meta);
          } catch (e) {
            console.error(`Failed to read conversation file ${file}:`, e);
          }
        }
      }
      
      // Sort by scrapedAt desc
      return list.sort((a, b) => b.scrapedAt - a.scrapedAt);
    } catch {
      return [];
    }
  }

  static async deleteConversation(id: string): Promise<void> {
    await this.ensureDir();
    const filePath = path.join(CONVERSATIONS_DIR, `${id}.json`);
    try {
      await fs.unlink(filePath);
    } catch (e) {
      console.error(`Failed to delete conversation ${id}:`, e);
    }
  }
}
