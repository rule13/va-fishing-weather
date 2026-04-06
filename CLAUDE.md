# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start development server at http://localhost:3000
npm run build    # Production build
npm run start    # Start production server
npm run lint     # Run ESLint
```

No test framework is configured.

## Architecture

Next.js 16 App Router project using React 19, TypeScript, and Tailwind CSS v4.

- `app/layout.tsx` — root layout with Geist font variables and full-height flex body
- `app/page.tsx` — home page (Server Component by default)
- `app/globals.css` — global styles loaded via layout

This is an early-stage scaffold. The weather widget functionality has not been built yet.

## Key conventions

- Use App Router conventions: Server Components by default, `'use client'` only when interactivity is required.
- In Next.js 16, use `proxy.ts` instead of `middleware.ts` for request interception.
- Tailwind CSS v4 is configured via `postcss.config.mjs` — there is no `tailwind.config.*` file; customizations go in CSS using `@theme`.
