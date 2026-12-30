# PG-CRM - PG Management System

A production-ready, multi-tenant PG Management CRM built with Next.js 14, TypeScript, Tailwind CSS, Supabase PostgreSQL, and Google Drive integration.

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      PG-CRM Platform                            │
├─────────────────────────────────────────────────────────────────┤
│  Super Admin          │  PG Owner 1    │  PG Owner 2    │ ...  │
│  (Platform Manager)   │  (Isolated)    │  (Isolated)    │      │
│                       │  - Tenants     │  - Tenants     │      │
│  - Approve PGs        │  - Rooms/Beds  │  - Rooms/Beds  │      │
│  - Platform Settings  │  - Payments    │  - Payments    │      │
│  - View All PGs       │  - QR Code     │  - QR Code     │      │
│                       │  - Google Drive│  - Google Drive│      │
│                       │  - Staff       │  - Staff       │      │
└─────────────────────────────────────────────────────────────────┘
```

## 🚀 Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| **UI Components** | shadcn/ui (Radix UI primitives) |
| **Database** | Supabase PostgreSQL with Row Level Security |
| **Authentication** | Supabase Auth (Email/Password + OAuth) |
| **File Storage** | Individual PG Owner's Google Drive (OAuth 2.0) |
| **Charts** | Recharts |
| **Forms** | React Hook Form + Zod validation |
| **Hosting** | Vercel (recommended) |

## ✨ Features Implemented

### Phase 1 - Foundation ✅
- [x] Next.js 14 project with TypeScript & Tailwind
- [x] shadcn/ui component library (Button, Input, Card, Table, etc.)
- [x] Responsive dashboard layout (Sidebar + Header)
- [x] Dark/Light mode support
- [x] Comprehensive `.gitignore` and `.env.example`
- [x] ESLint + Prettier + Husky configuration

### Phase 2 - Database & Auth ✅
- [x] Complete SQL schema (3 migrations)
- [x] Multi-tenant architecture with RLS policies
- [x] User roles: Super Admin, PG Owner, Staff
- [x] Workspace isolation at database level
- [x] Audit logging for all entity changes
- [x] Auto-number generation (TN-, DG-, PAY-)

### Phase 3 - Dashboard UI ✅
- [x] Professional SaaS-style dashboard
- [x] Statistics cards with trends
- [x] Occupancy chart (Recharts)
- [x] Revenue chart (Recharts)
- [x] Recent registrations table
- [x] Quick summary panel

### Phase 4 - Page Structure ✅
- [x] **Dashboard** - Overview with charts & stats
- [x] **Tenants** - Search, filter, CRUD, CSV import ready
- [x] **Daily Guests** - Check-in/out, payment tracking
- [x] **Rooms & Beds** - Building→Floor→Room→Bed hierarchy
- [x] **Payments & Rent** - Monthly/daily, pending, receipts
- [x] **QR Registration** - Unique QR per PG, form configuration
- [x] **Reports** - Occupancy, revenue, turnover, templates
- [x] **Staff Management** - Invite, roles, granular permissions
- [x] **Google Drive** - OAuth connection, folder structure
- [x] **Settings** - General, rent, notifications, security

### Phase 5 - Database Functions ✅
- [x] Auto-checkout for daily guests (timezone-aware)
- [x] 24-hour personal data cleanup (GDPR/PDPB compliant)
- [x] Bed occupancy synchronization
- [x] Audit logging triggers
- [x] Scheduled cleanup function for cron

## 🔧 Setup Instructions

### Prerequisites
- Node.js 20+
- pnpm (recommended) or npm
- Supabase account
- Google Cloud Console project (for Drive OAuth)

### 1. Clone & Install

```bash
git clone https://github.com/propnthelp-sys/PG-CRM.git
cd PG-CRM
pnpm install
```

### 2. Environment Configuration

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

```env
# Supabase (get from Supabase Dashboard → Settings → API)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME="PG-CRM"

# Google OAuth (for PG Owner Drive integration)
# Create at: https://console.cloud.google.com/apis/credentials
# Authorized redirect URI: http://localhost:3000/api/auth/google/callback
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback

# Cron job secret (generate: openssl rand -hex 32)
CRON_SECRET=your-cron-secret
```

### 3. Database Setup

1. Create a new Supabase project
2. Go to SQL Editor in Supabase Dashboard
3. Run migrations in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_functions_triggers.sql`

### 4. Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Create OAuth 2.0 Client ID (Web application)
3. Add authorized redirect URI: `http://localhost:3000/api/auth/google/callback`
4. Enable **Google Drive API** in APIs & Services
5. Add scopes: `https://www.googleapis.com/auth/drive.file`

