# 📚 PathfinderPal — Docs

This folder contains all planning reports, architecture diagrams, implementation guides, and archived development logs for **PathfinderPal**.

> For the main project overview, see the [root README](../README.md).

---

## 📑 Index

| Document | Description |
|----------|-------------|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Resource system architecture — caching strategy, API flow, DB schema diagrams |
| [PROJECT_IMPLEMENTATION.md](./PROJECT_IMPLEMENTATION.md) | Full implementation reference — system architecture, service descriptions, API reference, user flows |
| [RESOURCE_SETUP.md](./RESOURCE_SETUP.md) | Step-by-step guide for setting up the topic resource system (YouTube, articles, problems) |
| [SERVER_INTEGRATION.md](./SERVER_INTEGRATION.md) | Code examples for integrating backend routes into `server.js` |
| [FILES_CREATED.md](./FILES_CREATED.md) | Manifest of all files created during the resource system implementation phase |
| [QUICK_REFERENCE.md](./QUICK_REFERENCE.md) | Developer quick-reference cheat sheet |
| [IMPLEMENTATION_CHECKLIST.md](./IMPLEMENTATION_CHECKLIST.md) | Step-by-step resource system implementation checklist |
| [LOCAL_AI_SETUP.md](./LOCAL_AI_SETUP.md) | Guide for setting up Ollama as a local LLM fallback |
| [logs/](./logs/) | Archived server dev logs from development sessions |

---

## 🗺️ Architecture at a Glance

The full system architecture, database ER diagram, and user flow diagrams are documented in the [root README](../README.md) using Mermaid diagrams.

For the resource subsystem specifically, see [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## 📅 Development Timeline

| Milestone | Date |
|-----------|------|
| Initial project setup (Supabase + Vite + React) | Jan 2026 |
| Student auth flow + assessment tables | Feb 2026 |
| LLM assessment generation (Groq) | Feb 2026 |
| XGBoost readiness prediction | Mar 2026 |
| Resource system + topic roadmap | Apr 2026 |
| TPO admin panel + email automation | Feb–Mar 2026 |
| Resume analysis + career chatbot | Apr 2026 |
| TF.js proctoring | Apr 2026 |
| Buildathon cleanup + submission | Aug 2026 |
