# Next.js + Tailwind + shadcn/ui Starter

This repo contains a minimal Next.js 15 application pre-wired with Tailwind CSS and shadcn/ui primitives so you can start building interfaces immediately.

## What you get
- App Router project with TypeScript and ESLint configured
- Tailwind CSS theming tokens plus dark-mode ready CSS variables
- shadcn/ui utilities (`cn` helper, Button component) and Radix Slot support

## Getting started
1. Install dependencies: `npm install`
2. Ensure `.next` is writable (e.g., `sudo chown -R <user>:<group> /var/www/nextapp` on Linux servers).
3. Start the dev server: `npm run dev`
4. Run lint checks: `npm run lint`
5. Create a production build: `npm run build`

> Tip: If the project lives on a mounted volume that strips execute bits, re-enable them via `chmod +x node_modules/.bin/*` so the local Next.js CLI can run.

## Database & Prisma

Project ini menggunakan **Prisma 7** dengan **MySQL**. Konfigurasi koneksi database ada di `prisma.config.ts`.

### Setup:

1. **Buat file `.env`** di root project:
   ```
   DATABASE_URL="mysql://user:password@host:port/database"
   ```
   Ganti sesuai kredensial MySQL kamu.

2. **Generate Prisma Client:**
   ```bash
   npx prisma generate
   ```
   Perintah ini akan membuat client di folder `.prisma/` yang digunakan oleh `@prisma/client`.

3. **Sinkronisasi schema ke database:**
   ```bash
   npx prisma db push
   ```
   Atau untuk development dengan migration history:
   ```bash
   npx prisma migrate dev
   ```

4. Pastikan tabel (`User`, `Conversation`, `Message`, `VentSession`) sudah ada sebelum menjalankan fitur auth.

## Project layout
- `app/` – App Router entrypoints, global styles, and route definitions
- `components/` – Reusable UI components including shadcn/ui wrappers
- `lib/` – Shared utilities such as the `cn` helper

## Customization tips
- Tailwind tokens live in `tailwind.config.ts` and `app/globals.css`
- Add additional shadcn/ui components by running `npx shadcn-ui@latest add <component>` or manually copying patterns from `components/ui`
- Update `Metadata` in `app/layout.tsx` to match your project branding
- `next.config.mjs` ships with `optimizePackageImports` enabled; remove or extend the `experimental` block if you add more labs features.
