# Pramaan — Financial Identity for Gig Workers

**Pramaan helps gig workers organise fragmented earnings and financial records into one understandable, evidence-backed financial profile.**

Gig workers may earn through multiple platforms, receive incentives and deductions, and get payouts into their bank accounts. Their work history, platform earnings and bank credits can be scattered across different apps and documents. Pramaan brings those records together, extracts useful information, analyses the financial history and creates a shareable Financial Passport that the worker can review and control.

> **Project status:** Hackathon prototype / proof of concept. Pramaan is not a bank, lender, credit bureau, Account Aggregator or loan-approval system. Uploaded documents are not independently authenticated simply because their contents have been extracted. A generated Financial Passport is an informational summary, not a credit score or guarantee of lending eligibility.

---

## Application Preview

### Dashboard

![Pramaan dashboard](https://github.com/user-attachments/assets/af2750f6-62fa-4546-b3fe-565526f562c1)

### Financial workspace

![Pramaan financial workspace](https://github.com/user-attachments/assets/e77e85de-9dca-4634-b5b8-d7b4c0713a09)

---

## Table of Contents

- [The Problem](#the-problem)
- [The Proposed Solution](#the-proposed-solution)
- [Who Pramaan Is For](#who-pramaan-is-for)
- [How It Works](#how-it-works)
- [Core Features](#core-features)
- [Why AI Is Used](#why-ai-is-used)
- [What Pramaan Does—and Does Not—Verify](#what-pramaan-doesand-does-notverify)
- [Product Architecture](#product-architecture)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Running Tests](#running-tests)
- [API Overview](#api-overview)
- [Deployment](#deployment)
- [Security and Data Handling](#security-and-data-handling)
- [Current Limitations](#current-limitations)
- [Roadmap](#roadmap)
- [Hackathon Context](#hackathon-context)
- [Disclaimer](#disclaimer)

---

## The Problem

A gig worker's financial activity can be distributed across several places:

- Earnings and incentives recorded inside individual gig-platform apps.
- Deductions, adjustments and payout histories shown in platform statements.
- Bank statements containing incoming credits, which may not explain the work period or earning components behind each payout.
- Expense records and other supporting documents stored separately.

When a worker needs to explain their income history, they may have to collect, interpret and present this information manually. The resulting picture can be fragmented and difficult for another party to understand.

This is a problem hypothesis that the prototype is designed to address. The exact workflow and evidence requirements vary by worker, platform and financial institution.

## The Proposed Solution

Pramaan is a worker-facing **Financial Identity Platform for Gig Workers**.

It turns scattered gig-work earnings and financial records into one understandable, continuously maintainable financial profile. A worker can upload supported documents, review the extracted records, see financial summaries and payout-reconciliation results, ask questions about their own records, and generate a Financial Passport PDF.

The first use case is helping a worker organise and present income evidence when preparing for a financial-services conversation. The broader product direction is a reusable financial record that can remain useful beyond a single loan application.

### Product principle

**Pramaan does not promise to make every gig worker eligible for credit. It aims to make their existing financial activity easier to understand, organise and present.**

---

## Who Pramaan Is For

### Primary user

Gig workers and independent earners whose income may come from one or more digital platforms and whose earnings evidence is distributed across platform records, bank statements and other documents.

### Potential ecosystem participants

- **Financial institutions:** Could assess worker-provided information through their own policies and checks if a suitable, consent-based integration is established.
- **Platform partners:** Could provide more structured earnings information through future integrations, subject to access, agreements and technical feasibility.
- **Financial-services partners:** Could potentially offer relevant products to eligible users through regulated distribution arrangements.

These are potential future participants, not integrations currently claimed by this prototype.

---

## How It Works

1. **Create an account** — The worker registers and signs in.
2. **Upload financial documents** — The worker selects a document category and uploads a PDF, JPG or PNG file. Supported categories include earnings statements, bank statements, expense records and other documents.
3. **Extract structured information** — The backend sends document content to Gemini for structured extraction. The extracted fields are validated before financial records are saved.
4. **Review extracted evidence** — The application tracks document-processing and record-review states. Incomplete, unsupported or uncertain information should be treated as requiring review rather than assumed to be correct.
5. **Analyse the records** — Deterministic backend logic calculates earnings summaries, monthly trends, platform breakdowns and recorded expenses. Bank credits are considered for payout reconciliation and are not added again as earnings.
6. **Reconcile payouts** — Pramaan compares platform payout records with bank-credit records and reports matched, possible, unmatched or review-needed outcomes based on the available evidence.
7. **Ask questions** — The AI assistant answers questions using the user's available financial summary and record context, with limitations and incomplete evidence taken into account.
8. **Generate a Financial Passport** — The worker can download a PDF summary containing available financial information and evidence context.

---

## Core Features

### 1. User authentication

- User registration and login.
- JSON Web Token (JWT)-based protected API routes.
- User-scoped document and financial-record queries.

### 2. Document management

- Upload PDF, JPG and PNG files up to 10 MB each.
- Select a document type before upload.
- View processing status and extraction errors.
- Retry document processing and delete uploaded documents.
- Private server-side file storage; uploaded files are not exposed as a public static directory.

### 3. AI-powered document extraction

- Gemini-backed extraction into structured financial records.
- Document-type-aware extraction instructions.
- Schema validation for extracted fields, dates, amounts, record types and confidence values.
- Preservation of available source context such as the originating document and extraction metadata.
- Invalid or incomplete extraction results can be flagged for review.

### 4. Financial analysis

- Earnings and payout summaries.
- Monthly financial breakdowns.
- Platform-wise breakdowns.
- Recorded expense summaries.
- Handling intended to avoid counting a bank credit as a second instance of the platform earning that produced it.
- Incomplete and excluded evidence indicators.

Financial summaries depend on the quality and completeness of the uploaded records. They should be treated as calculated summaries of supplied evidence, not independently certified income.

### 5. Payout reconciliation

- Comparison of platform payout records with bank-credit records.
- Exact/close, delayed, partial, ambiguous and unmatched scenarios are considered by the reconciliation logic.
- Reconciliation outcomes are surfaced separately from source authentication.
- Non-payout records can be marked as not applicable to payout reconciliation.

A reconciliation result indicates a relationship inferred from the available records. It does not prove that a document or transaction originated from an authentic platform or bank source.

### 6. Financial assistant

- Gemini-backed question answering using the user's financial context.
- Responses can reference available summaries, records and reconciliation context.
- Incomplete evidence should be disclosed rather than silently treated as complete.

### 7. Financial Passport

- Downloadable PDF summary.
- Available financial overview and historical breakdowns.
- Platform and reconciliation summaries.
- Supporting-document/evidence summary and limitations.
- Worker-facing informational document; not a lender decision or credit score.

The current lender-sharing action is a **simulation**. It does not transmit the Passport to a real lender.

### 8. Dashboard and insights

- Consolidated financial overview.
- Monthly and platform-level visualisations.
- Document-processing and evidence-completeness indicators.
- Reconciliation status visibility.

---

## Why AI Is Used

Financial documents are not guaranteed to use the same layout, labels or structure. A platform statement and a bank statement can describe related financial events in very different ways.

Pramaan uses Gemini for tasks that benefit from language and document interpretation:

- Reading supported document content.
- Identifying financial fields and transaction descriptions.
- Classifying extracted records into the application's supported record types.
- Producing structured extraction output for backend validation.
- Answering natural-language questions using the user's available financial context.

**AI is not responsible for the core arithmetic.** Earnings totals, monthly aggregation, expense totals and reconciliation rules are implemented in backend application logic. This separation is intentional: language models interpret variable source material, while deterministic code performs calculations and applies explicit matching rules.

AI extraction can still make mistakes. Validation and review states reduce risk but do not guarantee that every extracted field is correct.

---

## What Pramaan Does—and Does Not—Verify

The following distinctions are central to the product:

| Term | Meaning in Pramaan |
|---|---|
| **Extracted** | Information was read from an uploaded document and converted into structured fields. |
| **Consistency checked** | Extracted fields passed the application's available structural or logical checks. |
| **Reconciled / matched** | A platform payout record was matched with one or more bank-credit records under the application's matching rules. |
| **Possible match** | The records may be related, but the available evidence is not strong enough for a definitive match. |
| **Needs review** | The record or relationship is incomplete, ambiguous or inconsistent and should not be treated as settled. |
| **Source authenticated** | The source has been independently authenticated through a trusted source or integration. The current upload flow does not automatically assign this status. |

An uploaded image or PDF can be altered or fabricated. Successful extraction, plausible arithmetic or a reconciliation match does not independently establish document authenticity. Trusted platform, bank or regulated data-provider integrations would be needed for stronger source assurance.

---

## Product Architecture

Pramaan follows a client–server architecture.

```text
┌──────────────────────────────────────────────┐
│                  React Client                 │
│                                              │
│  Dashboard · Documents · Insights · Assistant│
│                  Financial Passport          │
└──────────────────────┬───────────────────────┘
                       │ HTTP / JSON / PDF
                       ▼
┌──────────────────────────────────────────────┐
│               Express.js API                 │
│                                              │
│  Authentication · User · Document endpoints  │
│  Financial analysis · Assistant · Passport   │
└───────────────┬──────────────────┬───────────┘
                │                  │
                ▼                  ▼
┌────────────────────────┐  ┌──────────────────┐
│     MongoDB / Mongoose │  │  Gemini API      │
│                        │  │                  │
│ Users                  │  │ Document         │
│ Documents              │  │ extraction       │
│ Financial records      │  │ AI assistant     │
│ Financial profiles     │  └──────────────────┘
└────────────────────────┘
                │
                ▼
┌──────────────────────────────────────────────┐
│ Backend services                             │
│                                              │
│ Extraction validation · Financial analysis   │
│ Payout reconciliation · PDF generation       │
│ Configurable private document storage        │
└──────────────────────────────────────────────┘
```

### Processing flow

- The frontend uploads a document to the authenticated Express API.
- Multer stores the file in the configured upload directory.
- The document is saved in MongoDB and asynchronous processing begins.
- The extraction service calls Gemini and validates the structured response.
- Financial records are saved with their document association and available provenance metadata.
- Reconciliation and financial overview calculations run after successful processing.
- The frontend polls document status and displays the resulting information.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, JavaScript |
| Styling and UI | CSS, Lucide React, React Hot Toast |
| Routing | React Router |
| HTTP client | Axios |
| Charts | Recharts |
| Backend | Node.js, Express.js (ES modules) |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Token, bcryptjs |
| File uploads | Multer |
| AI | Google Gemini API via `@google/genai` |
| Validation | Zod |
| PDF generation | PDFKit |
| API security and middleware | Helmet, CORS, express-rate-limit, Morgan |
| Testing | Node.js built-in test runner (`node:test`) |
| Deployment target | Render (frontend static site and backend web service) |

---

## Project Structure

```text
Paytm-Pramaan/
│
├── BACKEND/
│   ├── src/
│   │   ├── config/          # MongoDB and Gemini configuration
│   │   ├── constants/       # Supported document types
│   │   ├── controllers/     # API request handlers
│   │   ├── middleware/      # Authentication, uploads and errors
│   │   ├── models/          # Mongoose data models
│   │   ├── routes/          # Express API routes
│   │   ├── services/        # Extraction, analysis, reconciliation,
│   │   │                   # assistant, storage and Passport logic
│   │   └── utils/           # Helpers, responses and validation
│   ├── tests/               # Backend automated tests
│   ├── uploads/              # Local upload directory (gitkeep only)
│   ├── .env.example
│   ├── package.json
│   └── server.js
│
├── FRONTEND/
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   ├── context/         # Authentication context
│   │   ├── hooks/           # Frontend hooks
│   │   ├── pages/           # Application pages
│   │   ├── services/        # API client and service calls
│   │   └── utils/           # Formatting and UI helpers
│   ├── .env.example
│   ├── package.json
│   └── index.html
│
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites

Install the following before running the project:

- Node.js (20 LTS or a compatible current LTS release recommended).
- npm (included with Node.js).
- A MongoDB database, either local or hosted.
- A Google Gemini API key for document extraction and AI assistant features.

### 1. Clone the repository

```bash
git clone https://github.com/Akhil-nair-10/Paytm-Pramaan.git
cd Paytm-Pramaan
```

### 2. Configure the backend

Open a terminal in the repository root:

```powershell
cd BACKEND
Copy-Item .env.example .env
npm install
```

Open `BACKEND/.env` and fill in the required values. See [Environment Variables](#environment-variables).

### 3. Configure the frontend

Open a second terminal in the repository root:

```powershell
cd FRONTEND
Copy-Item .env.example .env
npm install
```

The default frontend API URL points to `http://localhost:5000/api`. Change it only if your backend runs at another address.

### 4. Start the backend

From the `BACKEND` directory:

```bash
npm run dev
```

The backend uses the configured `PORT` (default `5000`). Its health endpoint is:

```text
http://localhost:5000/api/health
```

### 5. Start the frontend

From the `FRONTEND` directory in the second terminal:

```bash
npm run dev
```

Open the local Vite URL shown in the terminal, normally:

```text
http://localhost:5173
```

You should now be able to register, sign in and use the application.

---

## Environment Variables

### Backend — `BACKEND/.env`

| Variable | Purpose | Example / default |
|---|---|---|
| `PORT` | Port used by the Express server | `5000` |
| `NODE_ENV` | Runtime environment | `development` |
| `MONGODB_URI` | MongoDB connection string | Your MongoDB URI |
| `JWT_SECRET` | Secret used to sign JWTs | A long, random secret |
| `JWT_EXPIRES_IN` | JWT expiration | `7d` |
| `GEMINI_API_KEY` | Server-side Gemini API key | Your Gemini API key |
| `GEMINI_MODEL` | Gemini model identifier | Application default is used if blank |
| `FRONTEND_URL` | Allowed frontend origin for CORS | `http://localhost:5173` |
| `UPLOAD_DIR` | Directory for uploaded documents | `./uploads` |

Example:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_supported_gemini_model
FRONTEND_URL=http://localhost:5173
UPLOAD_DIR=./uploads
```

Do not commit `.env` files or expose `GEMINI_API_KEY` in frontend code. The Gemini key belongs only on the backend.

### Frontend — `FRONTEND/.env`

```env
VITE_API_URL=http://localhost:5000/api
```

Vite environment variables prefixed with `VITE_` are embedded into the client build. Never put private keys or secrets in frontend environment variables.

---

## Running Tests

The backend includes automated tests for financial analysis, extraction validation, payout reconciliation and selected API/security behaviours.

From the `BACKEND` directory:

```bash
npm test
```

Run the backend syntax check with:

```bash
npm run check
```

Build the frontend production bundle from the `FRONTEND` directory:

```bash
npm run build
```

The automated tests cover service logic and selected API behaviours. They do not replace end-to-end testing with a live MongoDB database, live Gemini API credentials, real uploaded financial documents or the deployed Render environment.

---

## API Overview

All API routes are prefixed with `/api`. Protected routes require the JWT authentication mechanism used by the application.

### Health

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| `GET` | `/api/health` | API health check | No |

### Authentication

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| `POST` | `/api/auth/register` | Register a user | No |
| `POST` | `/api/auth/login` | Sign in | No |
| `GET` | `/api/auth/me` | Get current authenticated user | Yes |

### User profile

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| `GET` | `/api/users/profile` | Get user profile | Yes |
| `PUT` | `/api/users/profile` | Update user profile | Yes |

### Documents

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| `POST` | `/api/documents/upload` | Upload a document (`multipart/form-data`, file field `file`; includes `documentType` and optional `platform`) | Yes |
| `GET` | `/api/documents` | List the user's documents | Yes |
| `GET` | `/api/documents/:id` | Get a document | Yes |
| `POST` | `/api/documents/:id/retry` | Retry processing | Yes |
| `DELETE` | `/api/documents/:id` | Delete a document and its associated records | Yes |

Supported `documentType` values:

- `earnings_statement`
- `bank_statement`
- `expense_record`
- `other`

### Financial data

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| `GET` | `/api/financial/overview` | Financial overview | Yes |
| `GET` | `/api/financial/records` | User's extracted financial records | Yes |
| `GET` | `/api/financial/monthly` | Monthly breakdown | Yes |
| `GET` | `/api/financial/platforms` | Platform breakdown | Yes |
| `GET` | `/api/financial/reconciliation` | Payout-reconciliation summary | Yes |
| `GET` | `/api/financial/completeness` | Evidence/document completeness indicator | Yes |

### AI assistant

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| `POST` | `/api/assistant/chat` | Ask a question using the user's financial context | Yes |

### Financial Passport

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| `GET` | `/api/passport/preview` | Get Passport data preview | Yes |
| `GET` | `/api/passport/download` | Download the Financial Passport PDF | Yes |
| `POST` | `/api/passport/share` | Run the prototype's simulated sharing action | Yes |

The share endpoint is a simulation. It does not send data to a lender or confirm lender receipt, eligibility or approval.

---

## Deployment

The application can be deployed as two services:

- **Frontend:** Render Static Site.
- **Backend:** Render Web Service.
- **Database:** A reachable MongoDB deployment.

Deployment settings and dashboard labels can change; verify the current Render configuration before deploying.

### Backend web service

Suggested Render configuration:

| Setting | Value |
|---|---|
| Service type | Web Service |
| Root Directory | `BACKEND` |
| Build Command | `npm install` |
| Start Command | `npm start` (or `node server.js`) |

Configure the backend environment variables from the [Backend environment](#backend--backendenv) section. Set:

- `NODE_ENV=production`
- `MONGODB_URI` to the deployed MongoDB connection string.
- `JWT_SECRET` to a strong, unique secret.
- `GEMINI_API_KEY` and `GEMINI_MODEL` for AI features.
- `FRONTEND_URL` to the deployed frontend origin.
- `UPLOAD_DIR` to the persistent disk mount path, for example `/var/data/uploads`.

### Persistent document storage

The backend stores uploaded documents on disk. A normal ephemeral service filesystem should not be treated as durable storage.

For Render:

1. Attach a Persistent Disk to the backend service.
2. Choose a mount path, for example `/var/data`.
3. Set `UPLOAD_DIR=/var/data/uploads`.
4. Redeploy and test upload, processing, document deletion and persistence after a restart.

If a persistent disk is not attached and mounted, uploaded files may be lost when the service restarts or is redeployed. MongoDB stores document metadata and financial records; the uploaded file itself is stored in the configured upload directory.

### Frontend static site

Suggested Render configuration:

| Setting | Value |
|---|---|
| Service type | Static Site |
| Root Directory | `FRONTEND` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |

Set the frontend environment variable:

```env
VITE_API_URL=https://YOUR-BACKEND-SERVICE.onrender.com/api
```

Add a rewrite rule for client-side routing:

| Source | Destination | Action |
|---|---|---|
| `/*` | `/index.html` | Rewrite |

Because Vite embeds `VITE_API_URL` at build time, trigger a new frontend build after changing it.

---

## Security and Data Handling

The prototype includes several baseline safeguards:

- Password hashing with `bcryptjs`.
- JWT-protected application routes.
- User-scoped database queries for personal documents and financial records.
- Upload size and MIME-type restrictions for PDF, JPG and PNG files.
- Server-side upload storage rather than public static file serving.
- Helmet security headers, CORS configuration and API rate limiting.
- Input validation for selected user and extraction inputs.
- Gemini credentials are read by the backend, not the frontend.

These controls are not a claim of production-grade security or regulatory compliance. MIME-type checks alone do not prove that a file is safe or authentic. A production deployment would require a fuller security review, robust file-content validation/scanning, access and retention policies, privacy/legal review, monitoring, backup strategy and appropriate consent controls.

Only upload documents you have the right to use. Avoid using real personal financial information in public demos, screenshots, sample repositories or issue reports.

---

## Current Limitations

Pramaan is a hackathon prototype. The following limitations are known and should be considered when evaluating its outputs:

1. **No source authentication:** Uploaded PDFs and images are user-provided evidence. Extraction does not prove that a document came from a bank or gig platform.
2. **Reconciliation is heuristic:** Amount/date and available descriptive evidence can produce false, ambiguous or missed matches. Partial payouts and multiple same-day transactions require careful review.
3. **Financial component association:** Incentives, deductions and separate payouts can be difficult to distinguish when source documents lack unique payout references. Similar-looking records must not automatically be assumed to be duplicates.
4. **Extraction can be wrong:** Gemini may omit, misread or misclassify values. Schema validation catches some invalid output but cannot guarantee semantic correctness or arithmetic consistency in every document.
5. **No live platform integrations:** The prototype does not directly connect to gig-platform accounts to retrieve earnings history.
6. **No Account Aggregator integration:** The prototype does not connect to the RBI-regulated Account Aggregator ecosystem.
7. **No lender integration:** The Financial Passport is downloadable by the user; the sharing action is simulated and no lender receives it.
8. **No lending decision:** Pramaan does not calculate a credit score, determine creditworthiness, approve loans or guarantee access to financial products.
9. **External services are required:** Full functionality depends on a reachable MongoDB database and configured Gemini access. Live external-service and deployment behaviour must be tested in the target environment.
10. **Prototype storage model:** Uploaded files depend on the configured filesystem. A durable production setup needs persistent storage or a suitable object-storage service, plus backup and retention policies.

---

## Roadmap

Potential next steps, subject to user research, partner feasibility, consent, security and regulatory review:

### Near term

- Improve payout identity and duplicate detection using stronger source references.
- Strengthen reconciliation for partial payouts, multiple same-day credits and ambiguous candidates.
- Add arithmetic consistency checks and clearer record-level review workflows.
- Expand automated tests with realistic synthetic edge cases and end-to-end integration tests.
- Improve provenance visibility so users can trace profile values back to their source documents.

### Future exploration

- Consent-based integrations with gig platforms for structured earnings data.
- Eligible financial-data integrations through authorised and regulated ecosystem participants, where appropriate.
- User-controlled, consent-based sharing with financial institutions or service partners.
- Longitudinal financial history and additional financial-readiness insights.
- Stronger source assurance, privacy controls, auditability and production-grade infrastructure.

These are roadmap directions, not capabilities currently delivered by the prototype.

---

## Hackathon Context

Pramaan was developed as a concept for the **Paytm Build for India AI Hackathon**, under the cross-cutting/underserved-segment problem direction.

The project explores how a payments and financial-services ecosystem could help gig workers organise their fragmented financial activity into a more understandable and reusable financial identity.

The potential Paytm opportunity is a useful worker-facing financial utility that could support ongoing engagement and, subject to partnerships and eligibility, create pathways to relevant financial services. The business case, adoption, data access and lender value remain hypotheses that require validation with workers and ecosystem partners.

> This is an independent hackathon prototype and does not imply endorsement, ownership, partnership or integration by Paytm or any named financial institution or gig platform.

---

## Disclaimer

Pramaan is an experimental software prototype for organising and understanding user-supplied financial records. It is provided for demonstration and evaluation purposes only. It is not financial, lending, legal or tax advice; it is not a credit bureau, lender, bank or regulated Account Aggregator; and it does not verify the authenticity of uploaded documents. Users and any third parties must independently review source documents and make their own assessments. No financial product eligibility, credit decision, approval or outcome is guaranteed.

---

## Acknowledgements

- [React](https://react.dev/)
- [Vite](https://vite.dev/)
- [Express](https://expressjs.com/)
- [MongoDB](https://www.mongodb.com/)
- [Google Gemini API](https://ai.google.dev/)
- [Recharts](https://recharts.org/)
- [Lucide](https://lucide.dev/)
