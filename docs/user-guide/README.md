# GoLyt Admin UI User Guide

Definitive ops console guide for ADMIN / FINANCE / CX / READONLY roles.

## Deliverables

- `GoLyt-Admin-UI-User-Guide.pdf` — branded PDF (primary)
- `golyt-admin-ui-user-guide.html` — source HTML used to print the PDF
- `golyt-pricing-config-user-guide.html` / `GoLyt-Pricing-Config-User-Guide.pdf` — Configuration → Pricing deep-dive
- `logo.png` — cover logo
- `screenshots/ops/` — captured UI screenshots

## Topics covered

- Login, roles, forgot-password email, change password
- All console menus (Dashboard through Users)
- Configuration → Pricing (retail / Business Partner USD 75.65 / walk-in / $4 excess-per-kg; per-partner overrides)
- Bookings: intake top-up waiver (Approve intake amendment)
- Finance day: INVOICE, AWB, PAYMENT_PROOF, AIRLINE_PAYMENT_RECEIPT (LPO optional), Mark Payment Completed
- CX desk: Search 360, cases, queues, hard limits

## Regenerate PDF

```bash
cd docs/user-guide
google-chrome --headless --no-sandbox --disable-gpu --no-pdf-header-footer \
  --print-to-pdf=GoLyt-Admin-UI-User-Guide.pdf \
  "file://$PWD/golyt-admin-ui-user-guide.html"
google-chrome --headless --no-sandbox --disable-gpu --no-pdf-header-footer \
  --print-to-pdf=GoLyt-Pricing-Config-User-Guide.pdf \
  "file://$PWD/golyt-pricing-config-user-guide.html"
```
