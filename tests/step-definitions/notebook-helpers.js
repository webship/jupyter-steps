'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions and no hooks. It holds the
// plumbing the steps use and that a project can require for its own steps:
// the wait lengths, the way a notebook, a cell, a menu, a panel or a file is
// found the way a person sees it, and the readers of what the app shows.
//
// How a notebook app works, as a tester sees it: a notebook is a list of
// cells. A code cell shows a prompt left of its code: "[ ]:" before it ever
// ran, "[*]:" while it waits for the kernel or runs, "[n]:" once it ran (n
// counts the runs of the kernel). The kernel is the process that runs the
// code; its state shows in the notebook's toolbar (`data-status` of the
// execution indicator: starting, idle, busy, restarting, …). A cell's output
// shows under it.
//
// Waits: every wait is webship-js's own. A probe of the page is polled with
// webship-js's `pollPage` within a length from configuration (below); an action
// is followed by the World's `smartSettle()`; a click goes through webship-js's
// `clickLocator`, a field through `fillLocator`. No step sleeps, and no step
// waits on a time written in its code.

const webship = require('webship-js/tests/step-definitions/webship');

const {
  failure, humanize, isTimeout, pollPage, oneVisible, gotoUrl, resolveUrl, resolveUser, sendRequest,
  fillLocator, ifShown, resolveAssetFile,
} = webship;
const path = require('path');

/** The marks the app itself puts in the page (its class names and ids), named once. */
const MARK = {
  shell: '#main, .jp-LabShell, #jp-main-dock-panel, #main-panel',
  // A notebook of a tab that is not the current one stays in the page, hidden by this class only.
  notebook: '.jp-NotebookPanel:not(.lm-mod-hidden)',
  cell: '.jp-Notebook-cell',
  prompt: '.jp-InputPrompt',
  editor: '.cm-content',
  output: '.jp-OutputArea-output',
  indicator: '.jp-Notebook-ExecutionIndicator',
  kernelName: '.jp-KernelName, .jp-Toolbar-kernelName',
  dockTab: '#jp-main-dock-panel .lm-TabBar-tab',
  tabLabel: '.lm-TabBar-tabLabel',
  sideTab: '.jp-SideBar [role="tab"]',
  menubar: '[role="menubar"]',
  menu: '.lm-Menu',
  menuLabel: '.lm-Menu-itemLabel',
  // Items of a menu: role menuitem, or menuitemcheckbox for some commands ("Run All Cells"); separators are presentation.
  menuItem: '.lm-Menu-item:not([role="presentation"])',
  fileItem: '.jp-DirListing-item',
  fileName: '.jp-DirListing-itemText',
  fileEditor: '.jp-DirListing-editor',
  crumbs: '.jp-BreadCrumbs',
  launcherSection: '.jp-Launcher-section',
  launcherCard: '.jp-LauncherCard',
};

/** The pack's own fixtures, for a project that has not copied them into tests/assets/. */
const PACK_ASSETS = path.resolve(__dirname, '..', 'assets');

/** A number of seconds from the environment or the pack's settings, in milliseconds; 0 when not set. */
function seconds(world, env, key) {
  const value = Number(process.env[env])
    || Number(world && world.parameters && world.parameters.notebooks && world.parameters.notebooks[key]);
  return value > 0 ? value * 1000 : 0;
}

/**
 * The length of a wait, on top of webship-js's `waitBudget(world, kind)`:
 *   - 'lookup', 'step', 'page': webship-js's lengths (WEBSHIP_WAIT_<KIND>, worldParameters.timeouts.<kind>);
 *   - 'run' (a kernel to start, a cell or a notebook to finish its run): WEBSHIP_NOTEBOOK_RUN_WAIT, then
 *     worldParameters.notebooks.runWait (seconds), then webship-js's 'page' length.
 * An unknown kind fails with webship-js's list of kinds.
 */
function waitBudget(world, kind = 'step') {
  if (kind === 'run') return seconds(world, 'WEBSHIP_NOTEBOOK_RUN_WAIT', 'runWait') || webship.waitBudget(world, 'page');
  return webship.waitBudget(world, kind);
}

