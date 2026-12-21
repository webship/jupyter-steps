'use strict';

// The file browser: the files and folders of the server, as the lab's side
// panel lists them (and the files page of the Notebook pages).
//
// Each file or folder is a row with its name; a double click opens it (a
// folder opens in the browser, a document in a tab). Its menu (a right click)
// renames, deletes, duplicates and downloads it. The toolbar makes a new
// folder and uploads files. The path of the folder shown is the bread crumbs
// above the list.

const { Then, When } = require('@cucumber/cucumber');
const h = require('./notebook-helpers');

/** Waits until the file browser lists a name, or no longer does; false when the step length runs out. */
async function listedSoon(world, name, wanted) {
  await h.listingReady(world);
  const item = h.fileItems(world).filter({ has: world.page.locator(h.MARK.fileName).filter({ hasText: h.whole(name) }) });
  return h.shows(item.first(), h.waitBudget(world, 'step'), wanted ? 'visible' : 'detached');
}

/** The toolbar button of the file browser by its label ("New Folder", "Upload Files"). */
async function toolbarButton(world, label) {
  const bar = world.page.locator('.jp-FileBrowser-toolbar, .jp-FileBrowser .jp-Toolbar').filter({ visible: true }).first();
  const button = bar.getByRole('button', { name: label, exact: true });
  if (!(await h.shows(button.first(), h.waitBudget(world, 'lookup')))) {
    throw h.fail(world, {
      message: `The file browser has no "${label}" button.`,
      hint: 'Open the file browser first: When I open the "File Browser" side panel',
    });
  }
  return button;
}

/**
 * The file browser lists a file or folder in the folder it shows, or not (waited for, web-first).
 *
 * Example #1: Then the file browser should list "Welcome.ipynb"
 * Example #2: And the file browser should not list "Untitled.ipynb"
 * Example #3: Then the file browser should list "data"
 * Example #4: Then the file browser should list "sales.csv"
 * Example #5: And the file browser should not list "reports"
 */
Then(/^the file browser should( not)? list "([^"]*)"$/, async function (not, name) {
  if (!(await listedSoon(this, name, !not))) {
    throw h.fail(this, {
      message: `Expected the file browser ${not ? 'not ' : ''}to list "${name}".`,
      found: `the folder holds: ${h.listed(await h.fileNames(this))}`,
      hint: not ? `Delete it first: When I delete "${name}" in the file browser` : 'A name matches whole, with its extension. Is it in another folder?',
    });
  }
});

/**
 * Open a file or folder of the file browser with a double click, as a person does: a folder shows its files, a
 * document opens in a tab of the main area (a notebook once its cells show).
 *
 * Example #1: When I open "Welcome.ipynb" in the file browser
 * Example #2: And I open "data" in the file browser
 * Example #3: When we open "Sales.ipynb" in the file browser
 * Example #4: When I open "README.md" in the file browser
 * Example #5: And open "sales.csv" in the file browser
 */
When(/^(?:I |we )*open "([^"]*)" in the file browser$/, async function (name) {
  const item = await h.fileItem(this, name);
  const folder = (await item.getAttribute('data-isdir')) === 'true';
  await h.act(this, 'open', name, 'Is a dialog over the file browser?', (timeout) => item.locator(h.MARK.fileName).dblclick({ timeout }));
  await this.smartSettle();
  if (folder) {
    const crumb = this.page.locator(h.MARK.crumbs).filter({ visible: true }).first();
    if (!(await h.shows(crumb.filter({ hasText: name }), h.waitBudget(this, 'step')))) {
      throw h.fail(this, { message: `The folder "${name}" did not open.`, found: `the path: "${h.clean(await crumb.innerText().catch(() => ''))}"`, hint: 'Is it a folder? A file opens in a tab.' });
    }
  } else if (/\.ipynb$/i.test(name)) {
    await h.notebook(this);
    await h.shows((await h.cells(this)).first(), h.waitBudget(this, 'page'));
  }
});

/**
 * The file browser shows a folder: the last part of its path ("data"), or "/" for the top folder.
 *
 * Example #1: Then the file browser should show the folder "data"
 * Example #2: And the file browser should show the folder "/"
 * Example #3: Then the file browser should show the folder "reports"
 * Example #4: Then the file browser should show the folder "data"
 * Example #5: And the file browser should show the folder "/"
 */
Then(/^the file browser should show the folder "([^"]*)"$/, async function (folder) {
  const crumbs = this.page.locator(h.MARK.crumbs).filter({ visible: true }).first();
  const read = async () => crumbs.evaluate((el) => {
    const parts = [...el.querySelectorAll('.jp-BreadCrumbs-item')].map((p) => p.textContent.trim()).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : '/';
  }).catch(() => '');
  const wanted = folder.replace(/^\/+|\/+$/g, '') || '/';
  const ok = await h.pollPage(this.page, (args) => {
    const el = document.querySelector('.jp-BreadCrumbs');
    if (!el) return false;
    const parts = [...el.querySelectorAll('.jp-BreadCrumbs-item')].map((p) => p.textContent.trim()).filter(Boolean);
    return (parts.length ? parts[parts.length - 1] : '/') === args.wanted;
  }, { wanted }, h.waitBudget(this, 'step'));
  if (!ok) {
    throw h.fail(this, {
      message: `The file browser does not show the folder "${folder}".`,
      found: `it shows "${await read()}"`,
      hint: 'Open the folder first: When I open "<folder>" in the file browser, or go to the top: When I go to the top folder in the file browser',
    });
  }
});

