<div align="center">

# LIFE OS 360 — ARIA

**An AI-powered personal operating system with a 3D AI companion.**

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-Build-646CFF?logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-3D-000000?logo=three.js&logoColor=white)
![Ollama](https://img.shields.io/badge/Ollama-qwen3:4b-1d3a7a)

</div>

---

## Overview

**LIFE OS 360** is a futuristic personal operating system that brings the key areas of your life into a single dashboard: health, education, career, finance, projects and personal growth.

At its center is **ARIA**, a 3D AI companion with a female avatar. You can talk to ARIA by voice or text, ask questions, and trigger safe, allowlisted automations. The AI runs locally through **Ollama**, so your data stays on your machine.

## Features

- **ARIA Assistant**: 3D animated avatar with voice and text interaction
- **Local AI**: powered by Ollama (`qwen3:4b`), with no cloud API required
- **Safe automation**: allowlisted actions only, with no arbitrary shell commands
- **Futuristic UI**: dark, neon-accented interface with 3D rendering

### Modules

| Module | Purpose |
|---|---|
| Dashboard | Overview of your whole life at a glance |
| ARIA Assistant | Chat and voice with your AI companion |
| My Life | Daily life tracking and organization |
| Health | Health and wellness monitoring |
| Education | Courses, notes and study tracking |
| GATE Preparation | Exam preparation workspace |
| AI Career | Career planning and roadmap |
| Skills | Skill tracking and growth |
| Finance | Personal finance overview |
| Personal Growth | Habits and self-improvement |
| Projects | Project management |
| Automation Centre | Safe, controlled automations |
| Settings | App and ARIA configuration |

## Tech Stack

- **Frontend:** React, TypeScript, Vite
- **3D:** Three.js, React Three Fiber, Drei
- **Icons:** lucide-react
- **Runtime:** Node.js
- **AI:** Ollama running `qwen3:4b` at `http://localhost:11434`

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or newer
- [Ollama](https://ollama.com/) installed and running
- Git

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/kapeerusaivinay706-2700/Life-OS-360.git
cd Life-OS-360

# 2. Install dependencies
npm install

# 3. Pull the AI model
ollama pull qwen3:4b

# 4. Start the development server
npm run dev
```

Open the local URL shown in the terminal (usually `http://localhost:5173`).

> Make sure Ollama is running at `http://localhost:11434` before talking to ARIA.

### Build for production

```bash
npm run build
npm run preview
```

## Project Structure

```
Life-OS-360/
├── public/
│   └── models/
│       └── aria.glb          # 3D avatar model
├── src/
│   ├── assets/               # Images and reference art
│   └── components/
│       └── ai/
│           └── AICompanion.tsx   # ARIA companion component
├── package.json
└── vite.config.ts
```

## Safety Principles

LIFE OS 360 is built with safety in mind:

- No arbitrary shell command execution
- Automation is limited to an allowlist of approved actions
- No files are deleted without explicit confirmation
- Actions are verified before success is reported

## Roadmap

- [x] Project audit and base architecture
- [x] 3D ARIA companion
- [ ] Full voice command pipeline
- [ ] Module data persistence
- [ ] Expanded automation centre
- [ ] Polish, testing and release

## Screenshots

<!-- Add screenshots here -->
<!-- ![Dashboard](docs/dashboard.png) -->

## Contributing

Contributions, issues and feature requests are welcome. Fork the repo, create a feature branch, and open a pull request.

## License

Add your preferred license here (for example, MIT).

## Author

**Sai Vinay**
GitHub: [@kapeerusaivinay706-2700](https://github.com/kapeerusaivinay706-2700)

---

<div align="center">

Built with Claude Code and a lot of late nights.

</div>
