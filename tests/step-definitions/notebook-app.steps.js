'use strict';

// The frame of the notebook app: opening it, the menu bar, the side panels,
// the tabs of the main area and the launcher.
//
// The menu bar's menus are menu items (role menuitem); a menu opens as a list
// of menu items, each with its label and its shortcut keys. The side panels
// (file browser, running kernels, table of contents, …) open from the tabs of
// the side bars, named by their titles. The main area holds the open documents
// as tabs; a tab with changes not saved is marked dirty. The launcher shows a
// card per kind of document or kernel, in sections ("Notebook", "Console",
// "Other").

const { Then, When } = require('@cucumber/cucumber');
const h = require('./notebook-helpers');

/**
 * Open the app at its start (a fresh layout: no tab a run before left open), or at a path of the server
 * ("/lab/tree/Welcome.ipynb", or a notebook page "/notebooks/Welcome.ipynb"), and wait for its shell.
 *
 * Example #1: When I open the notebook app
 * Example #2: Given I open the notebook app at "/lab/tree/Welcome.ipynb"
 * Example #3: And we open the notebook app
 * Example #4: When I open the notebook app at "/notebooks/Sales.ipynb"
 * Example #5: When open the notebook app at "/tree"
 */
When(/^(?:I |we )*open the notebook app(?: at "([^"]*)")?$/, async function (where) {
  await h.openApp(this, where || '/lab?reset');
  if (where && /\.ipynb\b/.test(where)) await h.notebook(this);
});

/**
 * Choose an item of a menu of the menu bar; " > " goes through a sub-menu. Labels match whole, without "…" or the
 * shortcut keys.
 *
 * Example #1: When I choose "Run All Cells" from the "Run" menu
 * Example #2: And I choose "New > Notebook" from the "File" menu
 * Example #3: When we choose "Restart Kernel and Run All Cells…" from the "Kernel" menu
 * Example #4: When I choose "Save Notebook" from the "File" menu
 * Example #5: And choose "Close All Tabs" from the "File" menu
 */
When(/^(?:I |we )*choose "([^"]*)" from the "([^"]*)" menu$/, async function (item, menu) {
  await h.chooseFromMenu(this, menu, item);
});

/** The tab of a side panel by the start of its title ("File Browser", "Running Terminals and Kernels"). */
async function sideTab(world, name) {
  const tabs = world.page.locator(h.MARK.sideTab).filter({ visible: true });
  // The title of a tab is its name and its shortcut keys: "File Browser (Ctrl+Shift+F)".
  const titles = async () => tabs.evaluateAll((els) => els.map((e) => (e.getAttribute('title') || '').replace(/\s*\(.*\)\s*$/, '').trim()));
  if (!(await h.shows(tabs.first(), h.waitBudget(world, 'lookup')))) {
    throw h.fail(world, { message: 'The app shows no side bar.', hint: 'Open the app first: When I open the notebook app' });
  }
  const names = await titles();
  const index = names.findIndex((title) => title === name || title.startsWith(name));
  if (index < 0) {
    throw h.fail(world, {
      message: `There is no side panel "${name}".`,
      found: `the side panels: ${h.listed(names)}`,
      hint: 'A panel is named by the start of the title of its tab, letter case counts.',
    });
  }
  return tabs.nth(index);
}

/**
 * Open a side panel by the title of its tab. A panel already open is left open.
 *
 * Example #1: When I open the "File Browser" side panel
 * Example #2: And I open the "Running Terminals and Kernels" side panel
 * Example #3: When we open the "Table of Contents" side panel
 * Example #4: When I open the "Property Inspector" side panel
 * Example #5: And open the "File Browser" side panel
 */
When(/^(?:I |we )*open the "([^"]*)" side panel$/, async function (name) {
  const tab = await sideTab(this, name);
  if ((await tab.getAttribute('aria-selected')) !== 'true') {
    await h.clickLocator(this.page, tab, `the ${name} side panel`, { world: this });
  }
  try {
    await tab.and(this.page.locator('[aria-selected="true"]')).waitFor({ state: 'attached', timeout: h.waitBudget(this, 'lookup') });
  } catch (error) {
    if (!h.isTimeout(error)) throw error;
    throw h.fail(this, { message: `The "${name}" side panel did not open.`, hint: 'Is a dialog over the app? Answer it first: When I click "<button>" in the modal' });
  }
  await this.smartSettle();
});

/**
 * A side panel is the one shown in its side bar, or not (waited for, web-first).
 *
 * Example #1: Then the "File Browser" side panel should be open
 * Example #2: And the "Table of Contents" side panel should not be open
 * Example #3: Then the "Running Terminals and Kernels" side panel should be open
 * Example #4: Then the "Property Inspector" side panel should not be open
 * Example #5: And the "File Browser" side panel should be open
 */
