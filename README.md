# PayLens AI

**Bilingual payments analytics for Hong Kong · English and 繁體中文**

**[Try the live demo](https://jansonsiu.github.io/PayLens-AI/)** · Explore simulated payment data in your browser. No sign-up or installation required.

Online spending rose **14.8%** in a simulated quarter. Did the business win more customers? The payment totals can tell us how spending grew. To measure acquisition, we would also need a count of first-time customers.

I built PayLens AI to help an analyst follow a market alert, check the maths behind an answer and share a two-page brief. The public demo runs locally on synthetic data without an API key or a paid model.

**Janson Siu** · Python · FastAPI · SQLite · JavaScript · Financial analysis · AI evaluation

[Run locally](#run-locally) · [Reproduce the example](#a-two-minute-investigation) · [System design](docs/architecture.md) · [Evaluation results](docs/evaluation.md)

![PayLens AI dashboard showing the simulated Faster Payment System series and the Market watch panel](docs/dashboard.jpg)

## What changed in online spending?

The dashboard above opens on Faster Payment System activity. This example uses a separate series, [simulated online spending through stored value facilities](docs/synthetic-svf.csv).

| Measure | Q3 2026 | Q4 2026 | Quarterly change |
|:--|--:|--:|--:|
| Payments | 8,787,000 | 12,000,000 | +36.6% |
| Average payment | HK$259.25 | HK$218.00 | −15.9% |
| Total spending | HK$2.278B | HK$2.616B | +14.8% |

At the earlier average payment, the additional transactions would have added **HK$832.96M**. Applying the smaller average to the new count offsets **HK$494.96M**, leaving **HK$338M** in net growth. The [calculation](insights.py) uses unrounded inputs.

For a payments team, that raises a concrete question. How did processing cost per payment change as the average payment fell? I'd check that alongside customer acquisition before recommending more spending on a campaign.

## Engineering decisions

| Problem | What I built | Inspect the implementation |
|---|---|---|
| A fluent answer can hide a calculation error | A restricted query plan, bound SQL values and a second calculation to check numerical claims | [Research engine](research.py) · [Quarterly aggregation](quarters.py) |
| A follow-up in another language can lose the comparison period | Explicit context for the series, quarter and metric, shared across English and Traditional Chinese | [Dialogue](dialogue.py) · [Language handling](chinese.py) |
| Analysts need to check where an answer came from | Linked source rows, visible calculations and a common snapshot for reports | [Reports](reports.py) · [Demo tests](tests/test_demo.py) |
| A local model needs evidence and boundaries | In the original prototype, I combined keyword and embedding search, restricted tool calls and checked citations. The public edition includes this code for inspection with model calls disabled. | [Hybrid retrieval](semantic.py) · [Local AI](rag.py) |

## What testing changed

In a [132-question evaluation of the original prototype](docs/evaluation.md), both modes passed **117 of 117 numerical checks** using a shared calculation engine. The retrieval assistant matched all six required passages. Each mode declined eight of nine questions it should have refused. The missed refusal is a limitation of that run.

One independent reviewer assessed 16 scenarios in both languages and found mixed-language prompts and a lost comparison period. I fixed those cases and replayed them as developer checks. The public tests below use generated data and cover a smaller, reproducible set of behaviours.

## Run locally

Use Python 3.12. After installing dependencies, the demo works offline without a model, API key or cloud account.

```sh
git clone https://github.com/JansonSiu/PayLens-AI.git
cd PayLens-AI
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m uvicorn app:app --host 127.0.0.1 --port 8031
```

On Windows, activate with `.venv\Scripts\Activate.ps1` in PowerShell. Open [localhost:8031](http://127.0.0.1:8031/). The first start creates an ignored SQLite file from [a seeded generator](demo.py). Every observation in this edition is fictional. The dashboard image above uses the same generator. [Inspect the synthetic quarterly SVF rows](docs/synthetic-svf.csv) without running the server.

## A two-minute investigation

1. In **Analytics**, select **SVF · Quarterly**, **Online spending**, and **2026 Q4**. Payment count grew by 36.6% compared with the previous quarter, while average payment size fell by 15.9%.
2. In **Assistant**, ask “How did SVF online spending value change QoQ in Q4 2026?” Open **View calculation** to inspect the two observations and the computation. Total value rose by 14.8%. Multiplying the two unrounded growth factors gives the total value growth factor.
3. Switch to **繁中** and ask “請解釋交易總額的變動原因。” The assistant retains the quarter and series. The arithmetic can explain the change in value. It cannot identify a customer or business cause.
4. In **Reports**, open the print preview or download Markdown. Both use the same underlying totals. In **Market watch**, inspect the alert and its comparison period.

## What the repository includes

| Feature | Synthetic demo | Original local prototype |
|---|---|---|
| Faster Payment System, cards and stored value facilities | Generated rows | Reviewed HKMA data |
| SQL calculations, numerical checks, bilingual follow-ups and charts | Enabled | Enabled |
| Market alerts and two-page report | Enabled | Enabled |
| Local model and hybrid document search | Source available for inspection, runtime disabled | Local Qwen, BM25 and embeddings |
| Live ingestion and retained documents | Excluded | Private local workflow |

Run `python -m unittest discover -s tests -v` to check the synthetic figures, refusal handling, language parity, missing periods and report sources. [Evaluation notes](docs/evaluation.md) distinguish these checks from earlier tests of the full prototype.

## Data and attribution

The original research prototype uses [Hong Kong Monetary Authority statistics](https://www.hkma.gov.hk/eng/). The demo includes no HKMA datasets, PDF documents, extracted passages or search indexes. Links beside simulated figures open generated rows. Links beside general definitions point to reference materials where available.

Source © Hong Kong Monetary Authority (HKMA). HKMA owns its source information and the intellectual property rights in all copies. HKMA is not affiliated with PayLens AI and does not endorse its formatting changes, calculations, commentary, analysis or views. Users must comply with [HKMA terms](https://www.hkma.gov.hk/eng/other-information/terms-and-conditions-of-use/) and applicable law.

Built by Janson Siu with Codex assistance during development and testing. This portfolio prototype is for research and demonstration. No open-source licence has been granted.
