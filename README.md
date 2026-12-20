# Saga Match Adventure

A story-driven match-three adventure game. The game is a static site built from `index.html`, `config.js`, `assets.js`, `main.js`, and the `images/` directory.

## Publish on the internet with GitHub Pages

This repository includes a GitHub Actions workflow at `.github/workflows/pages.yml`.

1. Merge the deployment workflow into `main`.
2. In GitHub, open **Settings → Pages** and select **GitHub Actions** as the build and deployment source if it is not already selected.
3. Open **Actions → Deploy game to GitHub Pages**. The workflow deploys automatically on pushes to `main`; you can also run it manually with **Run workflow**.
4. After a successful deployment, GitHub shows the live URL in the workflow run and in **Settings → Pages**. The expected project-site URL is `https://finalalpha1org-lab.github.io/Saga-match-adventure-/`.

The repository is currently private. Public GitHub Pages access for a private repository depends on the organization’s GitHub plan and Pages settings. This setup does not change repository visibility. If the plan does not allow a public Pages site from a private repository, an administrator must either enable an eligible plan or intentionally make the source repository public before the site can be openly viewed. Do not make it public unless publishing the source code is acceptable.

## Local preview

Serve the repository root with any static HTTP server, then open `index.html`. For example:

```sh
python3 -m http.server 8000
```
