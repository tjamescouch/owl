# Fraud Detection System

Multi-agent system for real-time fraud monitoring.

## State

- Transaction streams
- Anomaly models
- Alert queue

## Capabilities

- Analyze transaction patterns for anomalies [partial: amount, location, and device rules]
- Score risk levels (low/medium/high) [partial: numeric score 0-1]
- Block suspicious transactions
- Learn from confirmed fraud cases [partial: feedback updates alert status only]

## Interfaces

Exposes:
- Webhook: POST /transaction - Analyze incoming tx
- Dashboard: GET /alerts - View active alerts
- API: POST /feedback - Update model with outcomes

Depends on:
- Transaction API
- ML inference engine

## Invariants

- False positive rate < 1% [not-implemented: no measured evaluation set]
- All decisions auditable [partial: alerts stay in memory]
- Models retrained weekly [not-implemented: no trained model]
- Privacy: No user data retained beyond 24h [partial: in-memory alerts are process-lifetime only]