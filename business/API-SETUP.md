# Amber Business API foundation

This function is a server-only API. It imports the Netlify Drizzle adapter from `db/index.ts`; database credentials and SQL access never enter the browser bundle.

## Required Netlify environment variables

Set these in the Netlify site's environment-variable settings for the Business deploy context:

- `AMBER_BUSINESS_PASSWORD`: shared workspace password, at least 12 characters.
- `AMBER_BUSINESS_SESSION_SECRET`: independent random secret, at least 32 characters.

Generate a session secret with `openssl rand -base64 48`. Do not commit either value or expose them as Vite variables.

## Endpoints

All endpoints are served by `/.netlify/functions/amber-api`.

- `POST ?action=login` with JSON `{"password":"..."}`: creates a 12-hour HttpOnly, Secure, SameSite=Lax signed session cookie.
- `POST ?action=logout`: clears the session cookie.
- `GET ?action=me`: verifies the current session.
- `GET ?resource=providers|clients|services`: lists records.
- `POST ?resource=providers|clients|services`: creates a validated record.

All data endpoints require the signed session. Responses are marked `Cache-Control: no-store`. This is a shared-password first stage, not individual user accounts or role-based access.

## Current limitations

Invoice and contract endpoints, PDF/Blob storage, email delivery, audit history, password rotation UI, rate limiting, and login throttling are not implemented yet. Do not use this as a production invoicing system until those are added and verified. Do not put real customer data into a public deploy preview.
