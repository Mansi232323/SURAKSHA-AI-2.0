# Contributing to SURAKSHA AI 2.0

Thank you for helping improve **SURAKSHA AI 2.0**, an educational and defence-tech situational-awareness research prototype.

## Development Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Verification Checklist Before Opening a Pull Request

1. Type-check the codebase:
   ```bash
   npm run lint
   ```
2. Run the deterministic engine unit test suite:
   ```bash
   npm test
   ```
3. Verify the production Vite bundle builds cleanly:
   ```bash
   npm run build
   ```

## Responsible-AI Boundaries

All contributions must strictly preserve the project's research-prototype safety boundaries:
- No facial recognition or biometric identity matching.
- No criminal-intent inference.
- No autonomous targeting or hardware weapon actuation.
- Clear separation between raw computer-vision observations and configurable rule triggers.