Then(/^the "([^"]*)" side panel should( not)? be open$/, async function (name, not) {
  const tab = await sideTab(this, name);
  const wanted = not ? ':not([aria-selected="true"])' : '[aria-selected="true"]';
  if (!(await h.shows(tab.and(this.page.locator(`[role="tab"]${wanted}`)), h.waitBudget(this, 'step'), 'attached'))) {
    throw h.fail(this, {
      message: `Expected the "${name}" side panel ${not ? 'not ' : ''}to be open.`,
      hint: `When I open the "${name}" side panel`,
    });
  }
});

/** The tabs of the main area: their labels, and the tab of a label. */
function dockTabs(world) {
  return world.page.locator(h.MARK.dockTab).filter({ visible: true });
}

async function dockTab(world, label) {
  const tabs = dockTabs(world);
  const wanted = tabs.filter({ has: world.page.locator(h.MARK.tabLabel).filter({ hasText: h.whole(label) }) });
  if (!(await h.shows(wanted.first(), h.waitBudget(world, 'step')))) {
    throw h.fail(world, {
      message: `No tab "${label}" is open.`,
      found: `the tabs: ${h.listed(await h.visibleTexts(tabs.locator(h.MARK.tabLabel)))}`,
      hint: 'A tab is named by the name of its document, with its extension. Open it first: When I open "<name>" in the file browser',
    });
  }
  return h.oneVisible(wanted);
}

/**
 * A tab of the main area is open, or not (waited for: it may close after a dialog).
 *
 * Example #1: Then the "Welcome.ipynb" tab should be open
 * Example #2: And the "Untitled.ipynb" tab should not be open
 * Example #3: Then the "Launcher" tab should be open
 * Example #4: Then the "Sales.ipynb" tab should not be open
 * Example #5: And the "README.md" tab should be open
 */
Then(/^the "([^"]*)" tab should( not)? be open$/, async function (label, not) {
  const wanted = dockTabs(this).filter({ has: this.page.locator(h.MARK.tabLabel).filter({ hasText: h.whole(label) }) });
  if (!(await h.shows(wanted.first(), h.waitBudget(this, 'step'), not ? 'detached' : 'visible'))) {
    throw h.fail(this, {
      message: `Expected the "${label}" tab ${not ? 'not ' : ''}to be open.`,
      found: `the tabs: ${h.listed(await h.visibleTexts(dockTabs(this).locator(h.MARK.tabLabel)))}`,
      hint: not ? `When I close the "${label}" tab` : `When I open "${label}" in the file browser`,
    });
  }
});

/**
 * Bring a tab of the main area to the front.
 *
 * Example #1: When I switch to the "Welcome.ipynb" tab
 * Example #2: And I switch to the "Launcher" tab
 * Example #3: When we switch to the "Sales.ipynb" tab
 * Example #4: When I switch to the "README.md" tab
 * Example #5: And switch to the "Errors.ipynb" tab
 */
When(/^(?:I |we )*switch to the "([^"]*)" tab$/, async function (label) {
  const tab = await dockTab(this, label);
  await h.clickLocator(this.page, tab.locator(h.MARK.tabLabel), `the tab ${label}`, { world: this });
  if (!(await h.shows(tab.and(this.page.locator('.lm-mod-current')), h.waitBudget(this, 'lookup'), 'attached'))) {
    throw h.fail(this, { message: `The "${label}" tab did not come to the front.`, hint: 'Is a dialog over the app? Answer it first: When I click "<button>" in the modal' });
  }
  await this.smartSettle();
});

/**
 * Close a tab of the main area with its close button. A document with changes not saved asks first; answer the
 * dialog with the modal steps (When I click "Discard" in the modal).
 *
 * Example #1: When I close the "Welcome.ipynb" tab
 * Example #2: And I close the "Launcher" tab
 * Example #3: When we close the "Untitled.ipynb" tab
 * Example #4: When I close the "README.md" tab
 * Example #5: And close the "Sales.ipynb" tab
 */
When(/^(?:I |we )*close the "([^"]*)" tab$/, async function (label) {
  const tab = await dockTab(this, label);
  await h.act(this, 'point at the tab', label, undefined, (timeout) => tab.hover({ timeout }));
  await h.clickLocator(this.page, tab.locator('.lm-TabBar-tabCloseIcon'), `the close button of ${label}`, { world: this });
  await this.smartSettle();
});

/**
 * Close a tab of the main area and leave its changes not saved: when the app asks "Save your work", the step answers
 * "Discard". A document with no changes closes at once.
 *
 * Example #1: When I close the "Welcome.ipynb" tab without saving
 * Example #2: And I close the "Sales.ipynb" tab without saving
 * Example #3: When we close the "Errors.ipynb" tab without saving
 * Example #4: When I close the "README.md" tab without saving
 * Example #5: And close the "Welcome.ipynb" tab without saving
 */
