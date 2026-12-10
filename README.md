# Solace — Mental Wellness Workspace 🌿

**A calm, accessible web application for supportive conversations, mood tracking, and reflection.**

Solace is a full-stack student project. The workspace brings together an AI companion, daily mood check-ins, private journaling, and personal insights. It uses React and Vite on the frontend, FastAPI on the backend, and MongoDB Atlas for saved data.

> **Important.** Solace is an educational project for general wellbeing and reflection. Seek a qualified mental health professional for diagnosis or treatment, and contact emergency services if you are in immediate danger.

## 🌐 Live Demo

- [Open Solace](https://solace-mental-health-chatbot.vercel.app)
- [Backend API](https://solace-backend-x7eo.onrender.com)
- [Interactive API documentation](https://solace-backend-x7eo.onrender.com/docs)

The backend runs on Render's free tier and may take a little time to respond after inactivity.

## ✨ Features

- **Overview** shows today's mood, a weekly mood summary, recent chat and journal activity, and shortcuts into the workspace.
- **AI Companion** offers supportive Groq replies, saved conversations, conversation starters, suggested follow-ups, and reply feedback. Copy a response or regenerate the latest eligible reply. A breathing timer and a 5-4-3-2-1 grounding checklist are available within chat.
- **Mood Tracker** supports one check-in per calendar day. Choose from five mood levels and add optional factors or a note. Browse, edit, and delete entries from the calendar.
- **Personal Journal** supports private entries with a title, date, optional mood tag, and category. Search titles and entry text, filter your history, and use guided writing prompts. You can request a Groq reflection for a saved entry after granting permission for that request.
- **Personal Insights** shows weekly and monthly mood trends, mood distribution, and journal activity from your saved entries. It calculates statistics in the browser.
- **AI Memory** lets you explicitly save, edit, and delete information for future chats. It starts off. When enabled, user-defined keywords determine which approved memories are included with a chat request.
- **Help & Support** provides expandable FAQs, verified Indian support resources, breathing and grounding exercises, and a product feedback form.
- **Settings** includes display-name editing, light, dark, and system themes, AI reply style and language preferences, memory controls, chat-history deletion with confirmation, and logout. The responsive workspace also includes About, Privacy, and Terms pages.

## 🛠️ Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Python, FastAPI |
| Database | MongoDB Atlas |
| Authentication | JWT with Argon2id password hashing |
| Chat and journal reflections | Groq API, default model `openai/gpt-oss-120b` |
| Hosting | Vercel for the frontend and Render for the backend |
| Source control | Git and GitHub |

## 🏗️ Architecture

The React frontend calls a FastAPI REST API. Protected endpoints verify the JWT and scope reads and writes to the signed-in account. MongoDB stores accounts, chat preferences, approved memories, conversations, mood check-ins, journal entries, and product feedback. A database index enforces one mood check-in per account per calendar day.

For a chat reply, the API checks the message for selected crisis phrases before calling Groq. A matching phrase gets a fixed support reply. Ordinary requests include the current message and recent chat turns. Enabled AI Memory can add up to three matching memories to the same request.

Journal reflections require separate permission for the current saved version of an entry. When Groq generates a reflection, it receives the entry text. The title, mood tag, category, and account details stay in Solace.

## 📁 Project Structure

```text
backend/
├── core/              Configuration, JWT authentication, and rate limiting
├── models/            User document helpers
├── routes/            Auth, conversations, moods, journal, and workspace APIs
├── schemas/           Request and response validation
├── services/          Authentication, conversation, Groq, and personalization logic
├── tests/             Backend unit tests
├── database.py        MongoDB collections and indexes
├── main.py            FastAPI application
├── .env.example       Backend configuration template
└── requirements.txt   Python dependencies
frontend/
├── public/            Public assets
├── src/components/    Shared navigation, forms, charts, and exercises
├── src/pages/         Public pages and signed-in workspace modules
├── src/App.jsx        Application shell and navigation
├── src/config.js      Backend URL
└── package.json       Frontend dependencies and commands
```

## 🚀 Run Locally

### Prerequisites

- Python 3.13, the version used to test the backend
- Node.js 20.19+ in the 20.x line or Node.js 22.12+, plus npm
- Git
- A MongoDB Atlas cluster or another compatible MongoDB instance
- A [Groq API key](https://console.groq.com)

### 1. Clone the repository

```powershell
git clone https://github.com/Ranbeerkamlapure/solace-mental-health-chatbot.git
cd solace-mental-health-chatbot
```

### 2. Configure and start the backend

From the repository root, create the environment file in PowerShell.

```powershell
cd backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Fill in `MONGODB_URI`, `JWT_SECRET`, and `GROQ_API_KEY` in `backend/.env`. To generate a JWT secret, run `python -c "import secrets; print(secrets.token_urlsafe(48))"` and save the result in your private environment file.

Then install the dependencies and start FastAPI.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload
```

On macOS or Linux, use `cp .env.example .env` for the initial copy and `./.venv/bin/python` for the virtual environment commands.

The backend runs at [http://127.0.0.1:8000](http://127.0.0.1:8000) with [local API docs](http://127.0.0.1:8000/docs).

### 3. Start the frontend

Open a second terminal at the repository root.

```powershell
cd frontend
npm ci
npm run dev
```

Open the URL Vite prints, usually [http://localhost:5173](http://localhost:5173). The frontend defaults to `http://127.0.0.1:8000` for the API. Use `VITE_API_URL` in `frontend/.env.local` if your backend runs elsewhere, and include the frontend's origin in the backend's `CORS_ORIGINS`.

## ⚙️ Environment Variables

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Required MongoDB connection string |
| `MONGODB_DB_NAME` | MongoDB database name |
| `JWT_SECRET` | Required signing secret of at least 32 characters |
| `JWT_ALGORITHM` | JWT signing algorithm. The default is `HS256`. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token lifetime in minutes. The default is 30. |
| `CORS_ORIGINS` | Comma-separated list of allowed frontend origins |
| `GROQ_API_KEY` | Required key for chat replies and requested journal reflections |
| `GROQ_MODEL` | Groq model ID. The default is `openai/gpt-oss-120b`. |
| `VITE_API_URL` | Backend URL exposed to the Vite frontend |

Keep database credentials, JWT secrets, and Groq keys in the backend environment. Vite exposes variables prefixed with `VITE_` to the browser.

## ✅ Checks and Deployment

Run the backend tests from `backend/` using its virtual environment.

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

Run the frontend checks from `frontend/`.

```powershell
npm run lint
npm run build
```

The live frontend is deployed from `frontend/` on Vercel, with `VITE_API_URL` pointing to the Render backend. Render runs FastAPI from `backend/` and includes the Vercel origin in `CORS_ORIGINS`. When Git auto-deploy is enabled, a push to `main` updates the existing deployments.

## 🔐 Security and Privacy

- Authentication protects saved records. Passwords are stored as Argon2id hashes. The browser stores a sign-in token, and the API rejects it after expiration.
- You can delete individual chats in the conversation sidebar, clear saved chats in Settings, and manage individual mood check-ins, journal entries, or memories in their respective modules.
- Match criteria for AI Memory are set by the user. Disabling memory stops Solace from adding saved memories to future requests, while retaining the memories in your account and any past conversations that referenced them.
- Product feedback is stored for review. For urgent help, use the support resources in the app or contact local emergency services.

## ⚠️ Current Limitations

- Chat replies and AI journal reflections depend on Groq availability.
- Chat sends and regenerations share an in-process rate limit of one request every two seconds and 100 requests per account per day.
- Crisis detection covers a limited list of phrases. Anyone in immediate danger should contact local emergency services or a trusted person.
- The profile editor updates the display name. The email address is read-only.

## 👨‍💻 Project

Solace is a student-built full-stack application for learning about frontend development, REST APIs, authentication, databases, and cloud deployment. Feedback is welcome through the in-app form or [GitHub Issues](https://github.com/Ranbeerkamlapure/solace-mental-health-chatbot/issues).
