# 🚀 Local AI Architecture Setup

## 📋 Overview
This project now uses a **fully local AI architecture** with no external paid dependencies:
- **Resume Analysis**: Rule-based NLP processing (deterministic scoring)
- **Chatbot**: Local LLM using Ollama (llama3)
- **PDF Processing**: Client-side text extraction

## 🛠️ Setup Instructions

### 1. Install Ollama
```bash
# macOS/Linux
curl -fsSL https://ollama.ai/install.sh | sh

# Or download from https://ollama.ai
```

### 2. Pull Required Model
```bash
# Recommended for technical assessment evaluation
ollama pull qwen2.5-coder:3b
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Start Services

#### Terminal 1: Start Ollama
```bash
ollama serve
```

#### Terminal 2: Start Local Chat Server
```bash
npm run server
```
*Server runs on http://localhost:3001*

#### Terminal 3: Start Frontend
```bash
npm run dev
```
*Frontend runs on http://localhost:8082*

## 🏗️ Architecture Flow

### Resume Analysis
```
PDF File → Client-side Text Extraction → NLP Backend → Score & Analysis
```

### Chatbot
```
User Message → Local Express Server → Ollama (llama3) → Response
```

## 📊 Features

### ✅ Resume Analysis
- **Skill Extraction**: Rule-based matching against domain skills
- **Scoring**: Deterministic weighted formulas
- **Suggestions**: Context-aware recommendations
- **No API Costs**: 100% local processing

### ✅ Chatbot Features
- **Context-Aware**: Uses domain skills from database
- **Professional**: Campus placement focused responses
- **Fast**: Local LLM processing
- **Private**: No external API calls

## 🔧 Configuration

### Environment Variables
Only required Supabase variables:
```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_key
```

### Server Configuration
Edit `server.js` to customize:
- Port (default: 3001)
- Ollama model (default: llama3)
- Prompt templates

## 🚀 Benefits

- **💰 Cost**: $0 - No paid AI services
- **🔒 Privacy**: All processing local
- **⚡ Speed**: Faster than external APIs
- **🎯 Control**: Customizable scoring logic
- **🔄 Offline**: Works without internet
- **🧹 Clean**: No AI dependencies

## 📝 Troubleshooting

### PDF.js Worker Error
If you see "No GlobalWorkerOptions.workerSrc specified":
- Ensure `pdfjs-dist` is installed
- Check the worker configuration in ResumeAnalysis.tsx

### Ollama Connection
If chat doesn't work:
- Ensure Ollama is running: `ollama serve`
- Check llama3 is installed: `ollama list`
- Verify server is running on port 3001

### Resume Analysis Issues
If analysis fails:
- Check browser console for PDF extraction logs
- Verify Supabase connection
- Check domain skills in database

## 🎯 Production Deployment

For production:
1. Host Ollama on your server
2. Update chat server URL in frontend
3. Configure proper CORS
4. Set up process management (PM2)

**Enjoy your fully local, cost-free AI system!** 🎉
