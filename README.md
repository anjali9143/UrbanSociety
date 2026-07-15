<div align="center">

# 🏙️ Urban Community Hub

### A Smart Society Management Mobile Application

[![React Native](https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Razorpay](https://img.shields.io/badge/Razorpay-02042B?style=for-the-badge&logo=razorpay&logoColor=3395FF)](https://razorpay.com/)

<br/>

*An all-in-one mobile platform for managing residential communities — from facility bookings and complaint resolution to service provider management and digital payments.*

<br/>

[Features](#-features) · [Architecture](#-architecture) · [Installation](#-installation) · [Usage](#-usage) · [Screenshots](#-screenshots) · [Tech Stack](#-tech-stack)

</div>

---

## 📋 Table of Contents

- [Features](#-features)
- [Architecture](#-architecture)
- [Role-Based Access](#-role-based-access)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Installation](#-installation)
- [Database Schema](#-database-schema)
- [API Integration](#-api-integration)
- [Usage](#-usage)
- [Contributing](#-contributing)
- [License](#-license)

---

## ✨ Features

### 🏠 For Residents
| Feature | Description |
|---------|-------------|
| **Smart Complaints** | Submit complaints with AI-powered categorization and priority detection |
| **Facility Booking** | Book amenities (gym, pool, hall, court) with date/time slot selection |
| **Digital Payments** | Pay maintenance, facility fees, and repair charges via Razorpay |
| **Rate Providers** | Rate and review service providers after job completion |
| **Notice Board** | View society announcements and notices |
| **Profile Management** | Edit profile details, view payment history |

### 🛡️ For Admins
| Feature | Description |
|---------|-------------|
| **Dashboard Analytics** | Real-time stats on complaints, bookings, residents |
| **Complaint Management** | Review, assign providers, verify completion |
| **Booking Approvals** | Approve/reject facility booking requests |
| **Provider Assignment** | Assign repair work with type selection and pricing |
| **Completion Verification** | Verify provider work before marking resolved |

### 🔧 For Service Providers
| Feature | Description |
|---------|-------------|
| **Job Dashboard** | View offered, active, and completed jobs |
| **Job Lifecycle** | Accept → Start Work → Mark Complete workflow |
| **Earnings Tracker** | Track total earnings and job history |
| **Reviews & Ratings** | View ratings from residents |
| **Profile Management** | Edit profile, set availability status |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────┐
│                    Mobile App                        │
│              (React Native + Expo)                   │
│                                                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐   │
│  │ Resident │  │  Admin   │  │ Service Provider │   │
│  │  Portal  │  │  Portal  │  │     Portal       │   │
│  └────┬─────┘  └────┬─────┘  └────────┬─────────┘   │
│       │              │                 │              │
│  ┌────┴──────────────┴─────────────────┴──────────┐  │
│  │           Zustand State Management             │  │
│  └────────────────────┬───────────────────────────┘  │
└───────────────────────┼──────────────────────────────┘
                        │
                        ▼
┌───────────────────────────────────────────────────────┐
│                   Supabase Backend                     │
│                                                        │
│  ┌──────────┐  ┌───────────┐  ┌────────────────────┐  │
│  │   Auth   │  │ Database  │  │    Storage          │  │
│  │  (OTP)   │  │(PostgreSQL│  │ (Complaint Images)  │  │
│  └──────────┘  │  + RLS)   │  └────────────────────┘  │
│                └───────────┘                           │
└───────────────────────────────────────────────────────┘
                        │
                        ▼
┌───────────────────────────────────────────────────────┐
│              External Services                         │
│  ┌──────────────┐  ┌──────────────────────────────┐   │
│  │   Razorpay   │  │   AI Categorization Engine   │   │
│  │  (Payments)  │  │  (Complaint Classification)  │   │
│  └──────────────┘  └──────────────────────────────┘   │
└───────────────────────────────────────────────────────┘
```

---

## 👥 Role-Based Access

The app implements **three distinct user roles** with phone-based OTP authentication:

```mermaid
graph TD
    A[Login via Phone OTP] --> B{User Role}
    B -->|Admin Phone| C[🛡️ Admin Dashboard]
    B -->|role = provider| D[🔧 Provider Dashboard]
    B -->|role = resident/owner/tenant| E[🏠 Resident Dashboard]
    
    C --> C1[Manage Complaints]
    C --> C2[Approve Bookings]
    C --> C3[Assign Providers]
    C --> C4[Verify Completions]
    
    D --> D1[View Jobs]
    D --> D2[Accept/Complete Work]
    D --> D3[Track Earnings]
    
    E --> E1[File Complaints]
    E --> E2[Book Facilities]
    E --> E3[Make Payments]
    E --> E4[Rate Providers]
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React Native + Expo | Cross-platform mobile app |
| **Language** | TypeScript | Type-safe development |
| **Navigation** | Expo Router | File-based routing |
| **State** | Zustand | Lightweight state management |
| **Backend** | Supabase | Auth, Database, Storage, RLS |
| **Database** | PostgreSQL | Relational data with Row Level Security |
| **Auth** | Supabase Auth (OTP) | Phone-based authentication |
| **Payments** | Razorpay | Payment gateway integration |
| **UI** | Custom Components | Dark-themed, glassmorphic design |
| **Icons** | Ionicons | Consistent icon system |
| **Gradients** | expo-linear-gradient | Visual polish |

---

## 📁 Project Structure

```
mobile-app/
├── app/                          # All screens (file-based routing)
│   ├── _layout.tsx               # Root navigation
│   ├── index.tsx                 # Auth router (splash)
│   │
│   ├── (auth)/                   # Authentication
│   │   ├── login.tsx             # Phone + OTP login
│   │   └── register.tsx          # User registration
│   │
│   ├── (resident)/               # Resident portal
│   │   ├── _layout.tsx           # Tab navigation
│   │   ├── index.tsx             # Dashboard
│   │   ├── profile.tsx           # Profile management
│   │   ├── facilities/
│   │   │   ├── index.tsx         # Facility listing
│   │   │   └── book.tsx          # Booking with slot selection
│   │   ├── complaints/
│   │   │   ├── index.tsx         # Complaint list
│   │   │   ├── new.tsx           # AI-powered submission
│   │   │   ├── [id].tsx          # Detail + rate provider
│   │   │   └── approvals.tsx     # Owner approval queue
│   │   ├── payments/
│   │   │   └── index.tsx         # Payments + Razorpay
│   │   └── notices/
│   │       └── index.tsx         # Society notices
│   │
│   ├── (admin)/                  # Admin portal
│   │   ├── _layout.tsx           # Tab navigation
│   │   ├── index.tsx             # Analytics dashboard
│   │   ├── complaints.tsx        # Manage + assign providers
│   │   ├── bookings.tsx          # Approve/reject bookings
│   │   └── settings.tsx          # App settings
│   │
│   └── (provider)/               # Service provider portal
│       ├── _layout.tsx           # Tab navigation
│       ├── index.tsx             # Jobs dashboard + earnings
│       └── profile.tsx           # Profile, reviews, help
│
├── hooks/                        # Custom data hooks
│   ├── useBookings.ts            # Booking CRUD
│   └── useComplaints.ts          # Complaint CRUD + AI
│
├── store/
│   └── authStore.ts              # Zustand auth state
│
├── lib/
│   └── supabase.ts               # Supabase client config
│
├── utils/
│   └── constants.ts              # Colors, types, pricing
│
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema.sql     # Full database schema
│       └── 006_provider_enhancements.sql  # Provider workflow additions
│
├── app.json                      # Expo config
├── eas.json                      # EAS Build profiles
├── package.json                  # Dependencies
└── tsconfig.json                 # TypeScript config
```

---

## 🚀 Installation

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- [Expo Go](https://expo.dev/client) app on your phone
- [Supabase](https://supabase.com/) account (free tier)
- [Razorpay](https://razorpay.com/) account (test mode)

### Step 1 — Clone & Install

```bash
git clone https://github.com/yourusername/urban-community-hub.git
cd urban-community-hub/mobile-app
npm install
```

### Step 2 — Supabase Setup

1. Create a new Supabase project
2. Run the migration files in order:
   ```
   supabase/migrations/001_initial_schema.sql
   supabase/migrations/006_provider_enhancements.sql
   ```
3. Enable **Phone Auth** in Supabase Dashboard → Authentication → Providers
4. Update `lib/supabase.ts` with your project URL and anon key:
   ```typescript
   const supabaseUrl = 'YOUR_SUPABASE_URL';
   const supabaseAnonKey = 'YOUR_SUPABASE_ANON_KEY';
   ```

### Step 3 — Razorpay Setup

1. Create a Razorpay account
2. Get test API keys from Razorpay Dashboard
3. Update the payment configuration with your key

### Step 4 — Run the App

```bash
# Start with Expo Go (LAN mode)
npx expo start --lan

# If LAN doesn't work, use tunnel
npx expo start --tunnel

# Clear cache if needed
npx expo start --lan --clear
```

Scan the QR code with **Expo Go** on your phone.

---

## 🗄️ Database Schema

### Core Tables

| Table | Description |
|-------|-------------|
| `profiles` | User profiles (name, phone, role, flat_number) |
| `complaints` | Complaints with AI categorization and repair tracking |
| `bookings` | Facility bookings with admin approval workflow |
| `payments` | Payment records (maintenance, facility, repair) |
| `facilities` | Available amenities (gym, pool, hall, etc.) |
| `facility_slots` | Time slot management for bookings |
| `service_providers` | Provider profiles, ratings, availability |
| `jobs` | Work assignments linking providers to complaints |
| `reviews` | Provider ratings and reviews from residents |
| `notices` | Society announcements |

### Security

All tables implement **Row Level Security (RLS)** policies ensuring:
- Residents can only view/edit their own data
- Admins have full management access
- Providers can only access their assigned jobs
- Phone-based OTP authentication via Supabase Auth

---

## 🔌 API Integration

### Supabase
- **Authentication**: Phone OTP sign-in/sign-up
- **Database**: PostgreSQL with real-time subscriptions
- **Storage**: Complaint image uploads
- **RLS**: Role-based data access control

### Razorpay
- **Payment Gateway**: Secure payment processing
- **Test Mode**: Full checkout UI with test credentials
- **Payment Types**: Maintenance, facility booking, repair charges

### AI Engine
- **Complaint Categorization**: Auto-classifies complaints into categories
- **Priority Detection**: AI-assigned priority levels (low/medium/high/critical)
- **Image Analysis**: Detects issues from uploaded photos

---

## 💡 Usage

### Complaint → Resolution Workflow

```
1. Resident raises complaint (with optional photo)
      ↓
2. AI categorizes & assigns priority
      ↓
3. Admin reviews → Assigns provider + repair type + price
      ↓
4. Provider accepts job → Starts work → Marks complete
      ↓
5. Admin verifies completion → Complaint resolved
      ↓
6. Payment created for resident → Resident pays
      ↓
7. Resident rates the provider ⭐
```

### Facility Booking Workflow

```
1. Resident selects facility → Picks date & time slot
      ↓
2. Booking created with "pending_admin" status
      ↓
3. Admin approves/rejects booking
      ↓
4. If approved → Payment record created
      ↓
5. Resident pays via Razorpay → Booking confirmed
```

---

## 🎨 Design System

The app uses a **custom dark theme** with glassmorphic elements:

| Token | Value | Usage |
|-------|-------|-------|
| Background | `#12121d` | Main background |
| Surface | `#1c1c2e` | Cards and containers |
| Primary | `#8781ff` | Primary actions |
| Accent Green | `#81c784` | Success states |
| Accent Amber | `#ffb785` | Warnings, provider theme |
| Accent Teal | `#4dd0e1` | Info states |
| Error | `#ff6b6b` | Error states |

---

## 📦 Build & Deploy

### Generate APK (Free)

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Build APK
eas build --platform android --profile preview
```

### Generate AAB (Play Store)

```bash
eas build --platform android --profile production
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

<div align="center">

**Built with ❤️ for smarter urban communities**

</div>
