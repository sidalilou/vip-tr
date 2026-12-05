---
name: security
description: Security review and secure implementation for authentication, sessions, input handling and rate limiting
---
# Security
- Use parameterized ORM queries and strict Zod schemas.
- Authenticate dispatch mutations server-side; treat cookies as credentials.
- Never commit secrets or log personal data or password candidates.
- Hash session tokens; expire, invalidate and purge sessions.
- Apply rate limits to login and booking submission.
