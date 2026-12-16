# LoadPilot AI Cloudflare Worker

A small Cloudflare Worker proxy for LoadPilot's OpenRouter cargo extraction.

## 1. Prerequisites

- A Cloudflare account
- Node.js and npm
- Wrangler CLI (installed below)
- An OpenRouter API key

## 2. Configure the frontend origin

Edit `wrangler.toml` and replace:

`https://YOUR-USERNAME.github.io`

with the exact origin of your GitHub Pages site. Do not include a path in `ALLOWED_ORIGINS`.
For a project page, `APP_URL` can include the repository path.

For local testing, add the exact local origin too, for example:

`ALLOWED_ORIGINS = "https://YOUR-USERNAME.github.io,http://localhost:5173"`

Avoid using `*`. The Worker intentionally rejects requests without an allowed browser Origin.
Origin checks are browser access control, not authentication; non-browser clients can forge an Origin header.

## 3. Install and deploy

From this directory:

```bash
npm install --global wrangler
wrangler login
wrangler secret put OPENROUTER_API_KEY
# Paste your OpenRouter key when prompted.
wrangler deploy
```

Wrangler prints the deployed URL, usually:

`https://loadpilot-ai.<your-subdomain>.workers.dev`

The endpoint is:

`https://loadpilot-ai.<your-subdomain>.workers.dev/extract`

Keep the OpenRouter key in the Worker secret. Never put it in the HTML, GitHub repository, or `wrangler.toml`.

## 4. Configure rate limiting in Cloudflare

Before publishing the frontend, create a Cloudflare rate-limiting rule for the Worker hostname/path:

- Expression: requests to `loadpilot-ai.<your-subdomain>.workers.dev/extract`
- Threshold: start with 10 requests per IP per minute
- Action: block or managed challenge for 60 seconds

The exact dashboard labels can vary by plan. Also set an OpenRouter spending limit and monitor usage.
CORS does not stop scripts, curl, or other servers from calling a public Worker. Rate limiting and provider spending limits are important.

## 5. Point the HTML test page at the Worker

Open `loadpilot-ai-extraction-test-worker.html` and set the Worker endpoint field to your deployed `/extract` URL.
The browser sends only:

```json
{ "text": "Customer order text..." }
```

The Worker returns the extraction object directly:

```json
{
  "cargo": [],
  "deliveryLocation": null,
  "generalNotes": ""
}
```

## 6. Local test

You can run the Worker locally:

```bash
wrangler dev
```

The local endpoint is normally `http://localhost:8787/extract`. Make sure the local origin is listed in `ALLOWED_ORIGINS`.
Set the secret for local development with:

```bash
wrangler secret put OPENROUTER_API_KEY
```

## API contract

- `POST /extract`
- `Content-Type: application/json`
- Request: `{ "text": "..." }`
- Success: the validated cargo extraction object
- Errors: `{ "error": "..." }`

The Worker fixes the model to `google/gemma-4-26b-a4b-it:free`, fixes the extraction prompt and tool schema, limits input to 12,000 characters, and validates model output before returning it.
