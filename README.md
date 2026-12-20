# Saga Match Adventure

A story-driven match-three adventure game. The game is a static site built from `index.html`, `config.js`, `assets.js`, `main.js`, and the `images/` directory.

## Publish on the internet with GitHub Pages

This repository includes a GitHub Actions workflow at `.github/workflows/pages.yml`.

1. Merge the deployment workflow into `main`.
2. In GitHub, open **Settings → Pages** and select **GitHub Actions** as the build and deployment source if it is not already selected.
3. Open **Actions → Deploy game to GitHub Pages**. The workflow deploys automatically on pushes to `main`; you can also run it manually with **Run workflow**.
4. After a successful deployment, GitHub shows the live URL in the workflow run and in **Settings → Pages**. The expected project-site URL is `https://finalalpha1org-lab.github.io/Saga-match-adventure-/`.

The repository is public, so the deployed site can be viewed publicly. The workflow does not change repository visibility. The site is not live until the workflow has been merged to `main`, Pages is enabled, and a deployment succeeds.

## Performance on slower devices

The canvas dynamically resizes with the board viewport and uses the display's full native device-pixel ratio; performance presets never downscale pixel resolution. On constrained devices the game caps rendering to about 30 FPS, limits simultaneous visual effects, and only creates nearby map-level nodes while scrolling. For an extra boost, use **Settings → Performance → Low** to reduce effects while preserving full pixel resolution. Level transitions show a short, spoiler-free character message while the board is prepared.

## Local preview

Serve the repository root with any static HTTP server, then open `index.html`. For example:

```sh
python3 -m http.server 8000
```
