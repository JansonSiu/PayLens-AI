# PayLens AI

**Why did spending rise when the average payment fell?** PayLens separates the effect of payment count from the effect of payment size. Explore the figures, ask a follow-up in English or Traditional Chinese and export a two-page brief.

[Run locally](#run-locally) · [Try a question](#a-two-minute-investigation) · [Architecture](docs/architecture.md) · [Evaluation](docs/evaluation.md)

![Synthetic PayLens dashboard with a Hong Kong harbour illustration, payment trends and a market alert](docs/dashboard.jpg)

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
