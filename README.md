# ChatGPT Conversation Exporter

A clean, premium, personal-use web application to import ChatGPT shared conversation links, review/analyze them with Groq AI (Llama 3), and export them as professional PDF, Word (DOCX), or Markdown files.

Designed with a sleek, minimalist aesthetic inspired by the Claude AI interface.

---

## Features

- **Conversation Scraper**: Paste any `chatgpt.com/share` or `chat.openai.com/share` link. Automatically parses raw next.js hydration data or crawls the DOM with Puppeteer, extracting text, code blocks, lists, and tables.
- **Claude-like Chat Preview**: Clean typography, light/dark modes, and message turn counters.
- **Real-time Word Search**: Filter messages in the viewer instantly.
- **Exporters**:
  - **Professional PDF**: Complete with a beautiful Cover Page, Table of Contents, syntax highlighting for code blocks (GitHub Dark theme), and page numbers in the footer.
  - **Microsoft Word (DOCX)**: Formatted paragraphs, list items, tables, and styled code container tables using the native `docx` library.
  - **Markdown (.md)**: Plain-text layout preserving raw formatting.
- **AI Revision Companion**: Powered by **Llama 3 via Groq API**:
  - **Summary**: Concise recap of the conversation.
  - **Key Takeaways**: Bullet points of critical concepts.
  - **Study Notes**: Educational notes compiled with subheadings and code fragments.
  - **Interview Q&A**: Accordion-expandable questions and answers.

---

## Directory Structure

```
PdfAiGen/
├── package.json            # Root workspace config
├── docker-compose.yml      # Docker compose configuration
├── README.md               # Setup and usage guide
├── backend/                # Express API & Scraping/Exporters
│   ├── src/
│   │   ├── index.ts        # Express entry point
│   │   ├── services/       # Scraper, PDF, DOCX, Storage, AI
│   │   └── routes/         # Router mounts
│   └── Dockerfile
└── frontend/               # Next.js 15+ App Router
    ├── src/
    │   ├── app/            # App pages, styles, layout
    │   └── components/     # Viewer, Exporter, and AI components
    └── Dockerfile
```

---

## Running Locally

Ensure you have [Node.js (v18+)](https://nodejs.org/) installed.

### 1. Configuration

Create a `.env` file in the `backend/` directory:

```env
PORT=3001
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.3-70b-versatile
STORAGE_DIR=./storage
```

*Note: The GROQ_API_KEY is pre-configured with the key you supplied.*

### 2. Installation

From the root directory, run:

```bash
npm install
```

This will automatically install all dependencies for both the root, `backend/`, and `frontend/` workspaces.

### 3. Start Development Services

To run both frontend and backend concurrently:

```bash
npm run dev
```

- **Frontend**: http://localhost:3000
- **Backend**: http://localhost:3001

---

## Running with Docker

Docker Compose makes it easy to run the app with all Puppeteer Chromium dependencies pre-packaged.

From the root directory, run:

```bash
docker-compose up --build
```

This starts:
- Frontend on http://localhost:3000
- Backend on http://localhost:3001

Conversations will be stored on a local Docker volume (`backend-storage`) and will persist across container restarts.

---

## Technology Stack

- **Frontend**: Next.js (App Router), TypeScript, Tailwind CSS (v4), Lucide Icons
- **Backend**: Node.js, Express, TypeScript, Puppeteer (Scraping & PDF), `docx` library (Word exports), `turndown` (HTML to Markdown conversion)
- **AI Engine**: Groq API (Llama 3.3 70B model)