/** Click a located element with webship-js's `clickLocator` (one visible match, a Playwright click, a plain failure). */
async function clickLocator(page, loc, name, options = {}) {
  await webship.clickLocator(page, loc, name, { ...options, timeout: options.timeout || waitBudget(options.world, 'lookup') });
}

/** A failure with what was looked for, what was found, the page and a hint (webship-js's `failure`). */
function fail(world, { message, hint, found }) {
  return failure(world.page, message, { found, hint });
}

/**
 * An action through Playwright's actionability, within the lookup length; when it cannot be done, a plain failure
 * that says why. The shape of webship-js's `actOrExplain`, which is not exported; used for the actions that are not
 * a single click (a double click, a right click, a key, a file chooser).
 */
async function act(world, what, target, hint, run) {
  try {
    await run(waitBudget(world, 'lookup'));
  } catch (error) {
    throw fail(world, { message: `Could not ${what} "${target}".`, found: humanize(error), hint });
  }
}

/** White space collapsed, ends trimmed. */
function clean(text) {
  return String(text === undefined || text === null ? '' : text).replace(/\s+/g, ' ').trim();
}

/** A list of quoted names for a message. */
function listed(values) {
  const names = [...new Set(values.map(clean).filter(Boolean))];
  return names.length ? names.map((name) => `"${name}"`).join(', ') : 'none';
}

