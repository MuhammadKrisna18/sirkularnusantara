# SirkularNusantara — PWA Offline-First & Backend SQLite

Aplikasi prototipe **SirkularNusantara (Varian J)** untuk ekosistem pengelolaan sampah berbasis:
- **Frontend:** React + Vite + Tailwind CSS + **PWA (`vite-plugin-pwa`)** + **IndexedDB (`Dexie.js`)**
- **Backend:** Node.js (Express) + **SQLite (`node:sqlite`)** + **Append-Only Audit Log (SHA-256)**

## Struktur Folder
- `backend/` — REST API, skema SQLite (8 tabel inti sesuai System Design), dan *seed data* 3 lokasi pilot & 12 TPS3R.
- `frontend/` — PWA Offline-First dengan IndexedDB (`Dexie.js`), *Role Switcher* 5 peran, serta tampilan *Mobile-First* dan *Web Dashboard*.

## Cara Menjalankan
1. Install dependensi:
   ```bash
   npm run install:all
   ```
2. Jalankan backend & frontend secara bersamaan:
   ```bash
   npm run dev
   ```
