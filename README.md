# csv-storyteller-eda
Privacy-first, client-side Exploratory Data Analysis (EDA) and automated insight generator powered by Web Workers and TypeScript.
# 📊 CSV Storyteller

**Privacy-first, client-side Exploratory Data Analysis (EDA) and automated plain-English insight generator running directly in your browser.**

---

## 🎯 The Problem It Solves
Before training a machine learning model or building business dashboards, analysts spend hours writing boilerplate Python/Pandas scripts just to answer basic data-hygiene questions: *Which columns have missing values? Are averages skewed by extreme outliers? Are there duplicate rows?* Worse, uploading sensitive company or client CSV files to third-party web tools introduces serious data-privacy risks.

**CSV Storyteller** eliminates both friction points:
1. **Zero Data Leaves Your Device:** All parsing, statistical profiling, and anomaly detection happen locally inside a dedicated browser **Web Worker**—with zero backend servers or databases.
2. **Numbers Translated into Actionable Stories:** Instead of dumping raw summary tables, an automated heuristic engine flags missing-value bias, heavy skewness, IQR outliers, and class imbalances in plain English.

---

## ✨ Key Features & Proof
* **One-Click Sample Datasets & Direct CSV Paste:** Test immediately with 3 procedurally generated messy datasets (*E-Commerce Orders*, *HR Employee Attrition*, and *SaaS Marketing Funnel*), drag-and-drop local `.csv`/`.tsv` files, or paste raw CSV text directly.
* **Non-Blocking Web Worker Engine:** Profiles datasets in milliseconds (e.g., ~18ms on small datasets and scalable up to 100,000 rows) on a background thread so the main UI stays responsive at 60 FPS.
* **Deterministic Data Health Score (`0–100`):** Automatically grades overall dataset quality by weighting missing cells, exact duplicate rows, zero-variance columns, statistical outliers, and distribution skew.
* **Interactive SVG Visualizations:**
  * **Dynamic Distribution Charts:** Auto-switches between tunable Histograms (`5`, `10`, or `20` bins with Mean vs. Median reference lines) for numeric columns and Horizontal Bar Charts for categorical columns.
  * **Downsampled Missing-Data Heatmap:** Buckets rows into sequential chunks (`≤50` buckets) to visualize localized pipeline outages without DOM memory bottlenecks.
* **One-Click Markdown Report Export:** Downloads a clean `.md` audit summary containing the Health Score, plain-English warnings, and column statistics table.

---

## 🏗️ System Architecture

```text
[User Drops CSV / Pastes Text / Selects Sample]
       │
       ▼  (Passes File or raw CSV string via postMessage)
┌──────────────────────────────────────────────────────────┐
│  LAYER 1: Dedicated Web Worker (src/workers/edaWorker.ts) │
│  • UTF-8 BOM stripping & duplicate header sanitization    │
│  • Streaming PapaParse execution + duplicate row hashing  │
│  • Strict type inference (int, float, cat, date, bool, id)│
│  • Linear-interpolated IQR outliers, skewness & bucketing │
└──────────────────────────────────────────────────────────┘
       │
       ▼  (Returns single immutable AnalysisReport JSON)
┌──────────────────────────────────────────────────────────┐
│  LAYER 2: React State & Cross-Filtering (src/App.tsx)     │
│  • Zero heavy sorting or row loops on the main UI thread  │
└──────────────────────────────────────────────────────────┘
       │
       ▼  (Renders pre-computed arrays & SVG primitives)
┌──────────────────────────────────────────────────────────┐
│  LAYER 3: Pure SVG Dashboard Components                   │
│  • HealthScorecard • InsightsFeed • DistributionChart     │
│  • MissingHeatmap  • Paginated Raw Data Preview Drawer    │
└──────────────────────────────────────────────────────────┘
