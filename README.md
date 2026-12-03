# cream

A personal finance workspace that works with your local CSV files. Record transactions, understand income and spending, and review your dataset without creating an account or uploading financial data to a backend.

**[Try cream](https://lucacavallotto.github.io/cream/)** · [Run locally](#run-locally)

Choose **Take a look around** to explore the demo with sample transactions.

## Contents

- [Run locally](#run-locally)
- [Open your first file](#open-your-first-file)
- [Explore the workspace](#explore-the-workspace)
- [Add, classify and edit transactions](#add-classify-and-edit-transactions)
- [Quick Inline Entry](#quick-inline-entry)
- [Save, undo and close](#save-undo-and-close)
- [Smartphones and Home Screen](#smartphones-and-home-screen)
- [CSV compatibility and privacy](#csv-compatibility-and-privacy)
- [Troubleshooting](#troubleshooting)
- [Development, tests and publishing](#development-tests-and-publishing)

## Run locally

Install **Node.js 24** and npm, then run these commands from the repository directory:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173/`. Keep the terminal running while using the site. The source `index.html` needs Vite; opening it directly from disk will not start the app.

To try the site from another device on the same network:

```sh
npm run dev -- --host
```

Open the printed Network URL on that device. Over HTTP, file selection and download can replace direct file access.

For a production preview instead of the development server:

```sh
npm run build
npm run preview
```

## Open your first file

| Action | What to do |
| --- | --- |
| **Create New File** | Start an empty dataset on a computer. Choose a filename and cream adds the CSV headers. |
| **Browse Files** | Select an existing CSV, or drop it into the window. |
| **Take a look around** | Open the sample dataset. Try searching for `#rome-weekend`, excluding **Investments** in Analytics, or reviewing sample issues in Dataset Health. Demo edits are temporary. |

Existing files open in **Overview** in read-only mode. On an editing-capable device, click the lock in the header to unlock the file. New files start editable. Click **cream** to return to Overview or **Close File** to return to the landing page.

## Explore the workspace

| Section | What to do |
| --- | --- |
| **Overview** | Check all-time income, expenses and net flow (income minus expenses). Select **This month** to open Analytics for the current month. |
| **Transactions** | Search, sort or filter by category, subcategory, exact tag, amount type, date or **Need / Want**. Use **Clear** to reset the search and filters. |
| **Analytics** | Choose **Time Period** and explore cash flow, spending, income and tags. Use **Show More** for the full breakdown and the magnifying glass to inspect matching transactions. Expand a tag to see its income and expenses. A transaction with multiple tags contributes its full amount to each tag. |
| **Pro Analytics** | Open the desktop section to compare monthly category and subcategory totals. The period is shared with Analytics. |
| **Dataset Health** | Open affected transactions to inspect or correct issues. Expand **What gets checked?** to see the checks and review custom classifications. |

In either cash flow chart, click a month on a computer to open the matching transactions, or tap a month on a smartphone to see the amounts. Use **Back to Overview** or **Back to Analytics** to return to the chart.

### Filters and analytics exclusions

In **Analytics**, use **Exclude categories** for category or subcategory rules and **Exclude transactions** for individual records. Each panel’s **Include all** and **Exclude all** affect only that panel’s rules. Bulk exclusions in the transaction panel cover the entire dataset, even when search is active. Use **Review exclusions** to manage active rules.

Exclusions apply to Analytics and its transaction drilldowns. Overview uses all valid records across the file, and Pro Analytics uses all valid records for the selected period. Invalid dates and amounts stay outside calculations until corrected. Filters and exclusions reset when a file is opened, closed or the page reloads.

### Pro Analytics

Choose **Overall** for all months, or select a shorter period. Use **Net**, **Spending** or **Income** to choose which amounts to compare. Expand a category to see its subcategories, or use **Expand all** and **Collapse all**.

Use **Sort by** to order categories and subcategories by name or by signed total. The default **Amount (absolute)** puts the largest amounts first regardless of sign. A dash means no matching transactions. A zero can include offsetting entries. Click a month or period total to inspect its transactions and use **Back to Pro Analytics** to resume your comparison.

### Optional Need / Want classification

Use **Need / Want** in the transaction editor to mark an expense as **Need** or **Want**, or leave it **Not classified**. Existing records start unclassified. Desktop bulk selection also supports assigning or clearing the value with **Apply**. Quick Input keeps its current formats; the editor selection applies to the inserted rows, like tags and notes.

Overview shows all-time spending across the three groups; Analytics uses the selected period and exclusions. Income and zero amounts do not contribute. Missing Need/Want is not a Dataset Health issue.

Old seven-column CSVs remain supported. Saving exports an eighth column, `NeedWant`, containing blank, `need` or `want`. Import accepts these values without case sensitivity; other values produce an import error without replacing the open file.

### Dates

Enter dates in the device’s local timezone in the editor. Use ISO dates or timestamps for CSV and Quick Inline Entry. Existing timestamp offsets and fractional seconds are preserved when you edit other fields.

## Add, classify and edit transactions

On a computer, unlock the file and choose **Add transaction** from any section. Enter a date, amount and description. **Now** fills the current local date and time. Negative amounts are expenses; positive amounts are income. Tags and notes are optional.

Choose a category to narrow the subcategory list. With no category, or an `Uncategorized` record, all subcategories are grouped by parent; selecting a subcategory also sets its category.

The catalog combines [built-in suggestions](public/data/categories.json) with classifications in the current CSV. Use **Add category** or **Add subcategory** for a new name. Case and whitespace duplicates are rejected. New names become portable when used in a transaction and saved in the CSV. Unused additions disappear when a different file is opened. Imported names remain readable and selectable even when no longer suggested.

In Dataset Health, click the custom classification count to inspect those transactions. In an unlocked file, choose **Select transactions**, select the records, then apply one correction to all of them. Custom classifications are valid. Dataset Health shows them for information and flags similar spellings as possible duplicates for manual review. It never automatically renames or merges records. Missing fields still need attention; tags and notes are optional.

Some useful examples:

| Transaction | Suggested classification |
| --- | --- |
| Selling a Mac mini | Income → Sales |
| Coffee bought for a friend | Treats → Coffee |
| A meal bought for someone | Treats → Meals |
| Reusable water bottle | Shopping → Everyday Accessories |
| Bottled water from a bar or kiosk | Bar → Water |
| A glass of wine at a bar | Bar → Wine |
| Fast food meal | Food & Dining → Fast Food |
| Pizza | Food & Dining → Pizza |
| Shared bike or scooter ride | Transportation → Bike & Scooter Sharing |
| Work software subscription, including AI services | Tools → Software & Licenses |
| Train during a trip | Transportation → Train, with a trip tag such as `#paris` |
| Restaurant during a trip | Food & Dining → Restaurant, with the same trip tag |

Click a record to edit it, or inspect it while locked. Desktop **Select** mode supports changing category, subcategory and tags for selected rows, as well as deletion. Choose a category to narrow the bulk subcategory list before applying the change. Deletion and bulk changes ask for confirmation.

## Quick Inline Entry

Paste transaction lines into the editor **without a CSV header**. Each record accepts three to five fields:

```text
DateTime, Amount, Description
DateTime, Amount, Description, Category
DateTime, Amount, Description, Category, Subcategory
```

Copy these examples individually or as a batch:

```text
2026-11-20T20:11:11+01:00, €-7.5, Pizza da Fede, Food & Dining, Restaurant
2026-11-21T10:29:42+01:00, €10, Test
2026-11-21, -25.50, Weekly groceries, Food & Dining, Groceries
2026-11-21, -5, "Coffee, cake", Bar, Snack
2026-11-21, +300, Mac mini sale, Income, Sales
```

- **DateTime:** `YYYY-MM-DD` or an ISO timestamp with optional timezone. Date-only entries use local midnight.
- **Amount:** The euro symbol is optional. Use a decimal point; negative means expense and positive means income.
- **Description:** Required. Quote text containing commas. Double a quote to escape it inside a quoted description.
- **Category/subcategory:** Optional names from the current hybrid catalog, matched without regard to letter case or surrounding spaces. Add a new custom name through the editor first if it is not already available.
- **Tags/notes:** Enter these in the form; they are shared across a multiline insertion.

**Every row in a multiline batch is classified independently.** In the examples above, Pizza da Fede is Food & Dining → Restaurant, while Test becomes Uncategorized with no subcategory. A row never inherits classification from another row or the form. With a single three-field entry, you can choose its classification using the form.

A category without a subcategory leaves the subcategory empty. Empty trailing fields (`Description, ,`) explicitly leave classification blank. Unknown classifications produce warnings and are omitted; a valid category is retained when only its subcategory is invalid. Try these warning examples separately:

```text
2026-11-21, -1, Spelling example, Bar, Caffe
2026-11-21, -5, Unknown example, Not A Category, Coffee
```

Invalid dates, amounts, missing descriptions, malformed quoting or extra fields block the insertion. A multiline batch is not partially added. Editing an existing record accepts one inline row.

## Save, undo and close

**Save Transaction** updates the working dataset in memory. **Save Changes** persists it:

- With a supported native file handle, cream writes to the selected file and shows a **Changes saved** notice.
- In other supported desktop contexts, it downloads an updated CSV. Keep the downloaded copy as your new version; the original file is not overwritten automatically. After checking that the download finished, choose **Confirm saved** in the cream dialog. If it was cancelled or blocked, choose **Keep unsaved** and retry. Until confirmation, pending edits remain protected.

Safari on Mac and Firefox use an updated copy, shared where the browser supports file sharing or downloaded otherwise. In desktop Chrome, open the CSV with **Browse Files** over HTTPS or on localhost to save directly to the original file.

Confirming a download acknowledges the exported snapshot; edits made afterwards still remain unsaved. The undo button restores the last successfully saved dataset.

Use **Close File** in the cream header for an in-app confirmation before leaving. The header also offers **Refresh page** on computers and tablets. With pending edits in an editable personal CSV, choose **Save changes**, **Discard changes**, or **Cancel**. An open transaction draft must pass the editor's validation before it can be saved. If the file is locked, cancel and unlock it to save. With a file open, F5 or Ctrl/Cmd+R asks for confirmation when the browser passes the shortcut to cream. On the landing page, refresh reloads immediately. Cream requests a native confirmation when a file is open and you reload from the browser toolbar or close the tab. The browser controls whether the prompt appears, and mobile browsers may skip it.

Replacing an edited file asks before discarding pending changes. Filters do not count as file edits. Demo edits stay in memory and are discarded when you close, replace or reload the sample dataset. A personal file named `demo.csv` works normally.

There is no automatic session recovery after reloading or closing the page. Keep your CSV files and backups separately.

## Smartphones and Home Screen

Smartphones, including Android, and iPad use protected **read-only** mode. You can browse records, search, sort, filter, change analytics exclusions and inspect Dataset Health. On the landing page, open an existing CSV or explore the demo. Create, edit and save your file on a computer. Supported Android tablets can also edit.

On iPhone, open the site in Safari and use **Share → Add to Home Screen**. The shortcut provides no offline storage or CSV sync. If the icon is out of date, remove the shortcut and add it again.

## CSV compatibility and privacy

The original seven headers are required; `NeedWant` is optional when importing older files. Headers must be unique. Import accepts reordered headers and surrounding whitespace; export always uses these eight columns:

```csv
DateTime,Amount,Description,Category,Subcategory,Tags,Notes,NeedWant
2026-11-02T14:28:36+01:00,-1,Coffee,Bar,Coffee,#friends,,want
```

Use ISO dates and numeric amounts without currency symbols in CSV files. Tags are space-separated `#labels`. Quoted commas and newlines are supported. Invalid dates or amounts are retained for review, not replaced with invented values. Missing, duplicate or unsupported columns are rejected before replacing the open dataset. Internal record IDs are not exported.

Financial data is processed locally in the browser. There is no account, automatic cloud backup or cross-device sync. Personal CSV files are ignored by Git by default; only the synthetic [public/demo.csv](public/demo.csv) is exempt. Saving a file remains your responsibility.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Editing buttons are missing | Existing files start locked. Unlock with the header lock on desktop. Smartphones and iPad cannot be unlocked. |
| Save Changes is missing in the demo | Demo edits are temporary. Use **Try adding a transaction** on an editing-capable device, or open a personal CSV to save your changes. |
| Saving downloads a file | This is the fallback when direct writes are unavailable. Use the downloaded CSV as the updated version. |
| A CSV is rejected | Check the required headers and optional NeedWant column above and quote commas/newlines correctly. Rejection leaves the current file open. |
| Totals differ from the ledger | Check analytics period and exclusions. Invalid dates/amounts are omitted from calculations; the ledger and health checks retain all records. |
| A category is omitted from Quick Input | Use a name in the current catalog, or create it in the editor first. Check the warning for the affected row. |
| A file was lost after refresh | Unsaved data is session-only. Reopen your last saved CSV. |
| A development update leaves an error or a blank page | Save any pending changes before a full page reload. If the error returns after reloading, report the action and console error; also check whether browser translation or an extension is changing the page. |
| The page does not run from disk | Use the Vite development or preview server, or a deployed build. |

## Development, tests and publishing

### Repository layout

```text
src/                       React app, components and hooks
assets/js/                 CSV, catalog, validation, analytics and reducer logic
assets/css/style.css       App styles
public/                    Static assets copied unchanged into the build
  data/categories.json     Suggested classifications
  demo.csv                 Synthetic sample dataset
  manifest.json            Home Screen metadata
  cream.svg, *.png         App icons
config/                    Production and dev Playwright configurations
scripts/                   Icon generation and agent-doc synchronization
tests/                     Unit, CSV integration, build and browser checks
.github/workflows/         GitHub checks and Pages deployment
index.html                 Vite HTML entry point
vite.config.js             React plugin and relative deployment paths
```

### Testing

After `npm ci`, install browser binaries once and run the full suite:

```sh
npx playwright install chromium firefox webkit
npm test
```

On Linux use `npx playwright install --with-deps chromium firefox webkit` if system libraries are needed.

| Command | Purpose |
| --- | --- |
| `npm run test:ci` | Unit logic, real PapaParse CSV integration and production assets |
| `npm run test:unit` | Pure logic, repository configuration and synchronized agent-doc checks |
| `npm run test:integration` | CSV parsing/export, file services and copyable README examples |
| `npm run test:build` | Build `dist/` and check bundled/static assets |
| `npm run test:browser` | Build and exercise production flows on Chromium, Firefox, WebKit, emulated iPhone, Android phones, iPad and Android tablets |
| `npm run test:browser -- --project=chromium` | Run only Chromium production flows |
| `npm run test:dev` | Vite development lifecycle flows with React StrictMode |
| `npm run test:report` | Open the last production browser report |

Use the npm scripts: the Playwright configs live in `config/` and are supplied explicitly by those scripts. Browser fixtures use synthetic files and a controlled clock. Native pickers, permissions and sharing have test doubles; physical devices and real OS dialogs still need manual checks.

Production browser tests use port 4173; development checks use 5174, configurable with `PLAYWRIGHT_DEV_PORT`. They leave the usual dev server on 5173 alone. Failures retain screenshots and traces in `test-results/`, with reports in `playwright-report/`; development artifacts use each folder's `dev/` subdirectory.

### Agent instructions and icons

[AGENTS.md](AGENTS.md) is the canonical contributor/agent guide. [CLAUDE.md](CLAUDE.md) and [GEMINI.md](GEMINI.md) contain identical instructions for their respective entry points. After editing AGENTS.md, synchronize the copies:

```sh
npm run sync:agents
```

Tests require all three files to be byte-identical. There is no separate CODEX.md to maintain. Regenerate the PNG Home Screen icons from `public/cream.svg` with `node scripts/generate-icons.mjs` after installing Playwright Chromium.

### Publish

`npm run build` creates `dist/`; deploy **its contents** to a static HTTP(S) host, not the source repository. Relative asset paths support repository subdirectories. Serve the site at a directory URL ending in `/`. HTTPS or localhost enables supported native file APIs; other supported desktop contexts use file-input/download fallbacks.

The [GitHub Actions workflow](.github/workflows/tests.yml) runs unit, real CSV integration and production checks on every push and pull request, also repeating logic/integration in UTC. Browser tests remain part of the full local suite. A push to `main` deploys to GitHub Pages only after checks pass; pull requests do not deploy. Select **Settings → Pages → Source → GitHub Actions**. The checks job uploads the verified `dist/` as `github-pages`; a separate dependent job publishes that artifact. After changing the workflow, commit and push the change to start a new run: re-running an older run uses that run’s previous workflow definition.

If checks fail, the previous successful deployment remains live. To block PR merges, configure **Node.js tests** as a required check in branch protection or a ruleset.
