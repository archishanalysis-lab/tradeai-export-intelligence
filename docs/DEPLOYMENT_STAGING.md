# TradeAI Staging Deployment

Recommended staging stack:

| Layer | Platform |
| --- | --- |
| Frontend | Vercel |
| Backend | Render or Railway |
| Database | MongoDB Atlas |
| Images | Cloudinary |
| Redis | Upstash |

## 1. MongoDB Atlas

1. Create an Atlas cluster.
2. Create a database user.
3. Allow Render/Railway network access.
4. Copy the connection string into `MONGO_URI`.

## 2. Backend On Render

Use `render.yaml` from repo root.

Required env vars:

```txt
MONGO_URI=
JWT_SECRET=
FRONTEND_URL=https://tradeai-export-intelligence.vercel.app
COMTRADE_API_KEY=
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

After deploy, test:

```txt
GET https://tradeai-export-intelligence-1.onrender.com/
GET https://tradeai-export-intelligence-1.onrender.com/health
POST https://tradeai-export-intelligence-1.onrender.com/api/auth/login
```

## 3. Frontend On Vercel

Set frontend API URL before deploy by adding this snippet before page scripts when needed:

```html
<script>
  window.TRADEAI_API_URL = "https://tradeai-export-intelligence-1.onrender.com/api";
</script>
```

Current static deployment is configured in `vercel.json`.

Current frontend domain:

```txt
https://tradeai-export-intelligence.vercel.app
```

## 4. Cloudinary

Add keys to backend env. Upload routes:

```txt
POST /api/uploads/product-image
POST /api/uploads/certificates
POST /api/uploads/catalogs
POST /api/uploads/invoices
```

In production, Cloudinary must be configured before uploads are accepted. If Cloudinary environment variables are missing, the upload routes fail safely instead of returning local `/uploads` URLs.

## 5. Master Data Seeding

Before first launch, validate and seed the Phase 1 master data from `backend/`:

```bash
npm run validate:master
npm run seed:master
```

The master seed performs key-based upserts. In production, it is blocked unless `ALLOW_MASTER_SEED=true` is explicitly set for an approved deployment run.

## 6. Upstash Redis

Not wired as production BullMQ yet. Add later:

```bash
npm install bullmq ioredis
```

Then replace `queueService.js` memory queue with Redis-backed jobs.

## 7. Staging Smoke Test

Run the checklist in:

- `docs/API_TEST_CHECKLIST.md`
- `docs/TESTING_WORKFLOWS.md`

Minimum smoke flow:

1. Register exporter.
2. Create product.
3. Run product matches.
4. Upload product image.
5. Create inquiry.
6. Change inquiry status.
7. Run HS analytics.
8. Ask Copilot recommendation.
