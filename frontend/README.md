# HireProof frontend

Next.js (App Router) + React 19 + TypeScript + Tailwind CSS v4.

## Run

Start the backend on port 8000 first (see `../backend/README.md`), then:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. For a production build: `npm run build`, then `npm run start`.

## How it connects

`next.config.ts` passes every `/api` call to the backend at `http://127.0.0.1:8000`. Set `BACKEND_URL` to use another address.
Keep `compress: false` there, or live evidence may arrive all at once.

| Path | What it is |
|---|---|
| `src/app/` | Page, layout, fonts and global styles |
| `src/components/HireProofApp.tsx` | Main app: tabs and investigation flow |
| `src/components/` | Scanner, live view, report, placement portal, help |
| `src/api.ts` | Calls to the backend |

## Install on a phone

The app is an installable PWA (manifest in `src/app/manifest.ts`, icons and `sw.js` in `public/`). `sw.js` stores only the
offline page, never offers or reports. Phones install it only over HTTPS, so it must be hosted first. To try it on an Android phone now:

1. Turn on USB debugging on the phone and connect it by USB.
2. In Chrome on the computer open `chrome://inspect/#devices`, choose Port forwarding, and add `3000` to `localhost:3000`.
3. In Chrome on the phone open `http://localhost:3000`, then choose Install app from the menu.

The app listens only on this computer. It has no student login, so do not open it to a network without adding one.
