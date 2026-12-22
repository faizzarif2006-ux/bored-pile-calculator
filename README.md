# Bored Pile Design Calculator

Interactive dashboard for estimating the axial geotechnical capacity and required length of a single bored pile by the **Meyerhof SPT method** and the **Reese & O'Neill (1999) Alpha method**.

Developed by: Muhammad Faiz Zarif Bin Mohd Faizal
Organisation: IKRAM WORKS SDN. BHD.

This is a fully static website. It runs entirely in the browser: no server, no build step, no account, no API key and no internet connection to external libraries. All libraries and fonts are included in the `vendor` and `fonts` folders.

---

## 1. What is in this folder

```
bored-pile-calculator/
├── index.html            Page layout and styles
├── .nojekyll             Tells GitHub Pages to serve the files exactly as they are
├── js/
│   ├── engine.js         Calculation engine (Meyerhof, Alpha method, length search)
│   ├── examples.js       Example data sets for both methods
│   └── app.js            User interface, charts, step-by-step working, report exports
├── vendor/               Local copies of React 18.3.1, htm 3.1.1, Chart.js 4.4.1,
│   │                     KaTeX 0.16.9 (with fonts) and jsPDF 2.5.1
│   └── licenses/         Licence texts of the bundled libraries and fonts
├── fonts/                Red Hat Display and Red Hat Text (self-hosted)
├── assets/
│   └── favicon.svg       Browser tab icon
│   (logo.png)            Optional: put the official IKRAM WORKS logo here (see section 4)
├── tests/
│   └── verify.js         Independent check of the engine against hand calculations
└── README.md             This guide
```

---

## 2. Try it on your computer first (optional)

Opening `index.html` by double-clicking works in most browsers. For behaviour identical to GitHub Pages, serve the folder locally with any one of these commands, run inside the `bored-pile-calculator` folder:

```bash
python -m http.server 8000        # Python 3
# or
npx serve .                       # Node.js
```

Then open http://localhost:8000 in your browser.

To re-check the calculation engine (requires Node.js):

```bash
node tests/verify.js
```

It prints `All checks passed` when the engine matches the independent hand calculations.

---

## 3. Deploy to GitHub Pages: step by step

### Option A: using the GitHub website only (no software needed)

1. **Create a GitHub account** at https://github.com if you do not have one, and sign in.
2. **Create a repository.** Click the **+** at the top right, choose **New repository**.
   - Repository name: for example `bored-pile-calculator`
   - Visibility: **Public** (GitHub Pages on a free account requires a public repository; private repositories need a paid plan)
   - Leave "Add a README file" **unticked**.
   - Click **Create repository**.
3. **Upload the files.** On the new repository page click **uploading an existing file**.
   - Unzip the downloaded ZIP on your computer.
   - Open the `bored-pile-calculator` folder, select **everything inside it** (`index.html`, `js`, `vendor`, `fonts`, `assets`, `tests`, `README.md`) and drag it into the upload area. Dragging folders keeps their structure.
   - `index.html` must end up at the top level of the repository, not inside another folder.
   - The file `.nojekyll` starts with a dot and is hidden by default on Windows and macOS. Show hidden files (Windows: File Explorer > View > Show > Hidden items; macOS: press Cmd + Shift + .) and drag it in too. If you skip it the site still works; it only prevents GitHub from processing the files.
   - Scroll down, type a commit message such as `Initial upload`, click **Commit changes**. Wait until the upload completes.
4. **Turn on GitHub Pages.** In the repository go to **Settings > Pages** (left sidebar).
   - Under **Build and deployment**, set **Source** to **Deploy from a branch**.
   - Set **Branch** to `main` and folder to `/ (root)`, then click **Save**.
5. **Wait 1 to 3 minutes.** Refresh the Settings > Pages screen. It shows *"Your site is live at"* followed by the address, normally:

   `https://<your-username>.github.io/bored-pile-calculator/`

6. **Open the address** and check that the dashboard loads with the example data, the charts appear and the formulas render.

### Option B: using Git on the command line

```bash
cd bored-pile-calculator
git init
git add .
git commit -m "Bored Pile Design Calculator"
git branch -M main
git remote add origin https://github.com/<your-username>/bored-pile-calculator.git
git push -u origin main
```

Then do step 4 and step 5 of Option A.

### Updating the site later

Edit or replace the files in the repository (web: open the file and click the pencil icon, or upload the new version; Git: commit and `git push`). GitHub Pages republishes automatically within a few minutes. If the old version still shows, press Ctrl + F5 (Cmd + Shift + R on Mac) to bypass the browser cache.

### Using your own domain (optional)

In **Settings > Pages > Custom domain** enter the domain, then add the DNS records GitHub lists at your domain provider. See https://docs.github.com/pages/configuring-a-custom-domain-for-your-github-pages-site