When(/^(?:I |we )*close the "([^"]*)" tab without saving$/, async function (label) {
  const tab = await dockTab(this, label);
  await h.act(this, 'point at the tab', label, undefined, (timeout) => tab.hover({ timeout }));
  await h.clickLocator(this.page, tab.locator('.lm-TabBar-tabCloseIcon'), `the close button of ${label}`, { world: this });
  const discard = h.dialog(this).locator('button').filter({ hasText: h.whole('Discard') });
  if (await h.ifShown(discard, this)) await h.answerDialog(this, 'Discard');
  const gone = dockTabs(this).filter({ has: this.page.locator(h.MARK.tabLabel).filter({ hasText: h.whole(label) }) });
  if (!(await h.shows(gone.first(), h.waitBudget(this, 'step'), 'detached'))) {
    throw h.fail(this, { message: `The "${label}" tab did not close.`, found: h.clean(await h.dialog(this).first().innerText().catch(() => 'no dialog')), hint: 'Answer the dialog it shows: When I click "<button>" in the modal' });
  }
  await this.smartSettle();
});

/**
 * A tab of the main area shows changes not saved, or not.
 *
 * Example #1: Then the "Untitled.ipynb" tab should have unsaved changes
 * Example #2: And the "Welcome.ipynb" tab should not have unsaved changes
 * Example #3: Then the "Sales.ipynb" tab should have unsaved changes
 * Example #4: Then the "Untitled.ipynb" tab should not have unsaved changes
 * Example #5: And the "README.md" tab should not have unsaved changes
 */
Then(/^the "([^"]*)" tab should( not)? have unsaved changes$/, async function (label, not) {
  const tab = await dockTab(this, label);
  const wanted = not ? ':not(.jp-mod-dirty)' : '.jp-mod-dirty';
  if (!(await h.shows(tab.and(this.page.locator(`.lm-TabBar-tab${wanted}`)), h.waitBudget(this, 'step'), 'attached'))) {
    throw h.fail(this, {
      message: `Expected the "${label}" tab ${not ? 'not ' : ''}to have unsaved changes.`,
      hint: not ? 'Save it first: When I save the notebook' : 'Change it first.',
    });
  }
});

/**
 * Start something from the launcher: a card of a section ("Python 3 (ipykernel)" in "Notebook" makes a new notebook
 * with that kernel). Opens a launcher first when none is shown.
 *
 * Example #1: When I start "Python 3 (ipykernel)" from the "Notebook" section of the launcher
 * Example #2: And I start "Text File" from the "Other" section of the launcher
 * Example #3: When we start "Python 3 (ipykernel)" from the "Console" section of the launcher
 * Example #4: When I start "Markdown File" from the "Other" section of the launcher
 * Example #5: And start "Python File" from the "Other" section of the launcher
 */
When(/^(?:I |we )*start "([^"]*)" from the "([^"]*)" section of the launcher$/, async function (card, section) {
  const sections = this.page.locator(h.MARK.launcherSection).filter({ visible: true });
  if (!(await h.shows(sections.first(), h.waitBudget(this, 'lookup')))) {
    await h.chooseFromMenu(this, 'File', 'New Launcher');
  }
  const wantedSection = sections.filter({ has: this.page.locator('.jp-Launcher-sectionTitle').filter({ hasText: h.whole(section) }) });
  if (!(await h.shows(wantedSection.first(), h.waitBudget(this, 'step')))) {
    throw h.fail(this, {
      message: `The launcher has no section "${section}".`,
      found: `the sections: ${h.listed(await h.visibleTexts(sections.locator('.jp-Launcher-sectionTitle')))}`,
      hint: 'A section matches whole, letter case counts; its cards come from the kernels and the kinds of file the server knows.',
    });
  }
  const box = await h.oneVisible(wantedSection);
  const cards = box.locator(h.MARK.launcherCard).filter({ has: this.page.locator('.jp-LauncherCard-label').filter({ hasText: h.whole(card) }) });
  if (!(await h.shows(cards.first(), h.waitBudget(this, 'lookup')))) {
    throw h.fail(this, {
      message: `The "${section}" section of the launcher has no "${card}".`,
      found: `its cards: ${h.listed(await h.visibleTexts(box.locator('.jp-LauncherCard-label')))}`,
      hint: 'A card matches whole, letter case counts: a kernel is named as the launcher shows it.',
    });
  }
  await h.clickLocator(this.page, cards, card, { world: this });
  await this.smartSettle();
});
