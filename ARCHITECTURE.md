# TradeAI Architecture

## Tech Stack

### Frontend

- HTML
- CSS
- JavaScript
- Static pages
- Vercel deployment

### Backend

- Node.js
- Express.js
- MongoDB
- JWT authentication
- Render/Railway deployment

### External Services

- MongoDB Atlas
- Cloudinary
- Razorpay scaffold
- OpenAI / AI Copilot fallback
- UN Comtrade API fallback/demo data
- Future Redis/Upstash queue

## Backend Package

The runnable Node.js package lives in `backend/package.json`. There is no root-level `package.json` in the current project structure.

## Mounted Backend Routes

`backend/server.js` currently mounts these API namespaces:

- `/api/auth`
- `/api/admin`
- `/api/analytics`
- `/api/buyers`
- `/api/billing`
- `/api/compliance`
- `/api/contact`
- `/api/deals`
- `/api/guide`
- `/api/products`
- `/api/recommendations`
- `/api/preferences`
- `/api/inquiries`
- `/api/marketplace-intros`
- `/api/marketplace`
- `/api/master`
- `/api/profile`
- `/api/report-requests`
- `/api/reports`
- `/api/saved-items`
- `/api/trade`
- `/api/trade-data`
- `/api/trade-news`
- `/api/copilot`
- `/api/uploads`

Health checks are available at `/health` and `/api/health`. Local uploaded assets are served from `/uploads` only when local upload serving is enabled outside production.

## Root Project Structure

```txt
EX-IM/
├── assets/
├── backend/
├── css/
├── docs/
├── js/
├── pages/
├── index.html
├── backend/package.json
├── render.yaml
├── vercel.json
├── PROJECT_OVERVIEW.md
├── ARCHITECTURE.md
├── TASKS.md
└── CODEX_RULES.md
```
