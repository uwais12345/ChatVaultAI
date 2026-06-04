import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  BorderStyle,
  AlignmentType,
  WidthType,
  ShadingType
} from "docx";
import { marked } from "marked";
import { Conversation } from "./storageService.js";

export class DocxService {
  static async generate(conversation: Conversation): Promise<Buffer> {
    const docChildren: any[] = [];

    // --- Cover Page ---
    docChildren.push(new Paragraph({ text: "", spacing: { before: 2000 } })); // Push down
    
    docChildren.push(
      new Paragraph({
        children: [
          new TextRun({
            text: conversation.title || "Shared Conversation",
            bold: true,
            size: 48, // 24pt
            font: "Calibri"
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 }
      })
    );

    // Accent line
    docChildren.push(
      new Table({
        alignment: AlignmentType.CENTER,
        width: { size: 20, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                children: [],
                shading: { fill: "2563EB", type: ShadingType.CLEAR, color: "AUTO" },
                borders: {
                  top: { style: BorderStyle.NONE },
                  bottom: { style: BorderStyle.NONE },
                  left: { style: BorderStyle.NONE },
                  right: { style: BorderStyle.NONE }
                }
              })
            ]
          })
        ]
      })
    );

    docChildren.push(
      new Paragraph({
        children: [
          new TextRun({
            text: "ChatGPT Conversation Log Export",
            size: 28,
            color: "4B5563",
            font: "Calibri"
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: { before: 200, after: 3000 }
      })
    );

    docChildren.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Date Generated: ${new Date(conversation.scrapedAt).toLocaleDateString()}`,
            size: 24,
            color: "6B7280"
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 100 }
      })
    );

    docChildren.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Total Turns: ${conversation.messageCount}`,
            size: 24,
            color: "6B7280"
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 100 }
      })
    );

    docChildren.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Source Link: ${conversation.url}`,
            size: 20,
            color: "6B7280",
            italics: true
          })
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 }
      })
    );

    // Page break after cover page
    docChildren.push(new Paragraph({ text: "", pageBreakBefore: true }));

    // --- Table of Contents ---
    docChildren.push(
      new Paragraph({
        children: [
          new TextRun({
            text: "Table of Contents",
            bold: true,
            size: 32,
            font: "Calibri"
          })
        ],
        spacing: { after: 300 }
      })
    );

    let qIndex = 1;
    conversation.messages.forEach((msg) => {
      if (msg.role === "user") {
        const preview = msg.content.length > 60 ? msg.content.substring(0, 60) + "..." : msg.content;
        docChildren.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `${qIndex}. ${preview}`,
                size: 24,
                color: "374151"
              })
            ],
            spacing: { after: 100 }
          })
        );
        qIndex++;
      }
    });

    docChildren.push(new Paragraph({ text: "", pageBreakBefore: true }));

    // --- Conversation Content ---
    let turnIndex = 1;
    for (const msg of conversation.messages) {
      const isUser = msg.role === "user";
      
      // Header for the message turn
      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `${isUser ? "USER PROMPT" : "ASSISTANT RESPONSE"} #${turnIndex}`,
              bold: true,
              size: 24,
              color: isUser ? "2563EB" : "059669",
              font: "Calibri"
            })
          ],
          spacing: { before: 300, after: 150 },
          keepNext: true
        })
      );

      if (isUser) {
        // User prompts are generally plain text with possible line breaks
        const paragraphs = msg.content.split("\n").filter(p => p.trim().length > 0);
        
        // Wrap user message in a single-cell table for clean container styling
        const userCells = paragraphs.map(p => new Paragraph({
          children: [new TextRun({ text: p, size: 24 })],
          spacing: { after: 120 }
        }));

        docChildren.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    children: userCells,
                    shading: { fill: "F8FAFC", type: ShadingType.CLEAR, color: "AUTO" },
                    margins: { top: 144, bottom: 144, left: 144, right: 144 },
                    borders: {
                      top: { style: BorderStyle.SINGLE, size: 4, color: "DBEAFE" },
                      bottom: { style: BorderStyle.SINGLE, size: 4, color: "DBEAFE" },
                      left: { style: BorderStyle.SINGLE, size: 12, color: "3B82F6" }, // Thicker left border
                      right: { style: BorderStyle.SINGLE, size: 4, color: "DBEAFE" }
                    }
                  })
                ]
              })
            ]
          })
        );
      } else {
        // Assistant responses are compiled from Markdown
        const tokens = marked.lexer(msg.content);
        const compiledElements = this.compileTokens(tokens);
        docChildren.push(...compiledElements);
      }

      // Add space between turns
      docChildren.push(new Paragraph({ text: "", spacing: { after: 200 } }));
      turnIndex++;
    }

    // Build the document
    const doc = new Document({
      sections: [
        {
          properties: {},
          children: docChildren
        }
      ]
    });

    const buffer = await Packer.toBuffer(doc);
    return buffer;
  }

  private static compileTokens(tokens: any[]): any[] {
    const elements: any[] = [];

    for (const token of tokens) {
      switch (token.type) {
        case "heading": {
          elements.push(
            new Paragraph({
              children: this.compileInlineText(token.text),
              heading: this.getHeadingLevel(token.depth),
              spacing: { before: 200, after: 100 },
              keepNext: true
            })
          );
          break;
        }
        case "paragraph": {
          elements.push(
            new Paragraph({
              children: this.compileInlineTokens(token.tokens || []),
              spacing: { after: 120 }
            })
          );
          break;
        }
        case "space":
          // Skip empty spacing tokens
          break;
        case "code": {
          // Code block formatted as a single cell table with a light gray fill
          elements.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      children: token.text.split("\n").map(
                        (line: string) =>
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: line,
                                font: "Courier New",
                                size: 20 // 10pt
                              })
                            ],
                            spacing: { after: 40 }
                          })
                      ),
                      shading: { fill: "F3F4F6", type: ShadingType.CLEAR, color: "AUTO" },
                      margins: { top: 144, bottom: 144, left: 144, right: 144 },
                      borders: {
                        top: { style: BorderStyle.SINGLE, size: 4, color: "E5E7EB" },
                        bottom: { style: BorderStyle.SINGLE, size: 4, color: "E5E7EB" },
                        left: { style: BorderStyle.SINGLE, size: 4, color: "E5E7EB" },
                        right: { style: BorderStyle.SINGLE, size: 4, color: "E5E7EB" }
                      }
                    })
                  ]
                })
              ]
            })
          );
          break;
        }
        case "list": {
          token.items.forEach((item: any) => {
            elements.push(
              new Paragraph({
                children: this.compileInlineText(item.text),
                bullet: token.ordered ? undefined : { level: 0 },
                spacing: { after: 80 }
              })
            );
          });
          break;
        }
        case "table": {
          elements.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                // Header row
                new TableRow({
                  children: token.header.map(
                    (cell: any) =>
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [new TextRun({ text: cell.text, bold: true, size: 20 })]
                          })
                        ],
                        shading: { fill: "F3F4F6", type: ShadingType.CLEAR, color: "AUTO" },
                        margins: { top: 100, bottom: 100, left: 100, right: 100 },
                        borders: {
                          bottom: { style: BorderStyle.SINGLE, size: 8, color: "9CA3AF" }
                        }
                      })
                  )
                }),
                // Body rows
                ...token.rows.map(
                  (row: any) =>
                    new TableRow({
                      children: row.map(
                        (cell: any) =>
                          new TableCell({
                            children: [
                              new Paragraph({
                                children: [new TextRun({ text: cell.text, size: 20 })]
                              })
                            ],
                            margins: { top: 80, bottom: 80, left: 80, right: 80 },
                            borders: {
                              bottom: { style: BorderStyle.SINGLE, size: 4, color: "E5E7EB" }
                            }
                          })
                      )
                    })
                )
              ]
            })
          );
          break;
        }
        default:
          // Fallback for custom or unhandled token types
          if ("text" in token && typeof token.text === "string") {
            elements.push(
              new Paragraph({
                children: [new TextRun({ text: token.text })],
                spacing: { after: 120 }
              })
            );
          }
          break;
      }
    }

    return elements;
  }

  private static compileInlineText(text: string): TextRun[] {
    // Basic inline compiler if we don't have sub-tokens
    return [new TextRun({ text, size: 24 })];
  }

  private static compileInlineTokens(tokens: any[]): TextRun[] {
    const runs: TextRun[] = [];
    
    for (const t of tokens) {
      if (t.type === "strong") {
        runs.push(new TextRun({ text: t.text || "", bold: true, size: 24 }));
      } else if (t.type === "em") {
        runs.push(new TextRun({ text: t.text || "", italics: true, size: 24 }));
      } else if (t.type === "codespan") {
        runs.push(
          new TextRun({
            text: ` ${t.text} `,
            font: "Courier New",
            size: 22,
            shading: { fill: "F3F4F6", type: ShadingType.CLEAR, color: "AUTO" }
          })
        );
      } else if (t.type === "text") {
        runs.push(new TextRun({ text: t.text || "", size: 24 }));
      } else if (t.type === "link") {
        runs.push(
          new TextRun({
            text: t.text || "",
            underline: { color: "2563EB" },
            color: "2563EB",
            size: 24
          })
        );
      } else if (t.tokens && t.tokens.length > 0) {
        runs.push(...this.compileInlineTokens(t.tokens));
      } else {
        runs.push(new TextRun({ text: t.text || "", size: 24 }));
      }
    }
    
    return runs;
  }

  private static getHeadingLevel(depth: number): any {
    switch (depth) {
      case 1:
        return HeadingLevel.HEADING_1;
      case 2:
        return HeadingLevel.HEADING_2;
      case 3:
        return HeadingLevel.HEADING_3;
      case 4:
        return HeadingLevel.HEADING_4;
      case 5:
        return HeadingLevel.HEADING_5;
      default:
        return HeadingLevel.HEADING_6;
    }
  }
}
