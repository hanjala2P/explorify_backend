# Explorify Backend

A backend service for **Explorify** built with Node.js, Express, TypeScript, Prisma, and MongoDB—featuring OTP-based authentication, Property/Room Category/Booking/Review management, Billing, and Stripe & SSLCommerz payment integrations.

## Live Links

* **Frontend App (Firebase Hosting):** https://explorify-64b2e.web.app
* **Backend Production URL (Vercel):** https://hotel-backend-a545oqu0n-disentra.vercel.app/
* **Health Check:** https://hotel-backend-a545oqu0n-disentra.vercel.app/api/v1/health

---

## Tech Stack

* **Runtime & Framework:** Node.js, Express, TypeScript
* **Database & ORM:** MongoDB, Prisma ORM
* **Authentication & Security:** JWT (`HS256`), `bcryptjs`, `cookie-parser`, `helmet`, `cors`, `express-rate-limit`
* **Payments:** Stripe (PaymentIntents + raw webhook verification), SSLCommerz (HTTPS API flow)
* **Media & Mail:** Cloudinary, Nodemailer (SMTP)
* **Logging & Tooling:** Winston (console-only on serverless runtimes, daily rotating files locally), Morgan, ESLint, TypeScript (`tsc`)

---

## Project Structure

```text
backend/
├── api/
│   └── index.ts                      # Vercel serverless entry point
├── src/
│   ├── app.ts                        # Express app, rate limiters, raw webhook, CORS, error handlers
│   ├── server.ts                     # DB connect, conditional DNS fallback, graceful shutdown
│   ├── app/
│   │   ├── config/                   # App & env configuration
│   │   ├── constants/                # Shared messages & constants
│   │   ├── errors/                   # ApiError & error utilities
│   │   ├── lib/                      # Prisma client, logger
│   │   ├── middlewares/              # auth, globalErrorHandler, notFound
│   │   ├── modules/
│   │   │   ├── auth/                 # Auth & OTP flows
│   │   │   ├── billing/              # Invoices & extra charges
│   │   │   ├── bookings/             # Booking CRUD & status updates
│   │   │   ├── dashboard/            # Overview, operations, revenue stats
│   │   │   ├── health/               # Health check service
│   │   │   ├── properties/           # Property controller/service/interface
│   │   │   ├── reviews/              # Reviews, replies, rating aggregates
│   │   │   └── roomCategories/       # Room category controller/service/interface
│   │   ├── routes/                   # Route aggregator (/api/v1)
│   │   └── utils/                    # catchAsync, sendResponse, httpStatus, stripe, sslcommerz
│   └── types/                        # Express request augmentations (e.g., IAuthUser)
├── vercel.json                       # Vercel routing & build configuration
└── .env.example
