# Risk Assessment Tool

Tool for evaluating financial risks using models.

## State

- Risk portfolios
- Model parameters
- Assessment reports

## Capabilities

- Run simulations on portfolios [not-implemented: demo scores a static return series]
- Calculate VaR (Value at Risk)
- Identify high-risk assets [not-implemented: no asset-level holdings]
- Generate compliance reports [partial: GET /reports/latest returns the last assessment shape]

## Interfaces

Exposes:
- POST /assess - Run risk assessment
- GET /reports/:id - View report
- API for integrating with trading systems

Depends on:
- Market data feed
- ML models for prediction

## Invariants

- Calculations accurate to 4 decimal places
- GDPR compliant data handling
- Simulations cover 99% confidence intervals
- No external dependencies for core math