/**
 * Go back to the top folder of the server with the house of the bread crumbs.
 *
 * Example #1: When I go to the top folder in the file browser
 * Example #2: And we go to the top folder in the file browser
 * Example #3: When go to the top folder in the file browser
 * Example #4: Then I go to the top folder in the file browser
 * Example #5: Given I go to the top folder in the file browser
 */
When(/^(?:I |we )*go to the top folder in the file browser$/, async function () {
  const home = this.page.locator(`${h.MARK.crumbs} .jp-BreadCrumbs-home`).filter({ visible: true });
  await h.clickLocator(this.page, home, 'the top folder', { world: this, hint: 'Open the file browser first: When I open the "File Browser" side panel' });
  await this.smartSettle();
});

/**
 * Make a new folder in the folder shown, with the toolbar's "New Folder", and name it.
 *
 * Example #1: When I make the folder "reports" in the file browser
 * Example #2: And I make the folder "drafts" in the file browser
 * Example #3: When we make the folder "archive" in the file browser
 * Example #4: When I make the folder "reports 2026" in the file browser
 * Example #5: And make the folder "tmp" in the file browser
 */
When(/^(?:I |we )*make the folder "([^"]*)" in the file browser$/, async function (name) {
  await h.clickLocator(this.page, await toolbarButton(this, 'New Folder'), 'New Folder', { world: this });
  await h.nameBox(this, name);
  await this.smartSettle();
  if (!(await listedSoon(this, name, true))) {
    throw h.fail(this, { message: `The folder "${name}" was not made.`, found: `the folder holds: ${h.listed(await h.fileNames(this))}`, hint: 'Is there a file of that name already?' });
  }
});

/**
 * Rename a file or folder through its menu ("Rename"), and wait for the new name.
 *
 * Example #1: When I rename "Untitled.ipynb" to "Prices.ipynb" in the file browser
 * Example #2: And I rename "reports" to "archive" in the file browser
 * Example #3: When we rename "notes.txt" to "notes-old.txt" in the file browser
 * Example #4: When I rename "Prices.ipynb" to "Untitled.ipynb" in the file browser
 * Example #5: And rename "archive" to "reports" in the file browser
 */
When(/^(?:I |we )*rename "([^"]*)" to "([^"]*)" in the file browser$/, async function (from, to) {
  await h.fileMenu(this, from, 'Rename');
  await h.nameBox(this, to);
  await this.smartSettle();
  if (!(await listedSoon(this, to, true))) {
    throw h.fail(this, {
      message: `"${from}" was not renamed to "${to}".`,
      found: `the folder holds: ${h.listed(await h.fileNames(this))}`,
      hint: 'Is there a file of that name already, or is the file open?',
    });
  }
});

/**
 * Delete a file or folder through its menu, confirm the app's dialog, and wait until it is gone.
 *
 * Example #1: When I delete "Untitled.ipynb" in the file browser
 * Example #2: And I delete "reports" in the file browser
 * Example #3: When we delete "notes.txt" in the file browser
 * Example #4: When I delete "Prices.ipynb" in the file browser
 * Example #5: And delete "archive" in the file browser
 */
When(/^(?:I |we )*delete "([^"]*)" in the file browser$/, async function (name) {
  await h.fileMenu(this, name, 'Delete');
  await h.answerDialog(this, 'Delete');
  if (!(await listedSoon(this, name, false))) {
    throw h.fail(this, { message: `"${name}" was not deleted.`, hint: 'A folder that is not empty cannot be deleted; delete its files first.' });
  }
});

/**
 * Upload a file of the project's tests/assets/ (or of this pack) into the folder shown, through the toolbar's
 * "Upload Files", and wait until it is listed.
 *
 * Example #1: When I upload "notes.txt" in the file browser
 * Example #2: And I upload "prices.csv" in the file browser
 * Example #3: When we upload "notes.txt" in the file browser
 * Example #4: When I upload "prices.csv" in the file browser
 * Example #5: And upload "notes.txt" in the file browser
 */
When(/^(?:I |we )*upload "([^"]*)" in the file browser$/, async function (name) {
  let file;
  try {
    file = h.resolveAssetFile(this, name);
  } catch (error) {
    file = require('path').join(h.PACK_ASSETS, name);
    if (!require('fs').existsSync(file)) throw error;
  }
  const button = await toolbarButton(this, 'Upload Files');
  await h.act(this, 'upload', name, 'Is a dialog over the file browser?', async (timeout) => {
    const [chooser] = await Promise.all([
      this.page.waitForEvent('filechooser', { timeout }),
      (await h.oneVisible(button)).click({ timeout }),
    ]);
    await chooser.setFiles(file);
  });
  await this.smartSettle();
  const base = require('path').basename(file);
  if (!(await listedSoon(this, base, true))) {
    throw h.fail(this, { message: `"${base}" was not uploaded.`, found: `the folder holds: ${h.listed(await h.fileNames(this))}`, hint: 'A file of that name asks before it is replaced: answer with When I click "Overwrite" in the modal' });
  }
});
