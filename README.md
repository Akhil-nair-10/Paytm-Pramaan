# Paytm Pramaan

Paytm Pramaan is a locally runnable financial-intelligence application for gig workers. It consolidates user-uploaded evidence, calculates deterministic financial summaries, reconciles payout evidence, offers a grounded AI assistant, and generates an informational Financial Passport PDF.

## Screenshots 
<img width="1918" height="1027" alt="Screenshot 2026-12-09 125147" src="https://github.com/user-attachments/assets/af2750f6-62fa-4546-b3fe-565526f562c1" />

<img width="1917" height="1026" alt="Screenshot 2026-12-09 125249" src="https://github.com/user-attachments/assets/e77e85de-9dca-4634-b5b8-d7b4c0713a09" />

## Features

- JWT authentication and ownership-scoped data access
- Secure local PDF/JPG/PNG document uploads with extraction status, retry and deletion
- Gemini-backed structured document extraction (configured server-side only)
- Deterministic monthly, platform, earnings and expense calculations
- Bank-credit versus platform-payout reconciliation
- Dashboard, insights, assistant and downloadable Financial Passport
- Simulated consent-based lender sharing—never an actual approval or delivery claim

## Architecture

- `FRONTEND`: React + Vite UI, React Router, Axios, Recharts and Lucide.
- `BACKEND`: Express API with MongoDB/Mongoose, JWT, Multer, Gemini and PDFKit.
- Financial calculations are ordinary backend JavaScript; Gemini is only used for extraction and grounded language answers.

## Setup

1. Copy `BACKEND/.env.example` to `BACKEND/.env`, then set `MONGODB_URI`, `JWT_SECRET`, and (for AI features) `GEMINI_API_KEY` and `GEMINI_MODEL`.
2. Copy `FRONTEND/.env.example` to `FRONTEND/.env` if the API is not at the default address.
3. In separate terminals:

```powershell
cd BACKEND
npm install
npm run dev
```

```powershell
cd FRONTEND
npm install
npm run dev
```

Open `http://localhost:5173`.

## API

Authentication: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`.

Protected resources: `/api/users/profile`, `/api/documents`, `/api/financial`, `/api/assistant/chat`, `/api/passport/*`. Health check: `GET /api/health`.

## Important limitations & deployment storage

Document extraction and assistant chat require a configured Gemini key and model. MongoDB must be running or reachable. Uploaded files are stored privately via `UPLOAD_DIR` (defaults to `./uploads` for local development) and are never served as public static files. For Render deployment, attach a persistent disk (for example mounted at `/var/data/uploads`) and set `UPLOAD_DIR=/var/data/uploads` in the backend service environment variables so uploaded files survive restarts and deployments. Pramaan is not a lending system and does not calculate credit scores or guarantee lending outcomes.
