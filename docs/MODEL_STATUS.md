# TradeAI Model Status

Status labels are based on actual imports in `backend/controllers/` and `backend/routes/` only.

- `Active`: imported and used by at least one controller or route.
- `Legacy`: imported by a controller or route but superseded or partially replaced by another active model.
- `Unused / Candidate for removal`: not imported anywhere in controllers or routes.

## Model Inventory

| Model file | Status | Evidence | Note |
| --- | --- | --- | --- |
| `AiReport.js` | Active | `adminController.js`, `reportController.js` | Stores organization-scoped AI report records; overlaps with `Report.js`, which stores saved generated report history. |
| `AnalyticsEvent.js` | Active | `adminController.js`, `analyticsController.js`, `recommendationController.js` | Stores frontend/API analytics events for admin overview and recommendation tracking. |
| `Buyer.js` | Active | `adminController.js`, `buyerController.js`, `savedItemController.js` | Stores buyer/importer lead records used by buyer discovery, admin review and saved buyer flows. |
| `CompanyProfile.js` | Active | `adminController.js`, `authController.js`, `marketplaceController.js`, `profileController.js`, `savedItemController.js` | Stores organization company profiles used for marketplace listing and profile management. |
| `CompanyReview.js` | Active | `marketplaceController.js` | Stores marketplace company reviews. |
| `Contact.js` | Active | `adminController.js`, `contactController.js` | Stores contact and MVP feedback submissions for admin review. |
| `CopilotMessage.js` | Active | `routes/copilot.js` | Stores Copilot question/answer history for protected Copilot flow. |
| `Country.js` | Active | `masterDataController.js` | Stores Phase 1 country master data for read-only `/api/master` endpoints. |
| `Deal.js` | Active | `dealController.js` | Stores deal pipeline records connected to buyer/product/inquiry workflows. |
| `DemoIntelligence.js` | Unused / Candidate for removal | No controller or route import found | Stores demo corridor/report metadata for seed data; not used by live controller/route code in this import audit. |
| `GeneratedReport.js` | Unused / Candidate for removal | No controller or route import found | Suspected unused; overlaps with active `Report.js` and `AiReport.js` report-storage concepts. |
| `Guidance.js` | Active | `masterDataController.js` | Stores curated compliance, document, payment and logistics guidance for `/api/master`. |
| `HsCode.js` | Active | `masterDataController.js` | Stores curated HS code master data and search metadata. |
| `Inquiry.js` | Active | `adminController.js`, `inquiryController.js` | Stores buyer/product inquiries and negotiation messages. |
| `KycDocument.js` | Active | `adminController.js`, `profileController.js` | Stores KYC document metadata for profile submission and admin review. |
| `MarketplaceIntroRequest.js` | Active | `marketplaceIntroController.js` | Stores public marketplace introduction or contact requests. |
| `Organization.js` | Active | `authController.js`, `billingController.js`, `profileController.js` | Stores tenant/workspace records and plan ownership. |
| `Payment.js` | Active | `billingController.js` | Stores Razorpay/manual payment records for billing history and verification. |
| `Product.js` | Active | `adminController.js`, `inquiryController.js`, `marketplaceController.js`, `productController.js`, `savedItemController.js` | Stores export-ready product records used across marketplace, inquiry, admin and saved-product flows. |
| `Report.js` | Active | `recommendationController.js`, `reportController.js`, `routes/copilot.js` | Stores saved generated reports and trade readiness/export opportunity history; overlaps with `AiReport.js` and unused `GeneratedReport.js`. |
| `ReportExport.js` | Active | `reportController.js` | Stores report export/download audit records. |
| `ReportRequest.js` | Active | `adminController.js`, `reportRequestController.js` | Stores public export report requests and admin review state. |
| `SavedCompany.js` | Active | `savedItemController.js` | Stores saved company-profile records; overlaps with generic `SavedItem.js` for saved-entity behavior. |
| `SavedItem.js` | Active | `savedItemController.js` | Stores generic saved buyer/supplier/product/market references; overlaps with specialized `SavedCompany.js` and `SavedProduct.js`. |
| `SavedProduct.js` | Active | `savedItemController.js` | Stores saved product records; overlaps with generic `SavedItem.js` for saved-entity behavior. |
| `Shipment.js` | Unused / Candidate for removal | No controller or route import found | Suspected future-ready/unused shipment tracking model; no active route/controller dependency found. |
| `Subscription.js` | Active | `authController.js`, `billingController.js`, `productController.js`, `profileController.js`, `reportController.js` | Stores plan, billing status and usage counters for gated features. |
| `TradeCorridor.js` | Active | `masterDataController.js` | Stores curated country-corridor master data for read-only `/api/master` endpoints. |
| `User.js` | Active | `adminController.js`, `authController.js`, `billingController.js` | Stores authenticated users, roles, status and organization membership. |
| `UserPreference.js` | Active | `routes/userPreferenceRoutes.js` | Stores dashboard/user preference settings. |

## Legacy Status

No controller/route-imported model was labeled `Legacy` in this pass because no direct import evidence showed a model as superseded while still actively imported. The main overlap areas to watch are report storage (`Report.js`, `AiReport.js`, `GeneratedReport.js`) and saved-item storage (`SavedItem.js`, `SavedCompany.js`, `SavedProduct.js`).