### 5. Run Development Server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000)

### 6. Scheduled Jobs (Production)

Set up cron to run every 15 minutes:

**Vercel Cron** (`vercel.json`):
```json
{
  "crons": [
    {
      "path": "/api/cron/cleanup",
      "schedule": "*/15 * * * *"
    }
  ]
}
```

**Or pg_cron** (in Supabase):
```sql
SELECT cron.schedule('run-cleanup', '*/15 * * * *', $$
  SELECT run_scheduled_cleanup();
$$);
```

**Or external cron** (cron-job.org, etc.):
```bash
curl -X POST https://your-app.vercel.app/api/cron/cleanup \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

## 📁 Project Structure

```
PG-CRM/
├── public/                    # Static assets
├── src/
│   ├── app/                   # Next.js App Router pages
│   │   ├── (dashboard)/       # Protected dashboard routes
│   │   │   ├── dashboard/     # Main dashboard
│   │   │   ├── tenants/       # Monthly tenant management
│   │   │   ├── daily-guests/  # Daily guest management
│   │   │   ├── rooms/         # Rooms & beds management
│   │   │   ├── payments/      # Rent & payment tracking
│   │   │   ├── qr/            # QR registration system
│   │   │   ├── reports/       # Analytics & reports
│   │   │   ├── staff/         # Staff management
│   │   │   ├── google-drive/  # Google Drive integration
│   │   │   └── settings/      # Configuration
│   │   ├── api/               # API routes
│   │   │   ├── auth/          # Authentication endpoints
│   │   │   ├── google/        # Google OAuth callbacks
│   │   │   └── cron/          # Scheduled job endpoints
│   │   ├── layout.tsx         # Root layout
│   │   └── page.tsx           # Home (redirects to dashboard)
│   ├── components/
│   │   ├── ui/                # shadcn/ui components
│   │   ├── layout/            # Sidebar, Header, DashboardLayout
│   │   ├── charts/            # StatCard, OccupancyChart, RevenueChart
│   │   ├── forms/             # Reusable form components
│   │   └── tenants/           # Tenant-specific components
│   ├── hooks/                 # Custom React hooks
│   ├── lib/
│   │   ├── supabase/          # Supabase clients (client, server, admin)
│   │   ├── utils.ts           # Utility functions
│   │   ├── validations/       # Zod schemas
│   │   ├── google/            # Google Drive API helpers
│   │   └── auth/              # Auth helpers
│   ├── styles/
│   │   └── globals.css        # Global styles + CSS variables
│   ├── types/
│   │   └── database.ts        # TypeScript types from DB schema
│   └── middleware.ts          # Auth middleware
├── supabase/
│   └── migrations/            # SQL migrations
├── .env.example               # Environment template
├── .gitignore                 # Git ignore rules
├── next.config.js             # Next.js configuration
├── tailwind.config.ts         # Tailwind configuration
├── tsconfig.json              # TypeScript configuration
├── package.json               # Dependencies
└── README.md                  # This file
```

## 🔐 Security Features

- **Row Level Security** - Database-level tenant isolation
- **Role-Based Access Control** - Super Admin, PG Owner, Staff
- **Granular Permissions** - Per-feature permissions for staff
- **Secure OAuth** - Google Drive tokens encrypted server-side
- **Audit Logging** - All changes tracked with old/new values
- **Data Retention** - Auto-cleanup of personal data (24h after checkout)
- **Input Validation** - Zod schemas on all forms/API
- **CSRF Protection** - SameSite cookies, secure headers

## 🧪 Testing

```bash
# Type checking
pnpm type-check

# Linting
pnpm lint

# Unit tests
pnpm test

# Build for production
pnpm build
```

## 🚀 Deployment

### Vercel (Recommended)

1. Push to GitHub
2. Import in Vercel
3. Add environment variables
4. Deploy

### Environment Variables for Production

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_APP_URL=https://your-domain.com
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=https://your-domain.com/api/auth/google/callback
CRON_SECRET=your-secure-random-string
```

## 📋 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/google` | GET | Initiate Google OAuth |
| `/api/auth/google/callback` | GET | Handle OAuth callback |
| `/api/cron/cleanup` | POST | Run scheduled cleanup (requires CRON_SECRET) |

## 🤝 Contributing

1. Create feature branch: `git checkout -b feature/amazing-feature`
2. Commit changes: `git commit -m 'Add amazing feature'`
3. Push branch: `git push origin feature/amazing-feature`
4. Open Pull Request

## 📄 License

MIT License - see LICENSE file for details.

## 🙋 Support

For issues and feature requests, please use the GitHub issue tracker.

---

**Built with ❤️ for PG owners everywhere**