# Bored Pile Design Calculator (v2)

Interactive dashboard for estimating the axial geotechnical capacity and required length of a single bored pile by the **Meyerhof SPT method** (with Malaysian bored-pile coefficients) and the **Reese & O'Neill Alpha method** for clay.

Developed by: Muhammad Faiz Zarif Bin Mohd Faizal
Organisation: IKRAM WORKS SDN. BHD.

This is a fully static website. It runs entirely in the browser with no server, no build step, no account, no API key and no connection to outside websites. All libraries and fonts are included in the `vendor` and `fonts` folders.

---

## 1. What is in this folder

```
bored-pile-calculator/
├── index.html            Page layout and styles (must stay at the top level)
├── .nojekyll             Tells GitHub Pages to serve the files exactly as they are
├── js/
│   ├── engine.js         Calculation engine: Meyerhof SPT, Alpha method, limits, length search
│   ├── examples.js       Example data sets for both methods
│   └── app.js            Interface, charts, step-by-step working, report exports
├── vendor/               Local copies of React 18.3.1, htm 3.1.1, Chart.js 4.4.1,
│   │                     KaTeX 0.16.9 (with its fonts) and jsPDF 2.5.1
│   └── licenses/         Licence texts of the bundled libraries and fonts
├── fonts/                Red Hat Display and Red Hat Text (self-hosted)
├── assets/
│   └── favicon.svg       Browser tab icon
│   (logo.png)            Optional: the official IKRAM WORKS logo (see section 4)
├── tests/
│   └── verify.js         Checks the engine against independent hand calculations
└── README.md             This guide
```

All paths are relative, so the site works at any GitHub Pages address, including a repository sub-folder such as `https://<user>.github.io/<repository>/`.

---

## 2. Try it on your computer first (optional)

Double-clicking `index.html` works in most browsers. For behaviour identical to GitHub Pages, serve the folder locally from inside `bored-pile-calculator`:

```bash
python -m http.server 8000        # Python 3
# or
npx serve .                       # Node.js
```

Then open http://localhost:8000.

To re-check the calculation engine (requires Node.js):

```bash
node tests/verify.js
```

It prints `All checks passed` when the engine matches the hand calculations. These include the course slide examples and the practice questions.

---

## 3. Deploy to GitHub Pages: step by step

### Option A: GitHub website only (no software needed)

1. **Sign in** at https://github.com, or create a free account.
2. **Create a repository.** Click **+** (top right), then **New repository**.
   - Name: for example `bored-pile-calculator`
   - Visibility: **Public** (GitHub Pages on a free account needs a public repository)
   - Leave "Add a README file" **unticked**, then click **Create repository**.
3. **Upload the files.** On the new repository page, click **uploading an existing file**.
   - Unzip `bored-pile-calculator-v2.zip` on your computer.
   - Open the `bored-pile-calculator` folder, select **everything inside it** (`index.html`, `js`, `vendor`, `fonts`, `assets`, `tests`, `README.md`) and drag it into the upload area. Folders keep their structure.
   - `index.html` must end up at the top level of the repository, not inside another folder.
   - `.nojekyll` is hidden by default. Show hidden files to include it:
     - **Windows:** File Explorer > View > Show > Hidden items
     - **macOS:** press Cmd + Shift + .

     The site still works without it.
   - Type a commit message such as `Bored Pile Design Calculator v2`, then click **Commit changes**. Wait for the upload to finish.
4. **Turn on GitHub Pages.** Go to **Settings > Pages**.
   - Under **Build and deployment**, set **Source** to **Deploy from a branch**.
   - Set **Branch** to `main` and folder to `/ (root)`, then click **Save**.
5. **Wait 1 to 3 minutes**, then refresh **Settings > Pages**. It shows *"Your site is live at"* with the address, normally `https://<your-username>.github.io/bored-pile-calculator/`.
6. **Open the address** and check that the example loads, the charts appear and the formulas render.

### Option B: Git on the command line