---

## 4. Adding the official IKRAM WORKS logo

Two ways, both optional:

- **For everyone who visits the site:** save the official logo as `assets/logo.png` (or `assets/logo.svg` / `assets/logo.jpg`) and upload it to the `assets` folder of the repository. It appears in the sidebar, the on-screen report and the exported PDF.
- **For one browser only:** click the logo box at the top of the sidebar and choose the image file. It is kept in that browser and takes priority over `assets/logo.png`.

Only use the logo with your organisation's permission.

---

## 5. Features in this build

- Overview with KPI cards (Qs, Qb, Qult, Qallow, required length, FOS, PASS/FAIL/INVALID INPUT) and an interactive pile cross-section
- Meyerhof SPT calculator with user-defined bored-pile coefficients and limits, global or separate factors of safety
- Reese & O'Neill (1999) Alpha method with automatic α, exclusion zones, Nc* from the rigidity index, manual overrides with warnings
- Pile length calculator: Mode A (capacity of a given pile) and Mode B (minimum length by numerical search through the layers, never extrapolated below the investigated depth)
- Editable multilayer soil profile with borehole log
- Eight interactive charts with tooltips
- Step-by-step working for every calculation, rendered with KaTeX
- Calculation report with **Export PDF**, **Export CSV**, **Print report**, **Reset calculator** and **Load example data**
- Light, dark and automatic colour modes; desktop and mobile layouts
- Inputs are saved automatically in the browser (localStorage) and restored on the next visit

### How the buttons work in the standalone version

| Button | Behaviour |
|---|---|
| Export PDF | Builds an A4 PDF in the browser with jsPDF and downloads it |
| Export CSV | Downloads a UTF-8 CSV (opens correctly in Excel) |
| Print report | Opens the browser print dialog showing only the report; choose "Save as PDF" to keep a formatted copy |
| Reset calculator | Click twice to confirm; clears all inputs |
| Load example | Loads the Meyerhof or the Alpha example data set |

---

## 6. Troubleshooting

| Problem | Fix |
|---|---|
| Page shows "404 There isn't a GitHub Pages site here" | Wait a few minutes after enabling Pages; check that `index.html` is at the repository root and Pages points at `main` / `(root)`. |
| Page loads but stays on "Loading calculation engine…" or shows a library error | The `vendor` or `js` folder was not uploaded, or was uploaded into the wrong place. Compare the repository with the folder tree in section 1. |
| Formulas show as plain text | `vendor/katex` (including its `fonts` folder) is missing. |
| Old version still showing | Hard refresh (Ctrl + F5 / Cmd + Shift + R). |
| Downloads do nothing on iPhone/iPad | Safari opens the PDF or CSV in a preview; use the Share button there to save it. |
| Saved inputs gone | Inputs live in the browser's local storage; clearing site data or using private browsing removes them. |

---

## 7. Engineering scope and references

The calculation methods, coefficients and limits are documented on the **Engineering References** page of the dashboard. In summary:

- Meyerhof bored-pile coefficients (Ks, Kb) and their limits are **user-defined** and must be verified; the example values are illustrative only. Meyerhof's driven-pile expressions are shown for reference and are not applied.
- The Alpha method follows O'Neill, M. W. and Reese, L. C. (1999), *Drilled Shafts: Construction Procedures and Design Methods*, FHWA-IF-99-025. It is applied to cohesive layers only.
- No JKR Malaysia coefficient or clause is encoded.

References:
- Meyerhof, G. G. (1976). Bearing capacity and settlement of pile foundations. *J. Geotech. Eng. Div., ASCE*, 102(GT3), 197–228. https://ascelibrary.com/doi/10.1061/AJGEB6.0000243
- O'Neill, M. W. and Reese, L. C. (1999). FHWA-IF-99-025. https://rosap.ntl.bts.gov/view/dot/58205
- Brown, D. A. et al. (2018). FHWA GEC No. 10, FHWA-NHI-18-024. https://rosap.ntl.bts.gov/view/dot/73033
- Brown, D. A. et al. (2010). FHWA GEC No. 10, FHWA-NHI-10-016. https://rosap.ntl.bts.gov/view/dot/40746

## 8. Disclaimer

This calculator is intended for educational purposes and preliminary engineering assessment only. Final bored pile design requires verified soil investigation data, settlement analysis, structural capacity checks, applicable design standards, pile testing and review by a qualified professional engineer.

## 9. Third-party licences

React and React DOM (MIT), htm (Apache 2.0), Chart.js (MIT), KaTeX (MIT), jsPDF (MIT), Red Hat Display and Red Hat Text fonts (SIL Open Font License 1.1). Full texts are in `vendor/licenses/`.
