# Student Task Manager System

A full-stack academic task management web application built with **React (Vite + Tailwind CSS)**, **Node.js (Express)**, and **SQLite** (via built-in `node:sqlite`, zero native setup required).

## Features

### Authentication & Profile
- Role-based **Login & Registration** (Student / Admin) with full validation
- Automatic role detection and dashboard redirect
- Secure JWT sessions and bcrypt password hashing
- **Profile Management** (edit details and optionally change password)

### Student Portal
- **Dashboard**: enrolled subjects, assignment counts, upcoming deadlines, recent submission statuses, and notices
- **My Subjects**: search and view only subjects mapped to the logged-in student
- **My Assignments**: filter by subject/status, view due dates and admin remarks
- **File Submissions**: upload completed work before the due date (prevents duplicates, auto-records submission date/time, supports download)

### Admin Portal
- **Dashboard & Reports**: KPI summary cards, submission status progress bars, per-subject activity table, and manageable Tasks & Announcements
- **Subject Management**: add/edit/delete subjects (unique subject code) and manage student enrollments
- **Assignment Management**: create/edit/delete assignments with future due-date validation
- **Submission Review**: view and download uploaded files, accept or decline submissions (remarks mandatory when declining)
- **User Management**: view/search students and admins, assign subjects to students, delete users

## Demo Accounts (Auto-seeded on first run)

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@imcc.edu` | `admin123` |
| **Student** | `aishwarya@imcc.edu` | `student123` |
| **Student** | `apoorva@imcc.edu` | `student123` |

## Database Schema (`backend/data/task_manager.db`)
- `users` (`user_id`, `roll_number`, `full_name`, `email`, `password`, `role`, `department`, `designation`, `semester`, `created_at`)
- `subjects` (`subject_id`, `subject_name`, `subject_code`, `description`, `created_by`, `created_at`)
- `student_subjects` (`id`, `student_id`, `subject_id`, `enrolled_at`)
- `assignments` (`assignment_id`, `subject_id`, `title`, `description`, `due_date`, `created_by`, `created_at`)
- `submissions` (`submission_id`, `assignment_id`, `student_id`, `file_name`, `file_path`, `file_size`, `submitted_at`, `status`, `remarks`, `reviewed_at`, `reviewed_by`)
- `announcements` (`announcement_id`, `title`, `tag`, `created_by`, `created_at`)

## Getting Started

Requires **Node.js 22.5+** (built-in `node:sqlite`).

### 1. Start the Backend API (port 5000)
```bash
cd backend
npm install
npm start
```

### 2. Start the Frontend App (port 5173)
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