```bash
cd bored-pile-calculator
git init
git add .
git commit -m "Bored Pile Design Calculator v2"
git branch -M main
git remote add origin https://github.com/<your-username>/bored-pile-calculator.git
git push -u origin main
```

Then do steps 4 and 5 of Option A.

### Updating an existing v1 site to v2

1. Upload the v2 files over the old ones, so the old `js/app.js`, `js/engine.js`, `js/examples.js`, `index.html` and `README.md` are replaced.
2. Commit the changes. GitHub Pages republishes within a few minutes.
3. Press **Ctrl + F5** (Windows) or **Cmd + Shift + R** (Mac) to bypass the browser cache.

Inputs saved by v1 in a browser still load in v2. They are adjusted to the v2 limits.

### Custom domain (optional)

In **Settings > Pages > Custom domain**, enter the domain, then add the DNS records that GitHub lists at your domain provider. See https://docs.github.com/pages/configuring-a-custom-domain-for-your-github-pages-site

---

## 4. Adding the official IKRAM WORKS logo

- **For every visitor:** save the official logo as `assets/logo.png` (or `assets/logo.svg` / `assets/logo.jpg`) and upload it to the repository's `assets` folder. It appears in the header, the on-screen report and the exported PDF. Until a logo file is there, the browser console shows three harmless "not found" messages.
- **For one browser only:** click the logo box at the top left and choose the image file. It is kept in that browser and takes priority over `assets/logo.png`.

Use the logo only with your organisation's permission.

---

## 5. Features

**Layout**
- Navigation menu across the top of the page.
- PASS / FAIL / INVALID INPUT status, with Qallow, W and utilisation, fixed in the header so it stays visible while scrolling.
- Light, dark and automatic modes; desktop and mobile layouts.

**Calculations**
- **Meyerhof SPT method:** fs = Ks × N ≤ fs,max and qb = Kb × Nb, with Malaysian bored-pile limits.
- **Reese & O'Neill Alpha method:** α from O'Neill & Reese (1999), top 1.5 m and bottom 1D excluded. Cohesionless layers get no α.
- **Nc for the Alpha method:** choose O'Neill & Reese (1999), Nc* = 1.33(ln Ir + 1) ≤ 9 (default), or the depth formula Nc = 6[1 + 0.2(L/D)] ≤ 9 from the course material.
- **Count base resistance switch:** off by default, as Malaysian practice ignores base resistance unless base cleaning is assured. Kb, base N and base Cu are only needed when it is on.
- **Factor of safety approach:** Global (Qult/Fg), Separate (Qs/Fs + Qb/Fb), or Both (lesser of the two, Malaysian practice).
- **Pile Length Calculator:**
  - **Mode A:** capacity of a given pile.
  - **Mode B:** minimum length by numerical search through the layers, to 0.01 m, never below the investigated depth.
  - **Mode B bases:** Working load (Qallow ≥ W) or Target ultimate (Qult ≥ Qt). Target ultimate needs no W or FOS.
- Editable multilayer soil profile with borehole log.

**Results and reports**
- A formula card on the Overview listing every formula for both methods with current values.
- Step-by-step working for every calculation (given, formula, substitution, intermediate, result, interpretation), rendered with KaTeX.
- Eight interactive charts, each with a "How to read" note.
- Calculation report with **Export PDF**, **Export CSV**, **Print report**, **Reset calculator** and **Load example** buttons.
- Inputs are saved automatically in the browser and restored on the next visit.

### Input limits

Every input is limited. A value above the maximum is replaced as you type; a value below the minimum is replaced when you leave the field. The allowed range is shown under each field.

| Input | Range | Source |
|---|---|---|
| Ks | 2.0 – 2.6 | Chang & Broms (1991); Tan et al. (1998), via Gue, Tan & Liew |
| Kb | 7 – 60 | Tan et al. (1998); Chang & Broms (1991); Toh et al. (1989) |
| Unit shaft resistance limit | ≤ 200 kPa | Tan et al. (1998) |
| SPT N | 0 – 150 | Chang & Broms (1991) |
| Cu | 0 – 253 kPa | O'Neill & Reese (1999), Cu/pa ≤ 2.5 |
| Fs / Fb / Fg | minimum 1.5 / 3.0 / 2.0 | Gue, Tan & Liew (2003) |
| Exclusion zones | minimum 1.5 m and 1.0 D | O'Neill & Reese (1999) |
| Diameter | 0.3 – 3.0 m | calculator range |
| Length, depths | 1 – 100 m | calculator range |
| Loads | 1 – 100,000 kN | calculator range |
| FOS maximum | 5 | calculator range |

