# ADR-003: Use a Same-Origin Next.js Proxy for Authentication

**Status:** Accepted

**Date:** 2026-12-23

## Context

The application uses Next.js for the frontend and Express for the backend. They are deployed separately on Vercel and Railway.

Direct browser-to-API authentication requests introduced cross-origin cookie handling complications in production.

We needed a reliable authentication flow that allowed the browser to maintain an HttpOnly session cookie while keeping the backend independently deployed.

## Decision

We decided to use a **same-origin Next.js proxy** for authentication-related requests.

The browser sends requests to the Next.js application. Next.js forwards those requests to the Express API and appropriately forwards the response and cookie headers.

Authentication cookies are configured with:

- HttpOnly enabled.
- Secure enabled in production.
- SameSite set to Lax.
- No explicit cross-site Domain attribute.

## Consequences

**Benefits:**

- Avoids direct cross-origin cookie handling in the browser.
- Keeps authentication cookies inaccessible to JavaScript.
- Allows frontend and backend to remain separately deployed.
- Provides a consistent browser-facing API origin.
- Resolved the production authentication and cookie handling issues.

**Trade-offs:**

- Requires additional proxy configuration in Next.js.
- Authentication requests introduce an additional server-side forwarding step.
- Cookie headers must be forwarded correctly.
- Proxy behavior must be tested during frontend and backend changes.
