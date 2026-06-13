# MindEase ✦ Student Mental Well-being Companion

MindEase is an empathetic, secure, and visually stunning digital well-being companion designed to support students preparing for high-stakes board exams and competitive entrance tests (NEET, JEE, CUET, CAT, GATE, UPSC). 

Syllabus backlogs, parental expectations, peer pressure, and mock test scores often cause severe stress, burnout, and self-doubt. MindEase uses Google Gemini Generative AI to analyze open-ended journaling, uncover hidden stress triggers, and provide real-time, contextually tailored coping strategies, adaptive mindfulness guides, and empathetic chat.

---

## ✨ Core Features

1. **GenAI Daily Journal Analyzer**
   - Students write open-ended daily logs venting their struggles.
   - **`gemini-2.5-flash`** parses logs, returning a structured analysis identifying specific stressors (e.g., "Mock Test score drops", "Syllabus backlog", "Sleep deprivation"), mapping burnout risks, and suggesting actionable revision coping steps.

2. **Empathetic Chat Companion ("Aura")**
   - An always-on conversational AI counselor prompt-engineered to validate academic exhaustion, help break down study fatigue, and listen without judgment.
   - Provides quick-reply suggestion chips for common exam stressors.

3. **Active Crisis Guardrails (Safety-First)**
   - Client and server-side semantic checkers scanning for self-harm or suicidal keywords.
   - Instantly intercepts messages containing high-stress cues, bypassing external API calls to display compassionate help boxes linking immediately to 24/7 helplines (AASRA, Vandrevala Foundation, and KIRAN).

4. **Mindfulness & Calm Zone**
   - **Interactive Breath Coach**: A visual breathing bubble pacing inhalations, hold states, and exhalations dynamically across Box, 4-7-8, and Custom AI-generated breathing cycles.
   - **Web Audio API Synth**: Synthesizes ambient relaxation noise directly inside the client's browser (Forest breeze, Ocean tides, 4Hz Binaural Theta beats for study focus, and Zen drone chords). Requires **0 external media assets** and runs with zero bandwidth lag.

5. **Privacy-First Local Storage Design**
   - Student journal logs, chat histories, mood trends, and exam dates are stored **exclusively in the browser's `localStorage`**. No private student feelings or records are saved on the server database.

---

## 🛠️ Technology Stack

- **Backend Architecture**: Node.js, Express.js, Dotenv, `@google/generative-ai` SDK.
- **Frontend Presentation**: Semantic HTML5, Vanilla CSS3 (custom HSL variables, glassmorphic blur filters, fluid keyframe animations), Vanilla ES6 JavaScript, Web Audio API, Canvas context rendering.
- **AI Model**: `gemini-2.5-flash` (optimized for fast JSON mode parsing and low response latency).
- **Automated Testing**: Jest, Supertest.

---

## 📂 Project Directory Structure

```
MindEase/
├── package.json               # Package declarations and script pipelines
├── server.js                  # Express.js application and API routes
├── .env.example               # Template file for environment configurations
├── .env                       # Loaded environment secrets (GEMINI_API_KEY, PORT)
├── public/                    # Static Web Client assets
│   ├── index.html             # Single-Page Application HTML skeleton
│   ├── css/
│   │   └── style.css          # Glassmorphic responsive layouts & animations
│   └── js/
│       ├── api.js             # API route client and key-headers management
│       ├── app.js             # SPA routing, streaks logic, and SVG analytics
│       ├── journal.js         # Journal forms actions and AI scan renderer
│       ├── chat.js            # Aura chat messenger streams and HTML parser
│       └── mindfulness.js     # Breath coach loop & Web Audio Synthesizer
└── tests/                     # Automated Test Suite
    ├── api.test.js            # Server routes integration tests (mocked AI calls)
    └── helper.test.js         # Date count and markdown parser unit tests
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js (version 18 or higher recommended)
- A Gemini API Key from [Google AI Studio](https://aistudio.google.com/)

### Installation & Setup

1. **Clone the project workspace** to your local drive.
2. **Create the environment file** by copying the example:
   ```bash
   cp .env.example .env
   ```
3. **Configure your API Key** in the `.env` file:
   ```env
   PORT=3000
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   ```
4. **Install all project dependencies**:
   ```powershell
   npm install
   ```

### Running Locally

To start the local development server:
```powershell
npm start
```
The application will launch and listen at:
👉 **[http://localhost:3000](http://localhost:3000)**

*Optional: If you do not configure a server-side `.env` key, you can enter your Gemini API Key in the browser's local settings (the Gear icon in the top-right header).*

---

## 🧪 Running Tests

MindEase includes unit and integration tests using Jest. The tests mock the Google Generative AI SDK for fast, offline, and secure execution.

Run the test suite:
```powershell
npm test
```

Expected output:
```bash
PASS tests/helper.test.js
PASS tests/api.test.js

Test Suites: 2 passed, 2 total
Tests:       17 passed, 17 total
```

---

## ☁️ Netlify Deployment (Serverless)

MindEase is structured to be fully compatible with serverless hosting on Netlify:
- Static assets (HTML, CSS, JS) are served fast directly from Netlify's CDN (`publish = "public"`).
- Backend API routes are run as a Netlify Serverless Function (`netlify/functions/api.js`).

### Deployment Steps:

1. **Install Netlify CLI** (for local serverless testing):
   ```bash
   npm install -g netlify-cli
   ```
2. **Run serverless locally**:
   ```bash
   netlify dev
   ```
3. **Deploy via GitHub / Git Integration**:
   - Link your repository to Netlify.
   - Netlify will read `netlify.toml` and configure the build settings automatically.
   - Add your `GEMINI_API_KEY` as an environment variable in the **Netlify Team Dashboard** (under *Site Settings > Environment variables*).

---

## 🛡️ License and Disclaimer
This application is designed as a self-help wellness tool to manage exam anxiety. It does not provide clinical diagnostic services or replace professional therapy. If in severe distress, please seek help from certified health counselors or contact local emergency helplines.

