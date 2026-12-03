# ProDesk

Wallpaper produktivitas interaktif untuk laptop dan PC (lewat Lively Wallpaper) dan aplikasi di HP Android (PWA). Satu Cloudflare Worker melayani tampilan dan API, datanya disimpan di Cloudflare D1, jadi semua perangkat memakai data yang sama.

## Susunan folder

- `src/` tampilan (Vite + TypeScript)
- `worker/` server API (Cloudflare Worker)
- `migrations/` struktur database D1
- `wrangler.jsonc` pengaturan Cloudflare

## Pemasangan pertama

1. `npm.cmd install`
2. `npx.cmd wrangler d1 create prodesk-db`, lalu salin `database_id` ke `wrangler.jsonc`
3. `npm.cmd run db:migrate`
4. `npx.cmd wrangler secret put SETUP_CODE` dan isi kode pendaftaran perangkat (simpan baik-baik)
5. `npm.cmd run deploy`

## Memperbarui

`git pull` lalu `npm.cmd run deploy`. Kalau ada file baru di `migrations/`, jalankan `npm.cmd run db:migrate` sebelum deploy.

## Mencoba di laptop tanpa deploy

Buat file `.dev.vars` berisi `SETUP_CODE=kode-tes`, lalu:

1. `npm.cmd run db:migrate:local`
2. `npm.cmd run preview`

## API

| Metode | Alamat | Keterangan |
| --- | --- | --- |
| GET | `/api/health` | Cek server dan database |
| POST | `/api/devices` | Daftarkan perangkat dengan `{ code, name }`, mengembalikan token |
| GET | `/api/me` | Perangkat yang sedang login |
| GET | `/api/state` | Ambil semua data |
| PUT | `/api/state` | Simpan semua data dengan `{ data, baseVersion }`. Balas 409 kalau data sudah diubah perangkat lain |
