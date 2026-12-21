# Changelog

## 2.0.0 (unreleased)

- First release: step definitions for JupyterLab 4.7 (and the Notebook 7.7 pages) on webship-js 2.0.22: the password
  or token login, the frame (menus, side panels, tabs, launcher), the file browser, cells (write, run, outputs, errors,
  Markdown, add, change, delete, save) and the kernel (state, name, restart, interrupt, shut down, the server's count).
- A test site of three notebooks and a CSV file, built in DDEV (or on the host's Python) by
  `.github/scripts/build-ddev-site.sh`; CI on Node.js 24 and 26 with two runs, the notebooks compared, and a must-fail
  lane.
