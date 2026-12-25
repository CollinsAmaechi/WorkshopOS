# WorkshopOS marketing website

This directory is a standalone static marketing website. It is intentionally separate from the authenticated WorkshopOS application in `client/`.

## Local preview

Open `index.html` in a browser, or serve this directory with any static HTTP server.

## Separate Cloudflare Pages deployment

A dedicated Cloudflare Pages project is used for this site. The existing WorkshopOS application Pages project must remain unchanged.

### One-time Cloudflare setup

1. Open **Cloudflare Dashboard → Workers & Pages → Create → Pages → Direct Upload**.
2. Create a project named `workshopos-landing`.
3. In the new project's settings, set its production branch to `main` if prompted or available.
4. Do not change the existing `workshopos` application Pages project.

### GitHub Actions secrets

In the GitHub repository, open **Settings → Secrets and variables → Actions** and add:

- `CLOUDFLARE_API_TOKEN`: an API token with permission to deploy Cloudflare Pages projects for the relevant account.
- `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account ID.

Also add this repository Actions variable:

- `CLOUDFLARE_PAGES_DEPLOY_ENABLED`: set to `true` to enable the deployment job. Until this variable is enabled, the workflow skips deployment.

### Deploy

The repository includes `.github/workflows/deploy-landing.yml`.

- Pushes to `feature/separate-landing-website` publish a preview deployment.
- Pushes to `main` publish the production deployment.
- You can also run **Actions → Deploy WorkshopOS landing site → Run workflow** and select the branch to deploy.

The workflow uploads only the contents of `landing/` to the `workshopos-landing` Pages project. It does not build or modify the main application.

## Application links

The marketing site's sign-in links point to `/login` and get-started links point to `/register` on the existing application:

- Sign in: `https://workshopos-3tv.pages.dev/login`
- Create account: `https://workshopos-3tv.pages.dev/register`

When a dedicated application domain is configured, update these links across the landing HTML pages. Authentication and registration are handled inside the app.

## Separation

- `landing/`: public product information and navigation to the app.
- `client/`: sign-in, registration, workshop setup and authenticated product.
- `server/`: API and persistence.

The application authentication screen contains only the sign-in and registration forms. The public marketing presentation lives here, not in the authenticated application.
