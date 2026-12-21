<p align="center"><img src="https://raw.githubusercontent.com/webship/jupyter-steps/2.0.x/assets/logo.svg" alt="Jupyter logo" width="160"></p>

# jupyter-steps

[![Test](https://github.com/webship/jupyter-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/jupyter-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/jupyter-steps) · [GitHub](https://github.com/webship/jupyter-steps) · [Issues](https://github.com/webship/jupyter-steps/issues) · [Changelog](https://github.com/webship/jupyter-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing [JupyterLab](https://jupyter.org) notebooks with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. The pack covers what a person does in a notebook server:

- **the login**: the server's password or its token, a refusal, the logout, and whether a session is open;
- **the frame**: opening the app (or a notebook by its address), the menus, the side panels, the tabs of the main
  area with their unsaved changes, and the launcher;
- **the file browser**: the files of a folder, opening files and folders, a new folder, rename, delete and upload;
- **the cells**: how many, their kind, their code, writing code, running one cell or all of them, their outputs and
  errors, the rendered text of a Markdown cell, adding, changing and deleting cells, saving (under a name too);
- **the kernel**: its state and its name, waiting until it is idle, restart, interrupt, shutting kernels down, and
  how many the server runs.

The same cell, run, output and file-list steps hold on the single-notebook pages of the server (Notebook 7:
`/notebooks/<name>.ipynb` and `/tree`), proven by the pack's own feature.

Every step waits on the app's own signals, never on the clock. A code cell shows `[*]:` while it waits or runs and
`[n]:` once it ran; the notebook's toolbar shows the kernel's state (starting, idle, busy). A run step asks for the run
the way a person does (the Run menu), then waits until the kernel is idle, no cell shows `[*]:` and the cell shows its
new run number. A step that reads waits web-first for what it expects. The waits are webship-js's own (`pollPage`,
`smartSettle()`, `eventually`, `ifShown`), clicks go through its `clickLocator` and fields through `fillLocator`, with
the lengths from configuration (see [Settings](#settings)). No step sleeps and none has a time written in its code. A
failure says what was looked for, what the app shows instead, the page and a hint.

No step phrase names the platform: a scenario reads `When I run cell 2`, `Then cell 3 should show the output "Total:
9"` and `When I open "Sales.ipynb" in the file browser`.

JupyterLab and the Notebook pages are under the BSD 3-Clause licence. The pack's test site (in [`site/`](site)) is our
own: three notebooks and a CSV file of a made-up tea shop, read with the standard library only. CI builds it with
[DDEV](https://ddev.com) on the runner, on Node.js 24 and 26; it runs the whole suite twice and checks that the
notebooks are the same after each run, then runs the assertions that must fail. See [The test site](#the-test-site)
and [`.github/workflows/test.yml`](.github/workflows/test.yml).

## Login first

The server has one login: its password, or its token. Both come from the accounts of `worldParameters.users`, by
handle (the build makes the handle `user`):

| Step | What it does |
| --- | --- |
| `Given I am logged in as "user"` | The login page with the account's password; proves the session (the app opens, the server knows the browser) |
| `When I log in as "user"` | The same, mid-scenario |
| `When I log in as "user" with the token` | The same with the account's token |
| `When I try to log in with the password "…"` | Only fills and sends the form (for a refusal) |
| `Then the login should be refused with "Invalid credentials"` | The login page's message, and no session |
| `When I log out` | "Log Out" of the File menu; proves the session ended |
| `Then I should be logged in` / `should not be logged in` | The server's own "who am I", with the browser's cookies |

```gherkin
Scenario: Run a notebook
  Given I am logged in as "user"
  When I open "Welcome.ipynb" in the file browser
  And I run all cells
  Then cell 3 should show the output "Total: 9"
  When I close the "Welcome.ipynb" tab without saving
```

The login opens the app with a fresh layout (`/lab?reset`), not the tabs an earlier run left open.

## From nothing to a green run

What the machine needs: git and Node.js 24 or later with npm; for the container way, Docker and
[DDEV](https://ddev.com) too; for the way without containers, Python 3.10 or later (with
[uv](https://docs.astral.sh/uv/) if it is on the PATH). The site runs in one DDEV project (one web container, capped at
1 GB; the server and a kernel or two need about 300 MB), or on this machine's Python.

**1. The site.** Each way makes the same site: JupyterLab 4.7.0 with the Notebook pages 7.7.0, over the pack's
notebooks.

The pack's own build script (the one CI runs) makes it in a DDEV project. The container brings its own Python: uv,
put in the project folder, fetches it, so no image is built:

```bash
git clone https://github.com/webship/jupyter-steps.git
SITE_DIR="$PWD/site" jupyter-steps/.github/scripts/build-ddev-site.sh
```

The site answers at `https://jupytersteps.ddev.site`. Its login: the password `dD.123123ddd` (the Webship Workspace's
shared test password) or the token `webship-test-token`; `JUPYTER_PASSWORD` and `JUPYTER_TOKEN` set others. Without
containers, the same script runs it with this machine's Python (the server keeps running; its process id is in
`site/app.pid`):

```bash
SITE_DIR="$PWD/site" SERVE=host PORT=8880 jupyter-steps/.github/scripts/build-ddev-site.sh
```

That site answers at `http://127.0.0.1:8880`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for
notebooks builds the same site in a sites folder and wires this pack into the testing setup of the site. A new
workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-jupyter --with-needs
bash core/scripts/plugins.sh --activate jupyter --with-needs
bash core/scripts/plugins.sh --install jupyter
bash dev/cmd-jupyter-project.sh jupytersite --install --add-users
bash dev/cmd-tools-testing.sh jupytersite --run
```

That site answers at `https://jupytersite.ddev.site`, with the same login: the handle `user`, the Workspace's shared
test password, and the token `webship-test-token`.

**2. A test project.**

```bash
mkdir notebook-tests && cd notebook-tests
npm init -y
npm install --save-dev webship-js @webship-js/jupyter-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world the address, the
account and the pack's run length:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/jupyter-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  launchUrl: process.env.LAUNCH_URL || 'https://jupytersteps.ddev.site',
  // The server's one login: its password and its token (WEBSHIP_USER_USER_PASSWORD / _TOKEN win).
  users: {
    user: { password: 'dD.123123ddd', token: 'webship-test-token' },
  },
  // The browser logs "status of 401" for a wrong password, and "status of 403" once a session has ended.
  javascript: { mode: 'fail', levels: ['error'], ignore: 'status of (401|403)' },
  // Milliseconds: an element to act on, what a step waits to see, a page to load.
  timeouts: { lookup: 5000, step: 15000, page: 30000 },
  // Seconds: a kernel to start, a cell or a notebook to finish its run.
  notebooks: { runWait: 30 },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

Browser console noise: the two statuses above are the browser's own lines for a refused login and an ended session.
The single-notebook pages of Notebook 7.7.0 also throw "Cannot read properties of undefined (reading 'schema')" while
they load (on a plain server too); the pack's feature for those pages carries `@js-warn`. This repository's own
[`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/jupyter-steps/tests/features/`) into your `tests/features/`, or write one. A feature that
uploads a file reads it from your `tests/assets/` first, then from the pack's own (`notes.txt` ships with it):

```gherkin
@errors
Feature: A cell that fails
  Scenario: Run all cells of a notebook with an error
    Given I am logged in as "user"
    When I open "Errors.ipynb" in the file browser
    And I run all cells
    Then cell 2 should show the output "before"
    And cell 3 should show the error "ZeroDivisionError"
    And cell 4 should not have run
    When I close the "Errors.ipynb" tab without saving
```

**5. Run.** Set `LAUNCH_URL` to the site's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://jupytersteps.ddev.site npx cucumber-js
LAUNCH_URL=http://127.0.0.1:8880 npx cucumber-js                 # the site run without containers
LAUNCH_URL=https://jupytersite.ddev.site npx cucumber-js          # the Workspace's site
npx cucumber-js tests/features/cells.feature                     # one feature
CUCUMBER_TAGS=@errors npx cucumber-js                            # one tag
```

The pack's features are written for its test site (its notebooks and their outputs). For your own notebooks, write
the same steps with your files, cells and outputs.

## Install

```bash
npm install --save-dev webship-js @webship-js/jupyter-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-jupyter`](https://github.com/webship/workspace-jupyter) plugin builds the test site and wires
this pack into its tests: see [its Install section](https://github.com/webship/workspace-jupyter#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails. Cells are counted from 1, from the top of the notebook shown now (the current tab of the lab, or the
notebook page). Names match whole, letter case counted. The assertions take `not` where it reads naturally.

### The login

See [Login first](#login-first).

### The frame

| Step | What it checks or does |
| --- | --- |
| `When I open the notebook app` / `… at "/lab/tree/Welcome.ipynb"` | Opens the app (a fresh layout) or a path of the server (`/notebooks/…`, `/tree` for the Notebook pages) |
| `When I choose "Run All Cells" from the "Run" menu` | A menu bar item; `"New > Notebook"` goes through a sub-menu; a miss lists the items |
| `When I open the "File Browser" side panel` | A side panel by the start of its tab's title |
| `Then the "Table of Contents" side panel should be open` / `should not be open` | The panel shown in its side bar |
| `Then the "Welcome.ipynb" tab should be open` / `should not be open` | A tab of the main area |
| `When I switch to the "Launcher" tab` | Brings it to the front |
| `When I close the "README.md" tab` | Its close button; a document with changes asks first: answer with webship-js's `When I click "Discard" in the modal` |
| `When I close the "Welcome.ipynb" tab without saving` | The same, and answers "Discard" if the app asks |
| `Then the "Untitled.ipynb" tab should have unsaved changes` / `should not have …` | The tab's dirty mark |
| `When I start "Python 3 (ipykernel)" from the "Notebook" section of the launcher` | A launcher card (a new notebook with that kernel); opens a launcher first if none shows |

The app's own dialogs ("Save your work", "Restart Kernel?", "Delete") are modal dialogs: read and answer them with
webship-js's modal steps (`Then I should see "Save changes in" in the modal`, `When I click "Discard" in the modal`).

### The file browser

| Step | What it checks or does |
| --- | --- |
| `Then the file browser should list "Welcome.ipynb"` / `should not list …` | A file or folder of the folder shown |
| `When I open "data" in the file browser` | A double click: a folder shows its files, a notebook opens in a tab |
| `Then the file browser should show the folder "data"` / `"/"` | The last part of the path above the list |
| `When I go to the top folder in the file browser` | The house of the path |
| `When I make the folder "reports" in the file browser` | "New Folder", then its name |
| `When I rename "reports" to "archive" in the file browser` | "Rename" of its menu |
| `When I delete "archive" in the file browser` | "Delete" of its menu, then the dialog's "Delete" |
| `When I upload "notes.txt" in the file browser` | "Upload Files" with a file of `tests/assets/` (or the pack's) |

### Cells

| Step | What it checks or does |
| --- | --- |
| `Then the notebook should have 4 cells` | The count, waited for |
| `Then cell 1 should be a "Markdown" cell` | `Code`, `Markdown` or `Raw` |
| `When I change cell 5 to "Markdown"` | The cell-type list of the toolbar |
| `When I write "print(6 * 7)" in cell 2` | Replaces its code (one line) |
| `When I write in cell 3:` and a doc string | Replaces its code with lines, indents kept |
| `Then cell 2 should contain "prices"` / `should not contain …` | Its code or Markdown source |
| `When I run cell 2` | "Run Selected Cell and Do not Advance"; waits for the kernel, then the cell's new run number |
| `When I run all cells` | "Run All Cells"; waits until no cell waits or runs and the kernel is idle |
| `Then cell 2 should have run` / `should not have run` | `[n]:` left of it, or `[ ]:` / `[*]:` |
| `Then cell 3 should show the output "Total: 9"` / `should not show …` | A part of its output |
| `Then cell 2 should show no output` | No output at all |
| `Then cell 3 should show the error "ZeroDivisionError"` / `should not show …` | The error's name or message in its output |
| `Then cell 1 should show the text "Tea shop notebook"` / `should not show …` | A Markdown cell's rendered text |
| `When I add a "Code" cell below cell 4` | "Insert a cell below", then its kind |
| `When I delete cell 5` | "Delete Cell" of the Edit menu |
| `When I save the notebook` | "Save and create checkpoint"; waits until no change is left; a new notebook asks for a name first |
| `When I save the notebook as "Prices.ipynb"` | A new notebook's name on its first save, or "Save Notebook As…" |

### The kernel

| Step | What it checks or does |
| --- | --- |
| `When I wait for the kernel to be idle` | Started, and running nothing |
| `Then the kernel should be "idle"` / `should not be "busy"` | The state the toolbar shows: starting, idle, busy, restarting, unknown, … |
| `Then the kernel of the notebook should be "Python 3 (ipykernel)"` | Its name in the toolbar |
| `When I restart the kernel` | The toolbar's "Restart the kernel", the dialog's "Restart", then idle |
| `When I interrupt the kernel` | The toolbar's "Interrupt the kernel", then the run ends |
| `When I shut down all kernels` | "Shut Down All Kernels…" of the Kernel menu and its dialog; nothing to do when none runs |
| `Then the server should run 1 kernel` | The server's own list, waited for |

## Settings

In `worldParameters` of `cucumber.js`; the environment wins:

| Setting | Environment | Default | What it is for |
| --- | --- | --- | --- |
| `timeouts.lookup` | `WEBSHIP_WAIT_LOOKUP` | 5000 ms | An element a step is about to act on |
| `timeouts.step` | `WEBSHIP_WAIT_STEP` | 15000 ms (webship-js: 10000) | What a step waits to see after an action |
| `timeouts.page` | `WEBSHIP_WAIT_PAGE` | 30000 ms | A page to load, the app to open |
| `notebooks.runWait` | `WEBSHIP_NOTEBOOK_RUN_WAIT` | webship-js's `page` length, 30 s | A kernel to start, a cell or a notebook to finish its run |
| `users.<handle>.password`, `.token` | `WEBSHIP_USER_<HANDLE>_PASSWORD`, `_TOKEN` | none | The server's login |

Keep them under webship-js's step timeout (45 s), so the plain failure reaches the tester. A cell that runs longer
(a real computation) gets its own run of steps: run it, then wait for the kernel to be idle.

The pack's waits and clicks use webship-js's helpers (2.0.22 or later): `waitBudget`, `pollPage`, `eventually`,
`ifShown`, `clickLocator`, `fillLocator`, `oneVisible`, `resolveUser`, `sendRequest`, `gotoUrl` and `failure`.

## What a notebook server does that a suite meets

- A run is not done when the click is: the cell waits for the kernel (`[*]:`) and the output comes later. Read
  outputs after a run step, which waits for the app's own signals.
- A new kernel ignores a run asked for while it starts: the run steps wait for the kernel to be idle first.
- The app keeps a notebook of another tab in the page, hidden by a class only: the steps act on the notebook shown.
- Opening a notebook can mark it changed (the kernel fills in its language details): close it with `… without
  saving`.
- Running the last cell with "Run this cell and advance" adds a cell below it; the run step does not advance.
- A new notebook asks for its name on its first save ("Rename and Save").
- Some items of the menus are `menuitemcheckbox` for assistive technology ("Run All Cells"); the steps find items by
  their labels.
- The server remembers the layout of the app between visits: the login and the open step ask for a fresh one.

## The test site

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the site in a DDEV
project of type `generic`, with no database container, the web container capped at 1 GB; or, with `SERVE=host`, on
this machine's Python:

1. the notebooks of [`site/notebooks/`](site/notebooks), copied into the project's `notebooks/` folder:
   - **Welcome.ipynb**: a "Tea shop notebook" heading, the prices of three products ("3 products") and their sum
     ("Total: 9"), and a "Notes" text cell;
   - **Sales.ipynb**: reads `data/sales.csv` with the standard library ("5 rows"), sums it by item ("tea: 5") and ends
     with a three-second cell ("Report ready");
   - **Errors.ipynb**: `print('before')`, a division by zero, and `print('after')`;
   - `data/sales.csv` and `README.md`;
2. JupyterLab and the Notebook pages pinned to one release each (`JUPYTERLAB_VERSION` 4.7.0, `NOTEBOOK_VERSION`
   7.7.0), run by their own Python (uv fetches Python 3.12 into the project) as a daemon of the web container on port
   8888, the router sending the project's address to it;
3. the server's settings ([`site/config/`](site/config)): login with the password (its hash) or the token, both in
   0600 files of the project and never on a command line; autosave off and a closed notebook shuts its kernel down
   (so a suite changes no file and leaves no kernel); a deleted file is gone (no trash); an idle kernel nobody looks
   at is shut down after two minutes; no news, no update check, no extension manager; the layouts and settings the app
   saves are kept outside the notebooks folder.

The test site ships in the npm package too (`site/`): the Webship Workspace's builder takes it from there.

Settings: `PROJECT_NAME`, `SITE_DIR`, `JUPYTERLAB_VERSION`, `NOTEBOOK_VERSION`, `PYTHON_VERSION`, `JUPYTER_PASSWORD`,
`JUPYTER_TOKEN`, `SERVE`, `PORT`, `MEMORY_LIMIT`, `START_LOCK`; `COUNTS_ONLY=1` prints each file of the notebooks
folder with its checksum.

## Not covered

- JupyterHub (its spawner, its own login and its admin pages): a server per user needs a hub and a proxy, which is a
  site of its own.
- Terminals and consoles, the debugger, the text editor, the CSV and JSON viewers, the property inspector's metadata.
- Widgets (ipywidgets), rich outputs (plots, images, HTML, Markdown from code), and trusted or untrusted outputs.
- The command palette, keyboard shortcuts in command mode, drag and drop of cells and files, the cell toolbar.
- Real-time collaboration, the extension manager, settings editing, themes and languages.
- Kernels other than Python, and switching a notebook's kernel.

## Licence

MIT, see [LICENSE](LICENSE). The test site is our own code and data under the same licence; JupyterLab and the
Notebook pages are BSD-3-Clause.

---

Logo: the Jupyter icon from [Simple Icons](https://simpleicons.org) 16.37.0 (CC0-1.0), filled with the brand colour the
set lists (#F37626).
