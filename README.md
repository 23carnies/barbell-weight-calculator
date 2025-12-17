# Barbell Weight Calculator

A small React + TypeScript app that calculates exact plate configurations for Olympic barbells.

I built this because I got tired of doing plate math in my head and wanted something fast, explicit, and correct across lbs and kg.

## What it handles

- Pounds and kilograms
- Men’s, women’s, and trainer bars
- Change plates and full-size Olympic plates
- Per-side plate breakdowns (with plate inventory limits)
- Optional warm-up set percentages

## Tech

- React
- TypeScript
- Vite
- Jest for plate math and core logic
- Playwright for basic end-to-end coverage

This was built quickly using Cursor as a prototyping tool, with logic and structure owned by me.

## Local development

```bash
npm install
npm run dev
```

## Testing

### Unit Tests (Jest)
```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage report
```

### E2E Tests (Playwright)
```bash
npm run test:e2e         # Run E2E tests
npm run test:e2e:ui      # Run with UI mode
npm run test:e2e:headed  # Run in headed browser
npm run test:e2e:debug   # Debug mode
```

**Note**: First time running E2E tests, you may need to install browsers:
```bash
npx playwright install --with-deps chromium
```
