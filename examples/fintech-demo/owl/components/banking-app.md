# Personalized Banking App

Web app for users to view and manage finances.

## State

- User profile and accounts
- Recent transactions
- Budgets and goals

## Capabilities

- Display real-time balances [partial: balance refreshes after login and payment]
- Transaction history with search/filter [not-implemented: dashboard shows balance only]
- Transfer funds between accounts [partial: payment to user2]
- Set up alerts for low balance [not-implemented: no alert settings]

## Interfaces

Exposes:
- React app at / (login required)
- Responsive UI for mobile/desktop

Depends on:
- Secure API for data
- Auth service

## Invariants

- UI updates in < 1s for real-time data
- All inputs sanitized [partial: amount is coerced with Number()]
- Offline support for viewing cached data [not-implemented: no cache]
- Accessibility: WCAG 2.1 AA [not-implemented: demo markup is un-audited]