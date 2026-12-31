# LinkPulse AI

![LinkPulse AI Command Center (Sample Data)](docs/screenshot-dashboard.png)

**LinkPulse AI** is a cross-platform Desktop Application (Windows, macOS & Linux) — an AI-powered **LinkedIn Profile Auditor, Recruiter Credibility Checker, AI Strategist Chat, and Content Strategist** featuring:

- **Embedded Persistent LinkedIn Browser** (`WebContentsView` with `persist:linkedin-session`, native untampered Chromium fingerprint, and clean login-once persistence)
- **One-Click Cookie Import & Anti-Bot Session Keep-Alive Worker** (`li_at`, JSON Cookie-Editor / EditThisCookie, Netscape `.txt`, automatic session-to-30-day promotion, dual **Windows DPAPI** encrypted backup & auto-restore, organic 45–75 min jitter refresh, and checkpoint/revocation circuit breakers)
- **Synaptic Neural Memory Graph (SQLite + Drizzle ORM)** (`memory_neurons`, `memory_synapses`, **2-Hop Spreading Activation + Hebbian Reinforcement**, live SVG network inspector, and **"Teach Brain a Fact"** form)
- **AI LinkedIn Strategist Chat** (persistent `chat_messages`, fast `--conversation` caching + `--effort low`, live word-by-word streaming, `NeuralThinkingBubble` animation, zero intrusive toasts, and **Copy / Export MD / Export PDF** on every reply)
- **Google Drive Cloud Backup** (Dual mode: auto-detected **Google Drive Desktop Sync** folder without token, or direct **Google Drive REST API v3** upload with DPAPI-encrypted OAuth token)
- **Multi-CLI Local AI Engine & Live Model Dropdown** (Auto-detects **Antigravity CLI (`agy`)**, **Claude Code CLI (`claude`)**, **OpenAI Codex CLI (`codex`)**, and **Gemini API / OAuth / ADC** fallback with live `agy models` dropdown + `Auto`)
- **Full Executive Dossier Export (Markdown & Styled A4 PDF)** (combines KPIs, 5-axis scores, visual audit, credibility table, English Before/After rewrites, algorithm signals, action checklist, content ideas, and captured screenshots)
- **2027 Liquid Glass UI**: Dark / Light / System themes, `S` / `M` / `L` / `XL` font scaling, default **`America/New_York` (ET)** timezone with converted **Tehran** time in parentheses, `React.lazy` code-splitting, and global `Ctrl+K` Command Palette.

---

## 1. Connecting LinkedIn (Direct Login or Cookies)
1. **Direct Login (Safest & Recommended):** Open **Cookie Manager** (top title bar pill) → **باز کردن صفحه ورود لینکدین در اپ** and sign in once inside the dedicated embedded session.
2. **Quick `li_at` / JSON / Netscape `.txt` Import:** Paste your `li_at` cookie value or Cookie-Editor JSON / Netscape export into the matching tab inside **Cookie Manager**. Your session is verified, flushed, and encrypted via Windows DPAPI.

---

## 2. Verifying Local AI CLIs (`agy`, `claude`, `codex`)
```powershell
where.exe agy claude codex
agy models
```
Open **AI & Settings** (`DiagnosticsModal`) to pick your **Preferred AI Engine**, **Preferred Model**, **Default Timezone**, **Google Drive Cloud Backup**, and optional fallback `GEMINI_API_KEY`.

---

## 3. Development & Cross-Platform Packaging
```powershell
# Install dependencies (Node 26 / Windows safe)
npm install --ignore-scripts
node node_modules/electron/install.js
npx electron-builder install-app-deps

# Run in dev mode
npm run dev

# Build bundle (typecheck + vite)
npm run build

# Package installers (with --publish never)
npm run build:win    # Windows NSIS .exe + unpacked
npm run build:mac    # macOS .dmg + .zip (arm64 + x64)
npm run build:linux  # Linux .AppImage + .deb (x64)
```

Automated cross-platform builds & GitHub Releases are configured in [release.yml](.github/workflows/release.yml).