/** A RegExp that matches a whole label, white space collapsed, letter case kept. */
function whole(text) {
  const escaped = clean(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
  return new RegExp(`^\\s*${escaped}\\s*$`);
}

/** The visible texts of a locator, read once (an empty list when the page changed meanwhile). */
async function visibleTexts(loc) {
  try {
    return await loc.filter({ visible: true }).allInnerTexts();
  } catch (error) {
    return [];
  }
}

/** Waits for a locator to show; false when the length runs out (a real error is rethrown). */
async function shows(loc, timeout, state = 'visible') {
  try {
    await loc.waitFor({ state, timeout });
    return true;
  } catch (error) {
    if (!isTimeout(error)) throw error;
    return false;
  }
}

/** The address of a path of the app (launchUrl + path). */
function appUrl(world, where) {
  return resolveUrl(world.parameters.launchUrl, where || '/');
}

/**
 * Opens a page of the app with webship-js's `gotoUrl`, then waits for the app's shell (the main area of the lab, or
 * the page of a notebook) and the World's settle. On the login page instead, a failure that says to log in first.
 */
async function openApp(world, where) {
  await gotoUrl(world.page, appUrl(world, where));
  await world.smartSettle();
  const shell = world.page.locator(MARK.shell).first();
  if (!(await shows(shell, waitBudget(world, 'page')))) {
    const login = /\/login\b/.test(world.page.url());
    throw fail(world, {
      message: `The app did not open at "${where || '/'}".`,
      found: login ? 'the login page' : `the page "${await world.page.title()}"`,
      hint: login ? 'Log in first: Given I am logged in as "user"' : 'check launchUrl in cucumber.js: it is the address of the notebook server.',
    });
  }
  await world.smartSettle();
}

/** The page-side test "the app's shell is there and its splash screen is gone". */
function shellReadyProbe() {
  const shell = document.querySelector('#main, .jp-LabShell, #main-panel');
  return Boolean(shell) && !document.querySelector('#jupyterlab-splash');
}

/** Waits for the app's shell after a login or a reload; false when the page length runs out. */
async function shellReady(world) {
  return pollPage(world.page, shellReadyProbe, null, waitBudget(world, 'page'));
}

/** Whether the browser holds a session of the app: the server's own "who am I" answers 200 with the browser's cookies. */
async function hasSession(world) {
  try {
    const answer = await sendRequest(world, { method: 'GET', url: appUrl(world, '/api/me'), session: true });
    return answer.status === 200;
  } catch (error) {
    return false;
  }
}

/** The account of a handle (webship-js's `resolveUser`), with its token: WEBSHIP_USER_<HANDLE>_TOKEN wins. */
function account(world, handle) {
  const user = resolveUser(world, handle);
  const env = process.env[`WEBSHIP_USER_${String(handle).toUpperCase().replace(/[^A-Z0-9]+/g, '_')}_TOKEN`];
  return Object.assign(user, env ? { token: env } : {});
}

/** The notebook shown now: the one visible notebook panel (the current tab of the lab, or the notebook page). */
async function notebook(world) {
  const panels = world.page.locator(MARK.notebook).filter({ visible: true });
  if (!(await shows(panels.first(), waitBudget(world, 'step')))) {
    const tabs = await visibleTexts(world.page.locator(MARK.dockTab).locator(MARK.tabLabel));
    throw fail(world, {
      message: 'No notebook is open.',
      found: tabs.length ? `the tabs: ${listed(tabs)}` : `the page "${await world.page.title()}"`,
      hint: 'Open one first: When I open "Welcome.ipynb" in the file browser',
    });
  }
  return oneVisible(panels);
}

/** The cells of the notebook shown now. */
async function cells(world) {
  return (await notebook(world)).locator(MARK.cell);
}

/**
 * The cell of a number (counted from 1) of the notebook shown now. Waits for the notebook to show that many cells;
 * fails with the number it has.
 */
async function cell(world, number) {
  const all = await cells(world);
  const index = Number(number) - 1;
  if (!(index >= 0) || !(await shows(all.nth(index), waitBudget(world, 'lookup'), 'attached'))) {
    throw fail(world, {
      message: `The notebook has no cell ${number}.`,
      found: `${await all.count()} cells`,
      hint: 'Cells are counted from 1, from the top of the notebook.',
    });
  }
  return all.nth(index);
}

/** The kind of a cell from its classes: "Code", "Markdown" or "Raw". */
function cellKind(className) {
  if (/\bjp-CodeCell\b/.test(className)) return 'Code';
  if (/\bjp-MarkdownCell\b/.test(className)) return 'Markdown';
  if (/\bjp-RawCell\b/.test(className)) return 'Raw';
  return 'unknown';
}

/** The page-side panel of the notebook shown now (a probe helper, inlined in each probe: probes run in the page). */

/**
 * The page-side test "the kernel of the notebook shown now is idle": the execution indicator of its toolbar says
 * idle. While a kernel starts it says starting, unknown or connecting; while it runs, busy.
 */
function kernelIdleProbe() {
  const panel = [...document.querySelectorAll('.jp-NotebookPanel')].find((p) => p.getClientRects().length && !p.classList.contains('lm-mod-hidden'));
  const indicator = panel && panel.querySelector('.jp-Notebook-ExecutionIndicator');
  return Boolean(indicator) && indicator.getAttribute('data-status') === 'idle';
}

/** The state of the kernel of the notebook shown now, read once ("idle", "busy", "starting", …), or "". */
async function kernelState(world) {
  return world.page.evaluate(() => {
    const panel = [...document.querySelectorAll('.jp-NotebookPanel')].find((p) => p.getClientRects().length && !p.classList.contains('lm-mod-hidden'));
    const indicator = panel && panel.querySelector('.jp-Notebook-ExecutionIndicator');
    return indicator ? indicator.getAttribute('data-status') || '' : '';
  }).catch(() => '');
}

/** Waits until the kernel of the notebook shown now is idle (started, and not running anything); fails with its state. */
async function kernelIdle(world) {
  await notebook(world);
  if (!(await pollPage(world.page, kernelIdleProbe, null, waitBudget(world, 'run')))) {
    const state = await kernelState(world);
    throw fail(world, {
      message: `The kernel of the notebook was not idle within ${Math.round(waitBudget(world, 'run') / 1000)} seconds.`,
      found: `the kernel is ${state ? `"${state}"` : 'not shown (no kernel)'}`,
      hint: 'A slow start or a long run needs a longer wait: set worldParameters.notebooks.runWait (seconds) in cucumber.js, or WEBSHIP_NOTEBOOK_RUN_WAIT. A notebook with no kernel needs one: choose it in the kernel menu of its toolbar.',
    });
  }
}

/** The prompts of the code cells of the notebook shown now, read once ("[ ]:", "[*]:", "[3]:"). */
async function prompts(world) {
  return world.page.evaluate(() => {
    const panel = [...document.querySelectorAll('.jp-NotebookPanel')].find((p) => p.getClientRects().length && !p.classList.contains('lm-mod-hidden'));
    return panel ? [...panel.querySelectorAll('.jp-Notebook-cell')].map((c) => {
      const p = c.querySelector('.jp-InputPrompt');
      return p ? p.innerText.replace(/\s+/g, '') : '';
    }) : [];
  }).catch(() => []);
}

/**
 * The page-side test "the notebook shown now finished running": no code cell waits or runs ("[*]:") and its kernel
 * is idle. With `cell` and `before`, that cell also shows a new run number ("[n]:" other than `before`).
 */
function runDoneProbe({ cell, before }) {
  const panel = [...document.querySelectorAll('.jp-NotebookPanel')].find((p) => p.getClientRects().length && !p.classList.contains('lm-mod-hidden'));
  if (!panel) return false;
  const all = [...panel.querySelectorAll('.jp-Notebook-cell')];
  const text = (c) => { const p = c.querySelector('.jp-InputPrompt'); return p ? p.innerText.replace(/\s+/g, '') : ''; };
  if (all.some((c) => text(c).includes('*'))) return false;
  const indicator = panel.querySelector('.jp-Notebook-ExecutionIndicator');
  if (indicator && indicator.getAttribute('data-status') !== 'idle') return false;
  if (cell !== null && cell !== undefined) {
    const target = all[cell];
    if (target && /\bjp-CodeCell\b/.test(target.className)) {
      const now = text(target);
      return /^\[\d+\]:$/.test(now) && now !== before;
    }
  }
  return true;
}

/**
 * After a run was asked for: the World's settle, then the notebook finished (see runDoneProbe). Fails, listing the
 * cells still waiting or running, when the run length runs out.
 */
async function runDone(world, cellIndex, before) {
  await world.smartSettle();
  const done = await pollPage(world.page, runDoneProbe, { cell: cellIndex === undefined ? null : cellIndex, before: before || '' }, waitBudget(world, 'run'));
  if (!done) {
    const now = await prompts(world);
    const running = now.map((p, i) => (p.includes('*') ? i + 1 : 0)).filter(Boolean);
    throw fail(world, {
      message: `The notebook did not finish its run within ${Math.round(waitBudget(world, 'run') / 1000)} seconds.`,
      found: running.length ? `cells still waiting or running: ${running.join(', ')}; the kernel is "${await kernelState(world)}"`
        : `the kernel is "${await kernelState(world)}"${cellIndex !== undefined && cellIndex !== null ? `; cell ${cellIndex + 1} shows "${now[cellIndex] || ''}"` : ''}`,
      hint: 'A long run needs a longer wait: set worldParameters.notebooks.runWait (seconds) in cucumber.js, or WEBSHIP_NOTEBOOK_RUN_WAIT. A cell that waits for input never ends: interrupt it: When I interrupt the kernel',
    });
  }
}

/** The output text of a cell, read once (all its outputs, white space collapsed). */
async function outputText(cellLoc) {
  return clean((await cellLoc.locator(MARK.output).allInnerTexts().catch(() => [])).join(' '));
}

/**
 * A button of the toolbar of the notebook shown now, by the start of its title ("Run this cell" for "Run this cell
 * and advance (Shift+Enter)"), or by its whole title when `exact`.
 */
async function toolbarButton(world, title, exact = false) {
  const panel = await notebook(world);
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return panel.locator('.jp-Toolbar').first().getByRole('button', { name: new RegExp(`^${escaped}${exact ? '$' : ''}`) });
}

/** Selects a cell the way a person does: a click on its prompt area (left of the code), which selects it without editing. */
async function selectCell(world, cellLoc, number) {
  const target = cellLoc.locator('.jp-InputArea-prompt, .jp-InputPrompt').first();
  await clickLocator(world.page, target, `cell ${number}`, { world, hint: 'Is a dialog or a menu over the notebook?' });
  try {
    await cellLoc.and(world.page.locator('.jp-mod-selected, .jp-mod-active')).first().waitFor({ state: 'attached', timeout: waitBudget(world, 'lookup') });
  } catch (error) {
    if (!isTimeout(error)) throw error;
    throw fail(world, { message: `Cell ${number} could not be selected.`, hint: 'Is a dialog or a menu over the notebook?' });
  }
}

/** The modal dialog of the app shown now (a `<dialog>` with aria-modal), or null within the lookup length. */
function dialog(world) {
  return world.page.getByRole('dialog').filter({ visible: true });
}

/**
 * Presses a button of the app's dialog by its whole label ("Restart", "Delete", "Shut Down All"), then waits for the
 * dialog to close. Fails with the dialog's text and buttons.
 */
async function answerDialog(world, label) {
  const box = dialog(world);
  if (!(await shows(box.first(), waitBudget(world, 'step')))) {
    throw fail(world, { message: `No dialog asked to "${label}".`, hint: 'The app asks only for some actions; check the step before.' });
  }
  const open = await oneVisible(box);
  const button = open.locator('button').filter({ hasText: whole(label) });
  if (!(await shows(button.first(), waitBudget(world, 'lookup')))) {
    throw fail(world, {
      message: `The dialog has no button "${label}".`,
      found: `the dialog says "${clean(await open.innerText().catch(() => ''))}"; its buttons: ${listed(await visibleTexts(open.locator('button')))}`,
      hint: 'A button label matches whole, letter case counts.',
    });
  }
  await clickLocator(world.page, button, label, { world });
  if (!(await shows(open, waitBudget(world, 'step'), 'detached'))) {
    throw fail(world, { message: `The dialog stayed open after "${label}".`, found: clean(await open.innerText().catch(() => '')), hint: 'The dialog may need a value first, such as a name.' });
  }
  await world.smartSettle();
}

/**
 * Chooses an item of a menu bar menu ("Run" then "Run All Cells"), or of a sub-menu with " > " ("New > Notebook").
 * Labels match whole; a miss lists the menus or the items offered.
 */
async function chooseFromMenu(world, menuName, itemPath) {
  const bar = world.page.locator(MARK.menubar).filter({ visible: true }).first();
  const top = bar.getByRole('menuitem').filter({ hasText: whole(menuName) });
  if (!(await shows(top.first(), waitBudget(world, 'lookup')))) {
    throw fail(world, {
      message: `There is no "${menuName}" menu.`,
      found: `the menus: ${listed(await visibleTexts(bar.getByRole('menuitem')))}`,
      hint: 'A menu name matches whole, letter case counts.',
    });
  }
  await clickLocator(world.page, top, `the ${menuName} menu`, { world });
  const parts = itemPath.split(/\s+>\s+/);
  for (let i = 0; i < parts.length; i += 1) {
    const open = world.page.locator(MARK.menu).filter({ visible: true }).last();
    await shows(open, waitBudget(world, 'lookup'));
    const item = open.locator(MARK.menuItem).filter({ has: world.page.locator(MARK.menuLabel).filter({ hasText: whole(parts[i]) }) });
    if (!(await shows(item.first(), waitBudget(world, 'lookup')))) {
      const offered = await visibleTexts(open.locator(MARK.menuLabel));
      await world.page.keyboard.press('Escape');
      throw fail(world, {
        message: `The "${[menuName, ...parts.slice(0, i)].join(' > ')}" menu has no item "${parts[i]}".`,
        found: `the items: ${listed(offered)}`,
        hint: 'An item matches whole, without its "…" or its shortcut keys; some items show only when a notebook is open.',
      });
    }
    if (i < parts.length - 1) {
      await act(world, 'open the sub-menu', parts[i], undefined, (timeout) => item.first().hover({ timeout }));
    } else {
      const disabled = await item.first().evaluate((el) => el.classList.contains('lm-mod-disabled') || el.getAttribute('aria-disabled') === 'true').catch(() => false);
      if (disabled) {
        await world.page.keyboard.press('Escape');
        throw fail(world, { message: `The item "${parts[i]}" of the "${menuName}" menu is turned off.`, hint: 'It needs something first, such as an open notebook or a selected cell.' });
      }
      await clickLocator(world.page, item, parts[i], { world });
    }
  }
  await world.smartSettle();
}

/**
 * Waits until the file browser has listed its folder: its list is in the page and the app has no request in flight
 * (the World's settle). A folder that is listed but not read yet looks empty, so a "should not list" check waits for
 * this first.
 */
async function listingReady(world) {
  const list = world.page.locator('.jp-DirListing-content').filter({ visible: true });
  if (!(await shows(list.first(), waitBudget(world, 'page'), 'attached'))) {
    throw fail(world, {
      message: 'The file browser is not shown.',
      found: `the page "${await world.page.title()}"`,
      hint: 'Open it first: When I open the "File Browser" side panel',
    });
  }
  await world.smartSettle();
}

/** The file browser's items (the visible listing: the lab's side panel, or the files page of the Notebook pages). */
function fileItems(world) {
  return world.page.locator(MARK.fileItem).filter({ visible: true });
}

/** A file or folder of the file browser by its whole name, or a failure that lists what the folder holds. */
async function fileItem(world, name) {
  await listingReady(world);
  const items = fileItems(world);
  const wanted = items.filter({ has: world.page.locator(MARK.fileName).filter({ hasText: whole(name) }) });
  if (!(await shows(wanted.first(), waitBudget(world, 'step')))) {
    throw fail(world, {
      message: `The file browser lists no "${name}".`,
      found: `the folder holds: ${listed(await fileNames(world))}`,
      hint: 'A name matches whole, with its extension. Is it in another folder? Open it first: When I open "<folder>" in the file browser',
    });
  }
  return oneVisible(wanted);
}

/** The names the file browser lists now. */
async function fileNames(world) {
  return visibleTexts(world.page.locator(MARK.fileItem).locator(MARK.fileName));
}

/** Right-clicks a file and chooses an item of its menu ("Rename", "Delete"). */
async function fileMenu(world, name, label) {
  const item = await fileItem(world, name);
  await act(world, 'open the menu of', name, 'Is a dialog over the file browser?', (timeout) => item.locator(MARK.fileName).click({ button: 'right', timeout }));
  const open = world.page.locator(MARK.menu).filter({ visible: true }).last();
  const entry = open.locator(MARK.menuItem).filter({ has: world.page.locator(MARK.menuLabel).filter({ hasText: whole(label) }) });
  if (!(await shows(entry.first(), waitBudget(world, 'lookup')))) {
    const offered = await visibleTexts(open.locator(MARK.menuLabel));
    await world.page.keyboard.press('Escape');
    throw fail(world, { message: `The menu of "${name}" has no "${label}".`, found: `the items: ${listed(offered)}`, hint: 'An item matches whole, without its "…" or its shortcut keys.' });
  }
  await clickLocator(world.page, entry, label, { world });
}

/** Writes a name into the file browser's name box (a new folder, a rename) and leaves it with Enter. */
async function nameBox(world, value) {
  const box = world.page.locator(MARK.fileEditor).filter({ visible: true });
  if (!(await shows(box.first(), waitBudget(world, 'lookup')))) {
    throw fail(world, { message: 'The file browser shows no box for the name.', hint: 'Is the file open, or read-only?' });
  }
  await fillLocator(world.page, box.first(), value, 'the name');
  await act(world, 'confirm the name', value, undefined, (timeout) => box.first().press('Enter', { timeout }));
}

module.exports = {
  MARK,
  PACK_ASSETS,
  waitBudget,
  clickLocator,
  fail,
  act,
  clean,
  listed,
  whole,
  visibleTexts,
  shows,
  appUrl,
  openApp,
  shellReady,
  hasSession,
  account,
  notebook,
  cells,
  cell,
  cellKind,
  kernelIdle,
  kernelState,
  prompts,
  runDone,
  outputText,
  toolbarButton,
  selectCell,
  dialog,
  answerDialog,
  chooseFromMenu,
  listingReady,
  fileItems,
  fileItem,
  fileNames,
  fileMenu,
  nameBox,
  // webship-js's own, re-exported for the step files and for a project's own steps.
  failure,
  humanize,
  isTimeout,
  pollPage,
  oneVisible,
  gotoUrl,
  resolveUrl,
  fillLocator,
  ifShown,
  sendRequest,
  resolveAssetFile,
};
