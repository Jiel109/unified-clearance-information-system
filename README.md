# Unified Clearance Information System
A web-based clearance and document processing system for the Registrar's Office and students of STI College Caloocan. It streamlines document requests, centralizes clearance endorsements across participating departments, and manages pick-up scheduling. Data is stored online through Supabase.

---

## ✨ Features

### Student
* **Document Requests:** File, view, update, and cancel document requests. Each request shows a fixed document fee and processing time.
* **Live Clearance Tracking:** See the clearance status from each department (Library, Accounting, Guidance Office, MIS, Student Affairs) on every request.
* **Profile:** View student information and edit contact details.
* **Pick-up Scheduling:** Choose a pick-up date and time slot once a request is ready.
* **Rescheduling:** Move a pick-up appointment up to 3 times per request, with a required reason (Emergency, Illness, Schedule Conflict, Transportation Problem, or Other).
* **Pick-up Slip:** View, print, or download a pick-up slip to present at the Registrar's Office.

### Departments (Library, Accounting, Guidance Office, MIS, Student Affairs)
* **Department Clearance:** Approve requests or place them on hold with remarks for unsettled obligations.
* **Scheduling:** View pick-up schedules.

### Registrar
* **Clearance Audit:** Consolidated, read-only view of every department's clearance decision per request.
* **Scheduling:** Manage pick-up slots and reschedule appointments.
* **Reschedule Logs:** See the full history of each reschedule (who changed it, old and new schedule, and the reason).
* **Automated Email Notices:** Students are emailed automatically when their pick-up is rescheduled.

### Account Management (Admin, Registrar, MIS)
* **Student Accounts:** Create, view, update, and delete student accounts.
* **Batch Upload:** Create up to 500 student accounts at once from a CSV file (a template file is provided in the page).

### Admin
* Full access to every page above, including all user accounts and reschedule logs.

---

## Project Directory Structure

```text
unified-clearance-information-system/
├── index.html                  # HTML entry point with meta tags and root mount
├── package.json                # Project dependencies and npm scripts
├── tsconfig.json               # TypeScript compiler configurations
├── vite.config.ts              # Vite configuration with React & Tailwind plugins
│
├── supabase/
│   ├── config.toml             # Supabase project configuration
│   └── functions/
│       └── send-reschedule-email/
│           └── index.ts        # Edge function that emails students about reschedules
│
└── src/
    ├── main.tsx                # Mounts React DOM to the #root element
    ├── App.tsx                 # Root component that loads the authentication gate
    ├── index.css               # Global stylesheets and Tailwind CSS directives
    │
    ├── types/
    │   └── index.ts            # TypeScript interfaces (Roles, StudentProfile, Requests, Statuses)
    │
    ├── constants/
    │   └── reschedule.ts       # Reschedule rules (limit per request, reasons, text length)
    │
    ├── services/
    │   ├── auth_service.ts         # Supabase client, sign-in, sign-out, and session handling
    │   ├── request_service.ts      # Document request CRUD
    │   ├── clearance_service.ts    # Department clearance decisions
    │   ├── schedule_service.ts     # Pick-up scheduling, rescheduling, and reschedule logs
    │   ├── notification_service.ts # Calls the reschedule email function
    │   └── admin_service.ts        # Account management and batch student creation
    │
    ├── utils/
    │   ├── slipExport.ts       # Print and image download for pick-up slips
    │   └── studentCsv.ts       # CSV parsing, row checking, and template for batch upload
    │
    ├── components/
    │   ├── AuthGate.tsx            # Shows the login page or the app depending on the session
    │   ├── AppLayout.tsx           # Main layout and role-based page access
    │   ├── NavBar.tsx              # Top navigation bar, session indicators, and sign-out
    │   ├── StatusBadge.tsx         # Color-coded badges for clearance & request states
    │   ├── ProfileModal.tsx        # Modal for viewing student info and editing contact details
    │   ├── RequestModal.tsx        # Modal for selecting documents & filing/updating requests
    │   ├── ConfirmationModal.tsx   # Acknowledgment popup after request submission
    │   ├── ConfirmActionModal.tsx  # Confirmation popup before important actions
    │   ├── PickupDetailsModal.tsx  # Pick-up slip view, print, and download
    │   ├── RescheduleHistory.tsx   # Reschedule log list for a request
    │   └── BulkStudentUpload.tsx   # CSV batch upload for student accounts
    │
    └── pages/
        ├── LoginPage.tsx               # Login portal (username or email + password)
        ├── StudentDashboard.tsx        # Student Portal: Requests, profile, and live clearance tracking
        ├── DepartmentClearancePage.tsx # Department Console: Approvals and obligation holds
        ├── RegistrarDashboard.tsx      # Registrar Desk: Consolidated cross-department clearance audit
        ├── SchedulingPage.tsx          # Scheduling Subsystem: Pick-up slots and rescheduling
        └── AccountManagementPage.tsx   # Account Management: User accounts and batch upload
```

---

## 🚀 Getting Started

### 1. Prerequisites
Ensure **Node.js** (v18 or higher) and **npm** are installed on your machine.

### 2. Installation
```bash
# Clone or navigate to the project directory
e.g. "cd unified-clearance-information-system"

# Install dependencies
npm install
```

### 3. Run Development Server
```bash
npm run dev
```
Open your browser and navigate to `http://localhost:5173`.

### Other Commands
```bash
npm run build     # Type-check and build for production
npm run preview   # Preview the production build
npm run lint      # Check the code with ESLint
```

---

## 👥 Role Testing Guide

On the Login screen, sign in with the **username** and **password** below. The pages you see depend on the account's role:

| Role | Username | Password | Pages |
|---|---|---|---|
| Super Administrator | `ADMIN-001` | `AdminSecurePassword@123` | All pages |
| Student | `2000368966` | `passwordstud123` | Student Portal, Scheduling |
| Registrar | `REG-02` | `password` | Clearance Audit, Scheduling, Account Management |
| Library | `LIB-01` | `password` | Department Clearance, Scheduling |
| Accounting | `ACC-01` | `password` | Department Clearance, Scheduling |
| Guidance Office | `GUID-01` | `password` | Department Clearance, Scheduling |
| MIS | `MIS-02` | `password` | Department Clearance, Scheduling, Account Management |
| Student Affairs | `OSA-01` | `password` | Department Clearance, Scheduling |
