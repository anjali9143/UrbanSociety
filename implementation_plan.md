# Urban Community Service Hub — Revised Implementation Plan

> **Stack: Google Stitch (UI) + Claude/Antigravity (Code) + Supabase (Backend-as-a-Service)**
>
> **Goal:** Build a production-ready mobile app for residential society operations — distributed via a **shareable APK download link** — using the simplest, cheapest, fastest stack possible.

---

## Table of Contents

1. [New Stack Overview](#1-new-stack-overview)
2. [Who Does What — Tool Roles](#2-who-does-what--tool-roles)
3. [Architecture](#3-architecture)
4. [Tech Stack Finalized](#4-tech-stack-finalized)
5. [Project Structure](#5-project-structure)
6. [Supabase Database Design](#6-supabase-database-design)
7. [Module-by-Module Implementation](#7-module-by-module-implementation)
8. [AI Integration](#8-ai-integration)
9. [Deployment & Distribution](#9-deployment--distribution)
10. [Compressed Timeline (23 Days)](#10-compressed-timeline-23-days)
11. [Accounts Checklist](#11-accounts-checklist)
12. [Decisions Made](#12-decisions-made)

---

## 1. New Stack Overview

### Why This Stack Is Better For You

| Problem with Old Stack | How New Stack Fixes It |
|---|---|
| 8 separate accounts to manage | **4-5 accounts** total |
| Custom JWT auth code (~500 lines) | **Supabase Auth** — built-in, 0 lines |
| Custom image upload (Multer + Cloudinary) | **Supabase Storage** — built-in, ~10 lines |
| Full Express.js backend (~2000 lines) | **Supabase auto-APIs + Edge Functions** — ~60% less code |
| Separate MongoDB setup | **Supabase PostgreSQL** — built into same dashboard |
| Design UI from scratch | **Google Stitch** — AI generates React Native screens from prompts |
| Everything coded manually via Claude | **Stitch designs → Claude codes the logic** — faster workflow |

### The 3-Tool Workflow

```
┌─────────────────────────────────────────────────────────┐
│                    YOUR WORKFLOW                         │
│                                                         │
│  1. STITCH (Google Labs)                                │
│     └─ "Design a login screen with phone OTP input"     │
│     └─ Generates UI code (React/JSX) + layout           │
│     └─ You export/copy the generated code               │
│                                                         │
│  2. CLAUDE / ANTIGRAVITY (This tool)                    │
│     └─ Takes Stitch's UI code                           │
│     └─ Adapts it for React Native + Expo                │
│     └─ Adds business logic, API calls, navigation       │
│     └─ Writes Supabase queries, Edge Functions           │
│     └─ Builds AI service, payment integration           │
│                                                         │
│  3. SUPABASE (Backend-as-a-Service)                     │
│     └─ Database (PostgreSQL) — auto-REST API            │
│     └─ Auth (email/phone OTP) — built-in                │
│     └─ Storage (images) — built-in                      │
│     └─ Edge Functions (custom logic) — serverless       │
│     └─ Realtime (live updates) — built-in               │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Who Does What — Tool Roles

| Task | Tool | How |
|---|---|---|
| **Design screens** | Google Stitch | Prompt: "Create a resident dashboard with complaint cards, booking button, pay bill button" → get JSX code |
| **Adapt UI for React Native** | Claude (here) | Convert Stitch's web JSX → React Native components with NativeWind |
| **Navigation & routing** | Claude | Set up Expo Router, role-based navigation |
| **Database schema** | Claude + Supabase Dashboard | Design tables, set up RLS policies |
| **Authentication (phone OTP, email)** | Supabase Auth | Built-in — just configure in dashboard |
| **Image uploads** | Supabase Storage | Built-in — `supabase.storage.upload()` |
| **API calls from app** | Supabase JS SDK | `supabase.from('complaints').select()` — no custom backend needed |
| **Custom business logic** | Supabase Edge Functions | Razorpay webhooks, AI service calls, PDF generation |
| **AI classification** | Claude + Flask | Build Flask service, deploy to HuggingFace Spaces |
| **Payments (UPI)** | Claude | Razorpay WebView integration in Expo |
| **Push notifications** | Claude + Firebase | FCM setup via Supabase triggers |
| **APK build & distribution** | EAS Build | `eas build -p android --profile preview` |

---

## 3. Architecture

```mermaid
graph TB
    subgraph "Design Phase"
        ST["Google Stitch (MCP)"]
        ST -->|"generates UI code"| FE
    end

    subgraph "Mobile App (React Native + Expo)"
        FE["Frontend Screens"]
        NAV["Expo Router Navigation"]
        SDK["Supabase JS SDK"]
        RZP["Razorpay WebView"]
    end

    subgraph "Supabase (All-in-One Backend)"
        AUTH["Auth (Email + Phone OTP)"]
        DB["PostgreSQL Database"]
        STORE["Storage (Images)"]
        EDGE["Edge Functions"]
        RT["Realtime Subscriptions"]
        RLS["Row Level Security"]
    end

    subgraph "External Services"
        AI["Flask AI Service (HuggingFace Spaces)"]
        PAY["Razorpay (UPI + Cards)"]
        FCM["Firebase Cloud Messaging"]
    end

    FE --> NAV
    FE --> SDK
    FE --> RZP
    SDK --> AUTH
    SDK --> DB
    SDK --> STORE
    SDK --> RT
    DB --> RLS
    EDGE -->|"calls"| AI
    EDGE -->|"calls"| PAY
    EDGE -->|"triggers"| FCM
```

---

## 4. Tech Stack Finalized

### Frontend (Mobile App)

| Layer | Technology | Purpose |
|---|---|---|
| Framework | React Native + Expo SDK 52 | Cross-platform mobile |
| UI Design | **Google Stitch (MCP)** | AI-generated screens |
| Styling | NativeWind v4 | TailwindCSS for React Native |
| Navigation | Expo Router | File-based routing |
| State | Zustand | Lightweight state management |
| Forms | React Hook Form + Zod | Validation |
| Image Picker | expo-image-picker | Camera/gallery |
| PDF | expo-print + expo-sharing | Receipts |
| Payments | Custom WebView (Razorpay) | UPI + Cards |
| Notifications | expo-notifications | Push via FCM |
| Auth Storage | expo-secure-store | Persist session |

### Backend (Supabase — ALL IN ONE)

| Feature | Supabase Component | Replaces |
|---|---|---|
| Database | PostgreSQL (500 MB free) | MongoDB Atlas |
| Auth | Supabase Auth (50K MAU free) | Custom JWT + bcrypt |
| File Storage | Supabase Storage (1 GB free) | Cloudinary |
| REST API | Auto-generated from tables | Custom Express routes |
| Realtime | Supabase Realtime | Custom WebSockets |
| Serverless Functions | Edge Functions (500K invocations/mo) | Express controllers |
| Security | Row Level Security (RLS) | Custom middleware |

### External Services (Only What Supabase Can't Do)

| Service | Provider | Why Separate |
|---|---|---|
| AI Models | Flask on HuggingFace Spaces (free) | Python ML models can't run in Supabase |
| Payments | Razorpay (test mode, free) | Payment gateway needs dedicated integration |
| Push Notifications | Firebase FCM (free) | Supabase doesn't have native push |
| SMS OTP | Twilio (free trial $15.50) | Supabase uses Twilio for phone auth under the hood |
| APK Builds | Expo EAS (30 free builds/mo) | Build & distribute APK |

---

## 5. Project Structure

```
UrbanSociety/
├── mobile-app/                        # React Native Expo project
│   ├── app/                           # Expo Router (file-based routing)
│   │   ├── (auth)/                    # Auth screens
│   │   │   ├── login.tsx              # Phone/email login
│   │   │   ├── signup.tsx             # Role + account type selection
│   │   │   └── verify-otp.tsx         # OTP verification
│   │   ├── (resident)/               # Resident tab screens
│   │   │   ├── _layout.tsx            # Bottom tab navigator
│   │   │   ├── index.tsx              # Dashboard
│   │   │   ├── complaints/
│   │   │   │   ├── index.tsx          # Complaint list
│   │   │   │   ├── new.tsx            # Raise complaint
│   │   │   │   └── [id].tsx           # Complaint detail
│   │   │   ├── facilities/
│   │   │   │   ├── index.tsx          # Facility list
│   │   │   │   └── book.tsx           # Book facility
│   │   │   ├── payments/
│   │   │   │   ├── index.tsx          # Payment history
│   │   │   │   └── pay.tsx            # Pay via Razorpay (UPI)
│   │   │   ├── notices.tsx            # Society notices
│   │   │   └── services.tsx           # Local service providers
│   │   ├── (admin)/                   # Admin screens
│   │   │   ├── _layout.tsx
│   │   │   ├── index.tsx              # Admin dashboard + analytics
│   │   │   ├── complaints.tsx         # Manage complaints (AI tags)
│   │   │   ├── users.tsx              # User management
│   │   │   ├── notices.tsx            # Create/send notices
│   │   │   └── bookings.tsx           # Booking logs
│   │   ├── (provider)/               # Service Provider screens
│   │   │   ├── _layout.tsx
│   │   │   ├── index.tsx              # Job dashboard
│   │   │   └── jobs/[id].tsx          # Job detail
│   │   ├── (owner)/                   # Owner-specific
│   │   │   └── approvals.tsx          # Repair request approvals
│   │   ├── _layout.tsx                # Root layout
│   │   └── index.tsx                  # Splash → auth redirect
│   ├── components/                    # Reusable UI
│   │   ├── ui/                        # Button, Card, Input, Modal, Badge
│   │   ├── ComplaintCard.tsx
│   │   ├── FacilityCard.tsx
│   │   ├── NoticeCard.tsx
│   │   ├── PaymentCard.tsx
│   │   └── ProviderCard.tsx
│   ├── lib/
│   │   └── supabase.ts               # Supabase client init (THE ONLY BACKEND CONFIG)
│   ├── hooks/                         # Custom hooks
│   │   ├── useAuth.ts                 # Auth state from Supabase
│   │   ├── useComplaints.ts           # CRUD via supabase.from('complaints')
│   │   ├── useBookings.ts
│   │   └── useNotifications.ts
│   ├── store/                         # Zustand stores
│   │   └── authStore.ts
│   ├── utils/
│   │   └── constants.ts               # Colors, enums, Supabase URL
│   ├── assets/                        # Images, fonts
│   ├── app.json
│   ├── eas.json                       # APK build config
│   └── package.json
│
├── supabase/                          # Supabase project config
│   ├── migrations/                    # SQL migration files
│   │   └── 001_initial_schema.sql     # All tables + RLS policies
│   └── functions/                     # Edge Functions (serverless)
│       ├── classify-complaint/        # Calls Flask AI service
│       │   └── index.ts
│       ├── create-payment/            # Razorpay order creation
│       │   └── index.ts
│       ├── verify-payment/            # Razorpay signature verification
│       │   └── index.ts
│       ├── send-notification/         # Firebase FCM push
│       │   └── index.ts
│       └── generate-receipt/          # PDF receipt
│           └── index.ts
│
├── ai-service/                        # Flask AI microservice
│   ├── app.py                         # Flask app (NLP + Image endpoints)
│   ├── models/
│   │   ├── nlp_classifier.py          # MiniLM complaint classifier
│   │   └── image_classifier.py        # MobileNet image classifier
│   ├── requirements.txt
│   ├── Dockerfile                     # For HuggingFace Spaces
│   └── README.md
│
└── docs/
    ├── SETUP.md                       # How to set up locally
    └── API.md                         # Edge Functions documentation
```

> [!TIP]
> **Notice how much simpler this is!** No `backend/` folder with Express.js, no `routes/`, no `controllers/`, no `middleware/`. Supabase handles ALL of that. We only write Edge Functions for things Supabase can't do natively (AI calls, Razorpay, FCM).

---

## 6. Supabase Database Design

### PostgreSQL Tables (via Supabase Dashboard or SQL Migration)

```sql
-- ============================================
-- USERS (extends Supabase auth.users)
-- ============================================
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    role TEXT NOT NULL CHECK (role IN ('resident', 'admin', 'provider')),
    account_type TEXT CHECK (account_type IN ('owner', 'tenant')),
    flat_number TEXT,
    linked_owner_id UUID REFERENCES public.profiles(id),
    permission_level TEXT DEFAULT 'full' CHECK (permission_level IN ('view', 'full')),
    fcm_token TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- COMPLAINTS (AI-powered)
-- ============================================
CREATE TABLE public.complaints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    image_url TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in-progress', 'resolved', 'rejected')),
    ai_category TEXT,           -- auto-tagged by MiniLM
    ai_priority TEXT CHECK (ai_priority IN ('low', 'medium', 'high', 'critical')),
    ai_confidence REAL,
    ai_image_label TEXT,        -- auto-tagged by MobileNet
    assigned_provider_id UUID REFERENCES public.profiles(id),
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

-- ============================================
-- FACILITIES
-- ============================================
CREATE TABLE public.facilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,         -- 'Gym', 'Hall', 'Garden', 'Pool'
    description TEXT,
    max_capacity INT,
    price_per_slot DECIMAL(10,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- FACILITY SLOTS
-- ============================================
CREATE TABLE public.facility_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
    slot_date DATE NOT NULL,
    slot_time TEXT NOT NULL,    -- '09:00-10:00', '10:00-11:00', etc.
    is_available BOOLEAN DEFAULT TRUE
);

-- ============================================
-- BOOKINGS
-- ============================================
CREATE TABLE public.bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    facility_id UUID NOT NULL REFERENCES public.facilities(id),
    slot_id UUID NOT NULL REFERENCES public.facility_slots(id),
    booking_date DATE NOT NULL,
    status TEXT DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'completed')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PAYMENTS
-- ============================================
CREATE TABLE public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    type TEXT NOT NULL CHECK (type IN ('maintenance', 'booking', 'repair')),
    amount DECIMAL(10,2) NOT NULL,
    razorpay_order_id TEXT,
    razorpay_payment_id TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
    receipt_url TEXT,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- NOTICES
-- ============================================
CREATE TABLE public.notices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES public.profiles(id),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    priority TEXT DEFAULT 'normal' CHECK (priority IN ('normal', 'urgent')),
    push_sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- SERVICE PROVIDERS
-- ============================================
CREATE TABLE public.service_providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    service_type TEXT NOT NULL CHECK (service_type IN ('plumber', 'electrician', 'maid', 'carpenter', 'painter', 'cleaner')),
    description TEXT,
    avg_rating REAL DEFAULT 0,
    total_jobs INT DEFAULT 0,
    is_available BOOLEAN DEFAULT TRUE
);

-- ============================================
-- JOBS
-- ============================================
CREATE TABLE public.jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id UUID NOT NULL REFERENCES public.service_providers(id),
    complaint_id UUID REFERENCES public.complaints(id),
    status TEXT DEFAULT 'offered' CHECK (status IN ('offered', 'accepted', 'in-progress', 'completed', 'rejected')),
    quoted_price DECIMAL(10,2),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
);

-- ============================================
-- REVIEWS
-- ============================================
CREATE TABLE public.reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    provider_id UUID NOT NULL REFERENCES public.service_providers(id),
    job_id UUID REFERENCES public.jobs(id),
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- REPAIR REQUESTS (Tenant → Owner approval)
-- ============================================
CREATE TABLE public.repair_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.profiles(id),
    owner_id UUID NOT NULL REFERENCES public.profiles(id),
    description TEXT NOT NULL,
    image_url TEXT,
    status TEXT DEFAULT 'pending-approval' CHECK (status IN ('pending-approval', 'approved', 'rejected', 'completed')),
    payment_responsibility TEXT DEFAULT 'owner' CHECK (payment_responsibility IN ('owner', 'tenant', 'split')),
    estimated_cost DECIMAL(10,2),
    owner_remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Row Level Security (RLS) Policies

```sql
-- Example RLS for complaints: users see only their own, admins see all
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own complaints"
    ON public.complaints FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all complaints"
    ON public.complaints FOR SELECT
    USING (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

CREATE POLICY "Users can create complaints"
    ON public.complaints FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can update complaints"
    ON public.complaints FOR UPDATE
    USING (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- Similar RLS policies for all other tables...
```

> [!NOTE]
> **No backend auth middleware needed!** RLS does all the access control at the database level. The Supabase SDK automatically includes the user's auth token in every request.

### ER Diagram

```mermaid
erDiagram
    PROFILES ||--o{ COMPLAINTS : raises
    PROFILES ||--o{ BOOKINGS : makes
    PROFILES ||--o{ PAYMENTS : pays
    PROFILES ||--o{ REPAIR_REQUESTS : "raises (tenant)"
    PROFILES ||--o{ REPAIR_REQUESTS : "approves (owner)"
    PROFILES ||--o{ REVIEWS : writes
    PROFILES ||--o{ NOTICES : "sends (admin)"
    PROFILES ||--o{ SERVICE_PROVIDERS : "registers as"
    COMPLAINTS }o--o| PROFILES : "assigned to (provider)"
    SERVICE_PROVIDERS ||--o{ JOBS : has
    FACILITIES ||--o{ FACILITY_SLOTS : has
    FACILITY_SLOTS ||--o{ BOOKINGS : "booked via"
    COMPLAINTS ||--o{ JOBS : "linked to"
```

---

## 7. Module-by-Module Implementation

### Module 1: Auth (Supabase Built-in)

**Zero custom backend code needed!**

```typescript
// lib/supabase.ts — THE ENTIRE BACKEND CONNECTION
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

const supabaseUrl = 'https://your-project.supabase.co';
const supabaseAnonKey = 'your-anon-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: {
      getItem: (key) => SecureStore.getItemAsync(key),
      setItem: (key, value) => SecureStore.setItemAsync(key, value),
      removeItem: (key) => SecureStore.deleteItemAsync(key),
    },
  },
});
```

```typescript
// Signup with email
const { data, error } = await supabase.auth.signUp({
  email: 'user@example.com',
  password: 'password123',
});

// Signup with phone (SMS OTP via Twilio — configured in Supabase dashboard)
const { data, error } = await supabase.auth.signInWithOtp({
  phone: '+919876543210',
});

// Verify OTP
const { data, error } = await supabase.auth.verifyOtp({
  phone: '+919876543210',
  token: '123456',
  type: 'sms',
});
```

> [!IMPORTANT]
> **SMS OTP in Supabase:** Supabase uses **Twilio under the hood** for phone auth. You'll configure your Twilio credentials in the Supabase dashboard (Auth → Providers → Phone). Same free trial credit ($15.50 ≈ 300 SMS) — but zero custom code!

---

### Module 2: Complaints (Supabase CRUD + AI Edge Function)

**Data operations — direct from app, no backend:**

```typescript
// Create complaint
const { data, error } = await supabase
  .from('complaints')
  .insert({
    user_id: user.id,
    title: 'Water leak in bathroom',
    description: 'Pipe burst under sink...',
    image_url: uploadedImageUrl,
  })
  .select()
  .single();

// After insert, call Edge Function to classify with AI
const { data: aiResult } = await supabase.functions.invoke('classify-complaint', {
  body: { complaint_id: data.id, text: data.description, image_url: data.image_url }
});

// List user's complaints (RLS auto-filters to current user)
const { data: complaints } = await supabase
  .from('complaints')
  .select('*, profiles(name)')
  .order('created_at', { ascending: false });
```

**Image upload — Supabase Storage:**

```typescript
// Upload complaint image
const { data, error } = await supabase.storage
  .from('complaint-images')
  .upload(`${user.id}/${Date.now()}.jpg`, imageFile, {
    contentType: 'image/jpeg',
  });

const imageUrl = supabase.storage
  .from('complaint-images')
  .getPublicUrl(data.path).data.publicUrl;
```

---

### Module 3: Payments (Edge Function for Razorpay)

```typescript
// Edge Function: create-payment/index.ts
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import Razorpay from 'npm:razorpay';

const razorpay = new Razorpay({
  key_id: Deno.env.get('RAZORPAY_KEY_ID')!,
  key_secret: Deno.env.get('RAZORPAY_KEY_SECRET')!,
});

serve(async (req) => {
  const { amount, type, user_id } = await req.json();
  
  const order = await razorpay.orders.create({
    amount: amount * 100, // paise
    currency: 'INR',
    receipt: `receipt_${Date.now()}`,
  });

  // Save to database
  const supabase = createClient(/* ... */);
  await supabase.from('payments').insert({
    user_id, type, amount,
    razorpay_order_id: order.id,
    status: 'pending',
  });

  return new Response(JSON.stringify({
    order_id: order.id,
    amount: order.amount,
    key: Deno.env.get('RAZORPAY_KEY_ID'),
  }));
});
```

> [!TIP]
> **UPI is automatic!** Razorpay checkout shows UPI (GPay, PhonePe, Paytm) alongside cards. Test UPI ID: `success@razorpay`.

---

### Module 4: Notices, Providers, Admin

All using direct Supabase queries from the app — **no custom backend:**

```typescript
// Admin creates notice
await supabase.from('notices').insert({
  admin_id: user.id, title, body, priority: 'urgent'
});
// Then trigger push notification via Edge Function
await supabase.functions.invoke('send-notification', {
  body: { title, body, topic: 'all-residents' }
});

// List service providers with ratings
const { data: providers } = await supabase
  .from('service_providers')
  .select('*, profiles(name, phone), reviews(rating)')
  .eq('is_available', true);

// Admin analytics — single query!
const { data: stats } = await supabase.rpc('get_admin_stats');
```

---

## 8. AI Integration

**Same as before — Flask microservice on HuggingFace Spaces.**

The only difference: instead of Express.js calling the AI service, a **Supabase Edge Function** does it.

```typescript
// Edge Function: classify-complaint/index.ts
serve(async (req) => {
  const { complaint_id, text, image_url } = await req.json();
  
  // Call Flask AI service
  const aiResponse = await fetch('https://your-space.hf.space/predict/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  const { category, priority, confidence } = await aiResponse.json();

  // Update complaint with AI results
  const supabase = createClient(/* ... */);
  await supabase.from('complaints').update({
    ai_category: category,
    ai_priority: priority,
    ai_confidence: confidence,
  }).eq('id', complaint_id);

  return new Response(JSON.stringify({ category, priority, confidence }));
});
```

**Flask AI service remains unchanged** — MiniLM for text, MobileNet for images, deployed to HuggingFace Spaces (free).

---

## 9. Deployment & Distribution

### What Goes Where

| Component | Where | Cost |
|---|---|---|
| **Database + Auth + Storage + APIs** | Supabase (free project) | Free |
| **Edge Functions** | Supabase (500K invocations/mo) | Free |
| **AI Service** | HuggingFace Spaces (Docker) | Free |
| **Push Notifications** | Firebase (FCM) | Free |
| **APK Build** | Expo EAS Cloud | Free (30 builds/mo) |
| **APK Download Page** | GitHub Pages | Free |

### APK Distribution (Same as Before)

```json
// eas.json
{
  "build": {
    "preview": {
      "distribution": "internal",
      "android": { "buildType": "apk" }
    },
    "production": {
      "android": { "buildType": "apk" }
    }
  }
}
```

```bash
# Build APK → get download link → share!
eas build -p android --profile preview
```

> [!TIP]
> **Pro tip:** Host a simple landing page on GitHub Pages with a "Download APK" button pointing to your latest EAS build URL. Looks professional for demos.

---

## 10. Compressed Timeline (23 Days)

> [!IMPORTANT]
> **Stitch designs UI → Claude codes logic → Supabase handles backend. No time wasted on boilerplate.**

### Phase 1: Foundation + Auth (Days 1-5)

| # | Task | Tool | Time | Details |
|---|---|---|---|---|
| 1.1 | Set up Expo project | Claude | Day 1 | `npx create-expo-app`, install deps |
| 1.2 | Set up Supabase project | Supabase Dashboard | Day 1 | Create project, run SQL migration for all tables |
| 1.3 | Configure Supabase Auth | Supabase Dashboard | Day 1 | Enable email + phone (Twilio), set up RLS |
| 1.4 | Design auth screens | **Stitch** | Day 2 | Prompt: "Login, Signup, OTP screens for society app" |
| 1.5 | Code auth screens | Claude | Day 2-3 | Adapt Stitch output → React Native + Supabase auth |
| 1.6 | Role-based navigation | Claude | Day 4-5 | Expo Router groups: (auth), (resident), (admin), (provider), (owner) |

### Phase 2: Core Features (Days 6-12)

| # | Task | Tool | Time | Details |
|---|---|---|---|---|
| 2.1 | Design resident dashboard | **Stitch** | Day 6 | Dashboard cards, complaint list, booking section |
| 2.2 | Code complaint system | Claude | Day 6-7 | CRUD via Supabase SDK, image upload to Storage |
| 2.3 | Design admin panel | **Stitch** | Day 8 | Stats dashboard, complaint management, user list |
| 2.4 | Code facility & booking | Claude | Day 8-9 | Calendar, slot picker, booking confirmation |
| 2.5 | Code admin panel | Claude | Day 9-10 | Stats queries, complaint assignment, notices |
| 2.6 | Design provider dashboard | **Stitch** | Day 11 | Job cards, accept/reject, reviews |
| 2.7 | Code provider + notices | Claude | Day 11-12 | Provider jobs, review system, notice CRUD |

### Phase 3: AI + Payments + Advanced (Days 13-18)

| # | Task | Tool | Time | Details |
|---|---|---|---|---|
| 3.1 | Build Flask AI service | Claude | Day 13-14 | MiniLM + MobileNet, deploy to HuggingFace |
| 3.2 | Write classify Edge Function | Claude | Day 14-15 | Edge Function calls AI, updates complaint |
| 3.3 | Razorpay Edge Functions | Claude | Day 15-16 | create-payment + verify-payment Edge Functions |
| 3.4 | Razorpay WebView in app | Claude | Day 16 | UPI checkout flow |
| 3.5 | Firebase FCM setup | Claude | Day 16-17 | Push notification Edge Function + triggers |
| 3.6 | Tenant-Owner workflow | Claude | Day 17-18 | Repair requests, approval flow, payment split |

### Phase 4: Deploy + Demo (Days 19-23)

| # | Task | Tool | Time | Details |
|---|---|---|---|---|
| 4.1 | Deploy AI to HuggingFace | Claude | Day 19 | Push Dockerfile, verify endpoints |
| 4.2 | Deploy Edge Functions | Supabase CLI | Day 19 | `supabase functions deploy` |
| 4.3 | End-to-end testing | Manual | Day 20-21 | All 5 user role flows |
| 4.4 | Build APK | EAS | Day 21 | `eas build -p android --profile preview` |
| 4.5 | Seed demo data | Claude | Day 22 | Mock users, complaints, bookings |
| 4.6 | Landing page | Claude | Day 22-23 | GitHub Pages with download button |
| 4.7 | Demo recording | Manual | Day 23 | Screen record all features |

---

## 11. Accounts Checklist

> [!IMPORTANT]
> **Create these BEFORE we start coding.** Total time: ~20 minutes.

| # | Service | URL | What You Get | Time |
|---|---|---|---|---|
| 1 | **Supabase** | [supabase.com](https://supabase.com) | DB + Auth + Storage + Edge Functions (ALL FREE) | 5 min |
| 2 | **Expo** | [expo.dev](https://expo.dev) | EAS builds, APK download link | 2 min |
| 3 | **Google Stitch** | [stitch.withgoogle.com](https://stitch.withgoogle.com) | AI UI generation (via Google account) | 2 min |
| 4 | **Razorpay** | [dashboard.razorpay.com](https://dashboard.razorpay.com) | Test API keys (UPI supported) | 5 min |
| 5 | **HuggingFace** | [huggingface.co](https://huggingface.co) | Free AI model hosting (Spaces) | 2 min |
| 6 | **Firebase** | [console.firebase.google.com](https://console.firebase.google.com) | FCM push notifications | 5 min |
| 7 | **GitHub** | [github.com](https://github.com) | Code hosting + GitHub Pages | 2 min |

> [!NOTE]
> **Twilio is now optional as a separate signup!** Supabase has Twilio integration built into its Auth settings page. You'll enter Twilio credentials (Account SID, Auth Token, Messaging Service SID) directly in Supabase Dashboard → Auth → Phone Provider. You still need a Twilio account for the credentials, but no separate API code.

---

## 12. Decisions Made ✅

| Question | Decision | Rationale |
|---|---|---|
| **Frontend UI** | Google Stitch (MCP) | AI-generates screens, saves design time |
| **Backend Code** | Claude / Antigravity | Writes all logic, adapts Stitch output |
| **Database + Auth + Storage** | Supabase (single service) | Eliminates 4 separate services |
| **OTP Method** | Supabase Phone Auth (Twilio under the hood) | Zero custom code, same Twilio free tier |
| **Payment Gateway** | Razorpay (UPI native) | User has UPI, Razorpay supports it automatically |
| **AI Models** | Flask on HuggingFace Spaces | Free, Python-native, isolated from main app |
| **Image Model** | Pretrained MobileNet | Faster for compressed timeline |
| **Society Support** | Single society | Simpler, extensible later |
| **Timeline** | 23 days compressed | Build parallel, deploy continuously |

> [!WARNING]
> ### Free Tier Limitations
>
> - **Supabase free** — project pauses after **7 days of inactivity** (wakes up when accessed, ~30s cold start)
> - **Supabase free** — max 2 active projects, 500 MB DB, 1 GB storage
> - **HuggingFace Spaces** — may sleep after inactivity, first AI call slow
> - **EAS Free** — 30 builds/month, plan carefully
> - **Twilio trial** — ~300 SMS free, use Firebase test numbers during development

---

## Verification Plan

### Testing
- Test each user role flow end-to-end on Android device/emulator
- Verify Razorpay sandbox UPI payment + receipt PDF
- Verify SMS OTP arrives (Twilio via Supabase) and email OTP works
- Verify AI classification returns correct category/priority
- Confirm push notifications received on device
- Test APK install from shared download link on fresh device

### Demo Simulation
1. Login as **Admin** → dashboard, send notice, manage complaints
2. Login as **Resident (Owner)** → raise complaint with image → AI tags → book facility → pay via UPI
3. Login as **Resident (Tenant)** → raise repair request → wait for owner approval
4. Login as **Owner** → see tenant request → approve/reject
5. Login as **Service Provider** → see job → accept → complete → get review
6. Download APK from shared link on different device → install → login

---

## Next Steps

> [!IMPORTANT]
> **What to do NOW:**
> 1. ✅ Create the accounts listed in Section 11 (~20 min)
> 2. ✅ Install Stitch MCP in your IDE (if using Antigravity/Cursor)
> 3. ✅ Come back and tell me "ready" — I'll start building from Task 1.1
