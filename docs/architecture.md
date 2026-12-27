# How one answer is produced

```mermaid
flowchart LR
    S[Seeded generator] --> D[(SQLite)]
    U[English or Traditional Chinese question] --> C[Resolve series and period]
    C --> P[Restricted query plan]
    P --> D
    D --> V[Recompute and compare]
    V -->|Verified| A[Answer with evidence]
    V -->|Mismatch or missing period| R[Explain limitation]
    A --> B[Dashboard and reports]
    subgraph Local model extension
      L[BM25] --> H[Rank fusion]
      E[Sentence embeddings] --> H
      H --> Q[Local Qwen]
      Q --> T[Validate tool and citation]
    end
    T -. optional .-> P
```

The demonstration runs the solid calculation path. The model extension is shown to document the original system design. No weights, token files, raw inputs or passage stores accompany this repository.

## Calculation path

- [demo.py](../demo.py) creates monthly counts and values and quarterly channel observations. A fixed seed makes the exercise repeatable. [pipeline.py](../pipeline.py) checks continuity, units, non-negative values and component totals.
- [chinese.py](../chinese.py) maps supported Traditional Chinese phrases to the query vocabulary. [dialogue.py](../dialogue.py) carries validated categories, metrics, dates and comparison type between turns. A definition starts a separate query.
- [research.py](../research.py) defines allowed categories, validates a plan, binds SQL values and rechecks claims. A model cannot supply executable SQL. [quarters.py](../quarters.py) requires three complete months. It divides summed value by summed count to avoid giving a quiet month the same weight as a busy one.
- [insights.py](../insights.py) attributes the value difference between two periods. Holding the earlier mean fixed, the count effect equals the count difference times the earlier mean. The remaining difference is the payment-size effect at the current count. This convention assigns the interaction to size.
- [market_monitor.py](../market_monitor.py) compares consecutive observations with thresholds and earlier movements. An alert flags something to investigate. It provides no evidence of fraud.
- [reports.py](../reports.py) builds one checked snapshot for the on-screen, print and Markdown formats.

## Optional AI implementation

[documents.py](../documents.py) implements SQLite full-text ranking. [semantic.py](../semantic.py) combines keyword and embedding ranks using reciprocal rank fusion. [rag.py](../rag.py) restricts tool names and arguments, requires an evidence identifier, and can withhold unsupported generated text. The optional Python dependencies alone do not recreate the private corpus or provision a model. This demo rejects generation requests and stays on loopback.

## Boundaries

Do not combine overlapping payment systems into a market total. Distinguish transaction flows from cards in circulation. Estimating average values from rounded inputs adds rounding error. A correct computation cannot verify the user’s intent, infer individual spending behaviour or forecast demand.
