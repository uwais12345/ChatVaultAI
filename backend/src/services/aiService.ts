import dotenv from "dotenv";
import { Conversation } from "./storageService.js";

dotenv.config();

const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export class AiService {
  private static serializeChat(conversation: Conversation): string {
    return conversation.messages
      .map((msg) => `${msg.role.toUpperCase()}: ${msg.content}`)
      .join("\n\n");
  }

  private static async callGroq(prompt: string, systemPrompt: string, jsonMode = false): Promise<string> {
    if (!GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY is not set in the backend environment variables.");
    }

    const payload: any = {
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt }
      ],
      temperature: 0.3
    };

    if (jsonMode) {
      payload.response_format = { type: "json_object" };
    }

    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Groq API returned error status ${response.status}: ${errorText}`);
    }

    const data = await response.json() as any;
    return data.choices[0]?.message?.content || "";
  }

  static async generateSummary(conversation: Conversation): Promise<string> {
    const serialized = this.serializeChat(conversation);
    const systemPrompt = "You are a professional technical writer. Summarize the user conversation concisely. Highlight the main topic, key queries, and the assistant's ultimate solutions or advice.";
    const prompt = `Please summarize the following conversation:\n\n${serialized}`;
    return await this.callGroq(prompt, systemPrompt);
  }

  static async generateKeyPoints(conversation: Conversation): Promise<string[]> {
    const serialized = this.serializeChat(conversation);
    const systemPrompt = "You are an analytical assistant. Extract 5-10 key takeaways or core points from this conversation. You must return your response as a JSON object containing a 'keyPoints' property which is an array of strings. Do not include markdown code block syntax around the JSON, just return raw JSON. Example: { \"keyPoints\": [\"Point 1\", \"Point 2\"] }";
    const prompt = `Extract key points from this conversation:\n\n${serialized}`;
    
    const jsonStr = await this.callGroq(prompt, systemPrompt, true);
    try {
      const parsed = JSON.parse(jsonStr);
      return parsed.keyPoints || [];
    } catch (e) {
      console.error("Failed to parse keyPoints JSON:", jsonStr, e);
      // Fallback: parse lines if LLM output fails JSON
      return jsonStr.split("\n").filter(l => l.trim().startsWith("-") || l.trim().startsWith("*")).map(l => l.replace(/^[-*\s]+/, "").trim());
    }
  }

  static async generateStudyNotes(conversation: Conversation): Promise<string> {
    const serialized = this.serializeChat(conversation);
    const systemPrompt = "You are an expert educator. Compile comprehensive study notes from this conversation. Organize them logically with markdown headings, key concepts, definitions, explanations, and code examples if relevant. Make them detailed and easy to learn from.";
    const prompt = `Generate study notes based on this conversation:\n\n${serialized}`;
    return await this.callGroq(prompt, systemPrompt);
  }

  static async generateInterviewQuestions(conversation: Conversation): Promise<{ question: string; answer: string }[]> {
    const serialized = this.serializeChat(conversation);
    const systemPrompt = "You are a technical interviewer. Generate 5-10 challenging interview questions along with detailed answers based on the technical topics or concepts discussed in this conversation. You must return your response as a JSON object containing a 'questions' property which is an array of objects. Each object must have a 'question' and an 'answer' string property. Do not include markdown code block syntax around the JSON, just return raw JSON. Example: { \"questions\": [ { \"question\": \"What is X?\", \"answer\": \"X is...\" } ] }";
    const prompt = `Generate interview questions and answers from this conversation:\n\n${serialized}`;
    
    const jsonStr = await this.callGroq(prompt, systemPrompt, true);
    try {
      const parsed = JSON.parse(jsonStr);
      return parsed.questions || [];
    } catch (e) {
      console.error("Failed to parse interview questions JSON:", jsonStr, e);
      return [];
    }
  }
}
