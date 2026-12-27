# ParaBank UI/feature overlay

Our own visual redesign and additive features on top of upstream ParaBank.
Kept here (tracked in this repo) instead of inside `docker/parabank/source/`,
which is a gitignored clone of the real upstream `parasoft/parabank` repo and
is never meant to carry our changes.

The Dockerfile copies this directory over the exploded WAR after unzip, so
these files always win regardless of what upstream ships.

What's in here:
- `style.css`, `template.css` — modern visual redesign. All original element
  IDs/classes/form names are preserved so the existing QA automation suites
  (Selenium Java + Playwright TypeScript) keep working unchanged.
- `pb-enhancements.js` — dark mode toggle, Account Overview balance chart,
  Activity CSV export, Transfer balance-check warning. Pure front-end,
  additive only.
- `WEB-INF/jsp/template.jsp`, `WEB-INF/jsp/include/topPanel.jsp`,
  `WEB-INF/jsp/include/loginPanel.jsp` — wires up the above (script tags,
  theme toggle button, login page trust banner) without touching any
  QA-relied-upon selector.

To change these: edit the files under `docker/parabank/source/src/main/webapp/`
directly (that's the real, buildable source tree), then copy the touched
files back into this overlay so the change survives a fresh `source/` clone.