### How the buttons work in this standalone version

| Button | Behaviour |
|---|---|
| Export PDF | Builds an A4 PDF in the browser and downloads it |
| Export CSV | Downloads a UTF-8 CSV that opens correctly in Excel |
| Print report | Opens the browser print dialog showing only the report; choose "Save as PDF" to keep a formatted copy |
| Reset calculator | Click twice to confirm; clears all inputs |
| Load example | Loads the Meyerhof or Alpha example data set |

---

## 6. Troubleshooting

| Problem | Fix |
|---|---|
| "404 There isn't a GitHub Pages site here" | Wait a few minutes after enabling Pages. Check that `index.html` is at the repository root and Pages points at `main` / `(root)`. |
| Page stays on "Loading calculation engine…" or shows a library error | The `vendor` or `js` folder is missing or in the wrong place. Compare with the folder tree in section 1. |
| Formulas show as plain text | `vendor/katex` (including its `fonts` folder) is missing. |
| Old version still showing | Hard refresh: Ctrl + F5 or Cmd + Shift + R. |
| Downloads do nothing on iPhone or iPad | Safari opens the PDF or CSV in a preview; use its Share button to save it. |
| A result differs from a worked example | Press **Reset calculator** before a new question, then check the four switches: Count base resistance, Nc method, FOS approach, and Working load vs Target ultimate. |
| Saved inputs gone | Inputs live in the browser's local storage. Clearing site data or private browsing removes them. |

---

## 7. Engineering scope and references

- The SPT coefficients and limits follow Malaysian bored-pile practice as summarised by Gue & Partners: *A Brief Guide to Design of Bored Piles under Axial Compression: A Malaysian Approach*. Meyerhof's driven-pile coefficients are not applied to bored piles.
- The Alpha method follows O'Neill, M. W. and Reese, L. C. (1999), *Drilled Shafts: Construction Procedures and Design Methods*, FHWA-IF-99-025.
- The optional Nc = 6[1 + 0.2(L/D)] ≤ 9 formula comes from course material. Its source has not been verified in this calculator.
- No JKR Malaysia clause or coefficient is encoded. Project specifications and the governing standard take precedence.

References:
- Meyerhof, G. G. (1976). Bearing capacity and settlement of pile foundations. *J. Geotech. Eng. Div., ASCE*, 102(GT3), 197–228. https://ascelibrary.com/doi/10.1061/AJGEB6.0000243
- O'Neill, M. W. and Reese, L. C. (1999). FHWA-IF-99-025. https://rosap.ntl.bts.gov/view/dot/58205
- Brown, D. A. et al. (2018). FHWA GEC No. 10, FHWA-NHI-18-024. https://rosap.ntl.bts.gov/view/dot/73033
- Brown, D. A. et al. (2010). FHWA GEC No. 10, FHWA-NHI-10-016. https://rosap.ntl.bts.gov/view/dot/40746
- Gue & Partners: A Brief Guide to Design of Bored Piles under Axial Compression: A Malaysian Approach. https://gnpgroup.com.my/wp-content/uploads/Publication/2003_02.pdf

## 8. Disclaimer

This calculator is intended for educational purposes and preliminary engineering assessment only. Final bored pile design requires verified soil investigation data, settlement analysis, structural capacity checks, applicable design standards, pile testing and review by a qualified professional engineer.

## 9. Third-party licences

React and React DOM (MIT), htm (Apache 2.0), Chart.js (MIT), KaTeX (MIT), jsPDF (MIT), Red Hat Display and Red Hat Text fonts (SIL Open Font License 1.1). Full texts are in `vendor/licenses/`.
