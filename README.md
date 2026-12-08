# 💻 ABC Solutions HR RAG Portal - Frontend

Modern, glassmorphic corporate assistant portal for **ABC Solutions**, built with **Next.js 16**, **React 19**, **TailwindCSS**, and **Lucide React**.

---

## ✨ Features

- **Interactive Department Selector:** Filter searches across HR, IT, Finance, Marketing, Operations, or use "Auto-Detect".
- **Past Chats History & Persistent Sessions:** Switch between saved PostgreSQL conversations via the **Past Chats** modal, start fresh threads with **New Chat**, and automatically restore the active `thread_id` across page refreshes via `localStorage`.
- **Dynamic Suggested Prompts:** Quick prompt chips tailored to the active department.
- **RAG Diagnostic Inspector:** Real-time sidebar displaying the active `thread_id`, resolved departments, PostgreSQL short-term memory status, and raw FAISS text chunks with metadata badges.
- **Chat Interface:** Responsive dark-mode layout with typing bounce animations and error recovery banners.

---

## 🚀 Running the Frontend

1. Install dependencies:
   ```bash
   npm install
   ```
2. *(Optional)* Configure backend URL in `.env.local` (defaults to `http://localhost:8000`):
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in your web browser.

*Note: Make sure the FastAPI backend server is running on `http://localhost:8000`.*
