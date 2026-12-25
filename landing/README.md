# WorkshopOS marketing website

This directory is a standalone, static marketing website. It is intentionally separate from the authenticated WorkshopOS application in `client/`.

## Local preview

Open `index.html` in a browser, or serve this directory with any static HTTP server.

## Cloudflare Pages deployment

Create a **new** Cloudflare Pages project connected to this repository.

- Production branch: `main`.
- Enable branch deployments so the feature branch can be previewed without becoming the production deployment.
- Root directory: `landing`
- Framework preset: `None`
- Build command: leave empty
- Build output directory: `.`

The project is static HTML, CSS and JavaScript; no build step or environment variables are required.

Keep the existing WorkshopOS application Pages project pointed at its current client build. Do not change its root directory or deployment settings as part of this landing-site deployment.

## Application links

The marketing site's sign-in and get-started links currently point to the existing application URL:

`https://workshopos-3tv.pages.dev/`

When a dedicated application domain is configured, replace that URL in `index.html` with the app domain. Authentication and registration remain inside the application; this site does not collect credentials.

## Separation

- `landing/`: public product information and navigation to the app.
- `client/`: sign-in, registration, workshop setup and authenticated product.
- `server/`: API and persistence.

Do not delete authentication screens from `client/`; they are the entry point to the application.