# SUNLIGHT — DJSIMTONY

Interactive 3D Red iPhone 18 Pro Max & Liquid Glass audio experience for the **SUNLIGHT** mix set by **DJSIMTONY**, configured with relative paths (`base: './'`) for static deployment on **GitHub Pages** and **Cloudflare Pages**.

## Media Assets (`public/`)

Replace the files in `public/` with your final production media using these exact filenames:

- `public/logo.png` — DJ brand emblem shown during the boot shine sequence and stage header
- `public/cover.jpg` — Mix cover artwork for **SUNLIGHT** by **DJSIMTONY**
- `public/sunlight-part-01.mp3` — Audio mix file for **Part 01**

## Dependencies

Core runtime dependencies:
- `react`, `react-dom`
- `three`, `@react-three/fiber`, `@react-three/drei`, `@types/three`
- `lucide-react`
- `tailwindcss`, `@tailwindcss/vite`, `vite`, `@vitejs/plugin-react`

## Local Development & Build

```bash
npm install
npm run dev
npm run build
```

## Deploying to GitHub Pages

`vite.config.ts` sets `base: './'` so all bundled assets and `./logo.png`, `./cover.jpg`, and `./sunlight-part-01.mp3` resolve properly under subpath URLs (`https://<username>.github.io/<repo>/`):

1. Run `npm run build`
2. Publish the `dist/` directory to GitHub Pages (`gh-pages` branch or GitHub Actions).

## Deploying to Cloudflare Pages

1. Connect your repository in Cloudflare Pages.
2. Set **Build command** to `npm run build`.
3. Set **Build output directory** to `dist`.
4. Deploy.
