'use strict';

// The cells of the notebook shown now: how many, their kind, their code, their
// runs and their outputs. Cells are counted from 1, from the top.
//
// A run is asked for with the notebook's toolbar or the Run menu, as a person
// does; the step then waits for the app's own signals: the kernel is idle, no
// cell shows "[*]:" (waiting or running), and the cell that ran shows its new
// run number "[n]:". Code goes into a cell's editor as a person pastes it:
// the editor gets the text as given, line breaks and indents included.

const { Then, When } = require('@cucumber/cucumber');
const h = require('./notebook-helpers');

/**
 * The notebook shown now has a number of cells (waited for: cells are added and deleted a moment after the action).
 *
 * Example #1: Then the notebook should have 4 cells
 * Example #2: And the notebook should have 5 cells
 * Example #3: Then the notebook should have 1 cell
 * Example #4: Then the notebook should have 3 cells
 * Example #5: And the notebook should have 4 cells
 */
Then(/^the notebook should have (\d+) cells?$/, async function (count) {
  const wanted = Number(count);
  const all = await h.cells(this);
  const ok = await h.pollPage(this.page, (n) => {
    const panel = [...document.querySelectorAll('.jp-NotebookPanel')].find((p) => p.getClientRects().length && !p.classList.contains('lm-mod-hidden'));
    return Boolean(panel) && panel.querySelectorAll('.jp-Notebook-cell').length === n;
  }, wanted, h.waitBudget(this, 'step'));
  if (!ok) {
    throw h.fail(this, { message: `Expected the notebook to have ${wanted} cells.`, found: `${await all.count()} cells`, hint: 'Cells are counted from the top; a run of the last cell with "Run this cell and advance" adds one below it.' });
  }
});

/**
 * A cell is of a kind: "Code", "Markdown" or "Raw".
 *
 * Example #1: Then cell 1 should be a "Markdown" cell
 * Example #2: And cell 2 should be a "Code" cell
 * Example #3: Then cell 3 should be a "Raw" cell
 * Example #4: Then cell 4 should be a "Markdown" cell
 * Example #5: And cell 1 should be a "Code" cell
 */
Then(/^cell (\d+) should be an? "(Code|Markdown|Raw)" cell$/, async function (number, kind) {
  const target = await h.cell(this, number);
  const ok = await h.shows(target.and(this.page.locator(`.jp-${kind}Cell`)), h.waitBudget(this, 'step'), 'attached');
  if (!ok) {
    throw h.fail(this, {
      message: `Cell ${number} is not a "${kind}" cell.`,
      found: `a "${h.cellKind(await target.getAttribute('class').catch(() => ''))}" cell`,
      hint: `When I change cell ${number} to "${kind}"`,
    });
  }
});

/**
 * Change the kind of a cell with the cell-type list of the notebook's toolbar.
 *
 * Example #1: When I change cell 2 to "Markdown"
 * Example #2: And I change cell 3 to "Code"
 * Example #3: When we change cell 1 to "Raw"
 * Example #4: When I change cell 4 to "Code"
 * Example #5: And change cell 2 to "Code"
 */
When(/^(?:I |we )*change cell (\d+) to "(Code|Markdown|Raw)"$/, async function (number, kind) {
  const target = await h.cell(this, number);
  await h.selectCell(this, target, number);
  const panel = await h.notebook(this);
  const list = panel.locator('.jp-Toolbar select, .jp-Toolbar [role="combobox"]').filter({ visible: true }).first();
  await h.act(this, 'choose the cell type', kind, 'The cell-type list is in the notebook\'s toolbar.', (timeout) => list.selectOption({ label: kind }, { timeout }));
  await this.smartSettle();
  if (!(await h.shows((await h.cell(this, number)).and(this.page.locator(`.jp-${kind}Cell`)), h.waitBudget(this, 'step'), 'attached'))) {
    throw h.fail(this, { message: `Cell ${number} did not become a "${kind}" cell.`, hint: 'Is the notebook read-only?' });
  }
});

/** Puts code into the editor of a cell, as given (line breaks and indents kept). */
async function typeInto(world, number, text) {
  const target = await h.cell(world, number);
  const editor = target.locator(h.MARK.editor).first();
  if (!(await h.shows(editor, h.waitBudget(world, 'lookup')))) {
    throw h.fail(world, {
      message: `Cell ${number} shows no editor.`,
      hint: `A Markdown cell shows its editor once opened: When I change cell ${number} to "Code", or open it with a double click.`,
    });
  }
  await h.clickLocator(world.page, editor, `the editor of cell ${number}`, { world });
  await h.fillLocator(world.page, editor, text, `cell ${number}`);
  const ok = await h.pollPage(world.page, ({ index, want }) => {
    const panel = [...document.querySelectorAll('.jp-NotebookPanel')].find((p) => p.getClientRects().length && !p.classList.contains('lm-mod-hidden'));
    const cellEl = panel && panel.querySelectorAll('.jp-Notebook-cell')[index];
    const ed = cellEl && cellEl.querySelector('.cm-content');
    if (!ed) return false;
    const lines = [...ed.querySelectorAll('.cm-line')].map((l) => l.textContent);
    return lines.join('\n') === want;
  }, { index: Number(number) - 1, want: text }, h.waitBudget(world, 'step'));
  if (!ok) {
    throw h.fail(world, {
      message: `Cell ${number} does not hold the code that was typed.`,
      found: `it holds "${h.clean(await editor.innerText().catch(() => ''))}"`,
      hint: 'Is the notebook read-only?',
    });
  }
}

/**
 * Write one line of code into a cell, in place of what it holds.
 *
 * Example #1: When I write "print(6 * 7)" in cell 2
 * Example #2: And I write "total = 3 + 4" in cell 3
 * Example #3: When we write "1 / 0" in cell 2
 * Example #4: When I write "# Prices" in cell 1
 * Example #5: And write "x = 5" in cell 2
 */
When(/^(?:I |we )*write "([^"]*)" in cell (\d+)$/, async function (text, number) {
  await typeInto(this, number, text);
});

/**
 * Write lines of code (a doc string under the step) into a cell, in place of what it holds.
 *
 * Example #1: When I write in cell 2:
 * Example #2: And I write in cell 3:
 * Example #3: When we write in cell 1:
 * Example #4: When I write in cell 4:
 * Example #5: And write in cell 2:
 */
When(/^(?:I |we )*write in cell (\d+):$/, async function (number, text) {
  await typeInto(this, number, String(text));
});

/**
 * A cell holds a text in its code or its Markdown source.
 *
 * Example #1: Then cell 2 should contain "prices"
 * Example #2: And cell 3 should not contain "1 / 0"
 * Example #3: Then cell 1 should contain "# Tea shop notebook"
 * Example #4: Then cell 2 should contain "print(6 * 7)"
 * Example #5: And cell 4 should not contain "import"
 */
Then(/^cell (\d+) should( not)? contain "([^"]*)"$/, async function (number, not, text) {
  await h.cell(this, number);
  const ok = await h.pollPage(this.page, ({ index, want, negate }) => {
    const panel = [...document.querySelectorAll('.jp-NotebookPanel')].find((p) => p.getClientRects().length && !p.classList.contains('lm-mod-hidden'));
    const cellEl = panel && panel.querySelectorAll('.jp-Notebook-cell')[index];
    if (!cellEl) return false;
    const lines = [...cellEl.querySelectorAll('.cm-line')].map((l) => l.textContent).join('\n');
    return lines.includes(want) !== negate;
  }, { index: Number(number) - 1, want: text, negate: Boolean(not) }, h.waitBudget(this, 'step'));
  if (!ok) {
    const target = await h.cell(this, number);
    throw h.fail(this, {
      message: `Expected cell ${number} ${not ? 'not ' : ''}to contain "${text}".`,
      found: `it holds "${h.clean(await target.locator('.cm-content').first().innerText().catch(() => ''))}"`,
      hint: 'A Markdown cell that shows its rendered text keeps its source hidden but still in the page; the text matches a part, letter case counts.',
    });
  }
});

/**
 * Run a cell with "Run Selected Cell and Do not Advance" of the Run menu (the selection stays on it, and no cell is
 * added below the last one), once the kernel is ready, and wait until it ran: the kernel is idle and the cell shows
 * its new run number. A Markdown cell is rendered.
 *
 * Example #1: When I run cell 2
 * Example #2: And I run cell 3
 * Example #3: When we run cell 1
 * Example #4: When I run cell 4
 * Example #5: And run cell 2
 */
When(/^(?:I |we )*run cell (\d+)$/, async function (number) {
  const target = await h.cell(this, number);
  const code = /\bjp-CodeCell\b/.test(await target.getAttribute('class').catch(() => ''));
  if (code) await h.kernelIdle(this);
  const before = (await h.prompts(this))[Number(number) - 1] || '';
  await h.selectCell(this, target, number);
  await h.chooseFromMenu(this, 'Run', 'Run Selected Cell and Do not Advance');
  await h.runDone(this, Number(number) - 1, before);
});

/**
 * Run every cell of the notebook with "Run All Cells" of the Run menu, once the kernel is ready, and wait until no
 * cell waits or runs and the kernel is idle. A cell that fails stops the run: the cells below keep their old state.
 *
 * Example #1: When I run all cells
 * Example #2: And I run all cells
 * Example #3: When we run all cells
 * Example #4: When run all cells
 * Example #5: Given I run all cells
 */
When(/^(?:I |we )*run all cells$/, async function () {
  await h.kernelIdle(this);
  await h.chooseFromMenu(this, 'Run', 'Run All Cells');
  await h.runDone(this);
});

/**
 * A code cell has run in this kernel ("[n]:" left of it), or not ("[ ]:", or "[*]:" while it waits).
 *
 * Example #1: Then cell 2 should have run
 * Example #2: And cell 4 should not have run
 * Example #3: Then cell 3 should have run
 * Example #4: Then cell 2 should not have run
 * Example #5: And cell 3 should not have run
 */
Then(/^cell (\d+) should( not)? have run$/, async function (number, not) {
  await h.cell(this, number);
  const ok = await h.pollPage(this.page, ({ index, negate }) => {
    const panel = [...document.querySelectorAll('.jp-NotebookPanel')].find((p) => p.getClientRects().length && !p.classList.contains('lm-mod-hidden'));
    const cellEl = panel && panel.querySelectorAll('.jp-Notebook-cell')[index];
    const prompt = cellEl && cellEl.querySelector('.jp-InputPrompt');
    if (!prompt) return false;
    return /^\[\d+\]:$/.test(prompt.innerText.replace(/\s+/g, '')) !== negate;
  }, { index: Number(number) - 1, negate: Boolean(not) }, h.waitBudget(this, 'step'));
  if (!ok) {
    throw h.fail(this, {
      message: `Expected cell ${number} ${not ? 'not ' : ''}to have run.`,
      found: `its prompt shows "${(await h.prompts(this))[Number(number) - 1] || 'nothing (not a code cell)'}"`,
      hint: not ? 'Restart the kernel to start over: When I restart the kernel' : `When I run cell ${number}`,
    });
  }
});

/**
 * The output of a cell shows a text, or not (a part of it, white space collapsed; waited for, web-first).
 *
 * Example #1: Then cell 3 should show the output "Total: 9"
 * Example #2: And cell 2 should show the output "3 products"
 * Example #3: Then cell 4 should not show the output "after"
 * Example #4: Then cell 2 should show the output "42"
 * Example #5: And cell 3 should not show the output "Error"
 */
Then(/^cell (\d+) should( not)? show the output "([^"]*)"$/, async function (number, not, text) {
  const target = await h.cell(this, number);
  const outputs = target.locator(h.MARK.output).filter({ hasText: text });
  if (!(await h.shows(outputs.first(), h.waitBudget(this, 'step'), not ? 'detached' : 'visible'))) {
    const shown = await h.outputText(target);
    throw h.fail(this, {
      message: `Expected cell ${number} ${not ? 'not ' : ''}to show the output "${text}".`,
      found: shown ? `its output: "${h.clean(shown).slice(0, 300)}"` : 'no output',
      hint: not ? 'Clear it by running the cell again with other code.' : `Run it first: When I run cell ${number}`,
    });
  }
});

/**
 * A cell shows no output at all (waited for: an output goes away when the cell runs again).
 *
 * Example #1: Then cell 2 should show no output
 * Example #2: And cell 3 should show no output
 * Example #3: Then cell 4 should show no output
 * Example #4: Then cell 1 should show no output
 * Example #5: And cell 2 should show no output
 */
Then(/^cell (\d+) should show no output$/, async function (number) {
  const target = await h.cell(this, number);
  if (!(await h.shows(target.locator(h.MARK.output).first(), h.waitBudget(this, 'step'), 'detached'))) {
    throw h.fail(this, { message: `Cell ${number} shows an output.`, found: `"${(await h.outputText(target)).slice(0, 300)}"`, hint: 'Restart the kernel and clear the outputs, or check the cell number.' });
  }
});

/**
 * A cell shows an error, or not: the error's name and message ("ZeroDivisionError", "division by zero") in its
 * output.
 *
 * Example #1: Then cell 3 should show the error "ZeroDivisionError"
 * Example #2: And cell 2 should not show the error "NameError"
 * Example #3: Then cell 3 should show the error "division by zero"
 * Example #4: Then cell 4 should not show the error "Error"
 * Example #5: And cell 2 should show the error "SyntaxError"
 */
Then(/^cell (\d+) should( not)? show the error "([^"]*)"$/, async function (number, not, text) {
  const target = await h.cell(this, number);
  const errors = target.locator('.jp-OutputArea-output[data-mime-type="application/vnd.jupyter.stderr"], .jp-OutputArea-output[data-mime-type="application/vnd.jupyter.error"]').filter({ hasText: text });
  if (!(await h.shows(errors.first(), h.waitBudget(this, 'step'), not ? 'detached' : 'visible'))) {
    const shown = await h.outputText(target);
    throw h.fail(this, {
      message: `Expected cell ${number} ${not ? 'not ' : ''}to show the error "${text}".`,
      found: shown ? `its output: "${h.clean(shown).slice(0, 300)}"` : 'no output',
      hint: not ? 'Change the code of the cell, then run it again.' : `Run it first: When I run cell ${number}`,
    });
  }
});

/**
 * A Markdown cell shows its rendered text (a part, white space collapsed), or not.
 *
 * Example #1: Then cell 1 should show the text "Tea shop notebook"
 * Example #2: And cell 4 should show the text "Run the cells from the top"
 * Example #3: Then cell 1 should not show the text "Draft"
 * Example #4: Then cell 2 should show the text "Prices"
 * Example #5: And cell 1 should show the text "Made-up data"
 */
Then(/^cell (\d+) should( not)? show the text "([^"]*)"$/, async function (number, not, text) {
  const target = await h.cell(this, number);
  const rendered = target.locator('.jp-RenderedMarkdown').filter({ hasText: text });
  if (!(await h.shows(rendered.first(), h.waitBudget(this, 'step'), not ? 'detached' : 'visible'))) {
    const shown = h.clean((await target.locator('.jp-RenderedMarkdown').allInnerTexts().catch(() => [])).join(' '));
    throw h.fail(this, {
      message: `Expected cell ${number} ${not ? 'not ' : ''}to show the text "${text}".`,
      found: shown ? `it shows "${shown.slice(0, 300)}"` : 'no rendered text (a code cell, or a Markdown cell being edited)',
      hint: `A Markdown cell shows its text once run: When I run cell ${number}`,
    });
  }
});

/**
 * Add a new cell of a kind below a cell, with the toolbar's "Insert a cell below", and wait until it is there.
 *
 * Example #1: When I add a "Code" cell below cell 3
 * Example #2: And I add a "Markdown" cell below cell 1
 * Example #3: When we add a "Code" cell below cell 1
 * Example #4: When I add a "Raw" cell below cell 2
 * Example #5: And add a "Code" cell below cell 4
 */
When(/^(?:I |we )*add an? "(Code|Markdown|Raw)" cell below cell (\d+)$/, async function (kind, number) {
  const target = await h.cell(this, number);
  const count = await (await h.cells(this)).count();
  await h.selectCell(this, target, number);
  await h.clickLocator(this.page, await h.toolbarButton(this, 'Insert a cell below'), 'Insert a cell below', { world: this });
  const ok = await h.pollPage(this.page, (n) => {
    const panel = [...document.querySelectorAll('.jp-NotebookPanel')].find((p) => p.getClientRects().length && !p.classList.contains('lm-mod-hidden'));
    return Boolean(panel) && panel.querySelectorAll('.jp-Notebook-cell').length === n;
  }, count + 1, h.waitBudget(this, 'step'));
  if (!ok) throw h.fail(this, { message: `No cell was added below cell ${number}.`, hint: 'Is the notebook read-only?' });
  const added = Number(number) + 1;
  if (!(await h.shows((await h.cell(this, added)).and(this.page.locator(`.jp-${kind}Cell`)), h.waitBudget(this, 'lookup'), 'attached'))) {
    const panel = await h.notebook(this);
    const list = panel.locator('.jp-Toolbar select').filter({ visible: true }).first();
    await h.act(this, 'choose the cell type', kind, undefined, (timeout) => list.selectOption({ label: kind }, { timeout }));
    if (!(await h.shows((await h.cell(this, added)).and(this.page.locator(`.jp-${kind}Cell`)), h.waitBudget(this, 'step'), 'attached'))) {
      throw h.fail(this, { message: `The new cell ${added} is not a "${kind}" cell.`, hint: `When I change cell ${added} to "${kind}"` });
    }
  }
  await this.smartSettle();
});

/**
 * Delete a cell with "Delete Cells" of the Edit menu, and wait until the notebook has one cell less.
 *
 * Example #1: When I delete cell 5
 * Example #2: And I delete cell 2
 * Example #3: When we delete cell 4
 * Example #4: When I delete cell 1
 * Example #5: And delete cell 3
 */
When(/^(?:I |we )*delete cell (\d+)$/, async function (number) {
  const target = await h.cell(this, number);
  const count = await (await h.cells(this)).count();
  await h.selectCell(this, target, number);
  await h.chooseFromMenu(this, 'Edit', 'Delete Cell');
  const ok = await h.pollPage(this.page, (n) => {
    const panel = [...document.querySelectorAll('.jp-NotebookPanel')].find((p) => p.getClientRects().length && !p.classList.contains('lm-mod-hidden'));
    return Boolean(panel) && panel.querySelectorAll('.jp-Notebook-cell').length === n;
  }, count - 1, h.waitBudget(this, 'step'));
  if (!ok) throw h.fail(this, { message: `Cell ${number} was not deleted.`, found: `${await (await h.cells(this)).count()} cells`, hint: 'Is the notebook read-only?' });
});

/** The page-side test "the notebook shown now has no changes left to save" (its tab, or the page's title). */
function savedProbe() {
  const current = document.querySelector('#jp-main-dock-panel .lm-TabBar-tab.lm-mod-current');
  if (current) return !current.classList.contains('jp-mod-dirty');
  return !/\*/.test(document.title) && !document.querySelector('.jp-NotebookCheckpoint.jp-mod-dirty');
}

/** The page-side test "saved, or the app asks something (a dialog shows)". */
function savedOrAskedProbe() {
  const asked = [...document.querySelectorAll('dialog[aria-modal="true"], [role="dialog"]')].some((d) => d.getClientRects().length);
  const current = document.querySelector('#jp-main-dock-panel .lm-TabBar-tab.lm-mod-current');
  const saved = current ? !current.classList.contains('jp-mod-dirty') : !/\*/.test(document.title);
  return asked || saved;
}

/**
 * Save the notebook shown now with the toolbar's "Save and create checkpoint", and wait until it shows no changes
 * left to save. A new notebook ("Untitled.ipynb") asks for a name first: save it with a name instead (When I save
 * the notebook as "Prices.ipynb").
 *
 * Example #1: When I save the notebook
 * Example #2: And I save the notebook
 * Example #3: When we save the notebook
 * Example #4: When save the notebook
 * Example #5: Then I save the notebook
 */
When(/^(?:I |we )*save the notebook$/, async function () {
  const button = await h.toolbarButton(this, 'Save');
  await h.clickLocator(this.page, button, 'Save and create checkpoint', { world: this, hint: 'A read-only notebook cannot be saved: use "Save Notebook As…" of the File menu.' });
  await this.smartSettle();
  const done = await h.pollPage(this.page, savedOrAskedProbe, null, h.waitBudget(this, 'step'));
  const asked = h.dialog(this);
  if (done && (await asked.count()) > 0) {
    throw h.fail(this, {
      message: 'The app asks something before it saves.',
      found: `the dialog says "${h.clean(await asked.first().innerText().catch(() => ''))}"`,
      hint: 'A new notebook asks for its name: When I save the notebook as "<name>.ipynb"; or answer: When I click "<button>" in the modal',
    });
  }
  if (!done) throw h.fail(this, { message: 'The notebook still has changes not saved.', hint: 'Is the notebook read-only, or the server gone?' });
});

/**
 * Save the notebook shown now under a name: the name the app asks for when a new notebook is saved the first time
 * ("Rename and Save"), or "Save Notebook As…" of the File menu for a notebook that has a name. Waits until the tab
 * shows the name and no changes left to save.
 *
 * Example #1: When I save the notebook as "Prices.ipynb"
 * Example #2: And I save the notebook as "Scratch.ipynb"
 * Example #3: When we save the notebook as "Draft.ipynb"
 * Example #4: When I save the notebook as "Copy of Sales.ipynb"
 * Example #5: And save the notebook as "Prices.ipynb"
 */
When(/^(?:I |we )*save the notebook as "([^"]*)"$/, async function (name) {
  await h.clickLocator(this.page, await h.toolbarButton(this, 'Save'), 'Save and create checkpoint', { world: this });
  const box = h.dialog(this).locator('input[type="text"]');
  const asked = await h.ifShown(box, this);
  if (!asked) {
    if (!(await h.pollPage(this.page, savedProbe, null, h.waitBudget(this, 'step')))) {
      throw h.fail(this, { message: 'The notebook was not saved.', hint: 'Is the notebook read-only?' });
    }
    await h.chooseFromMenu(this, 'File', 'Save Notebook As…');
    if (!(await h.ifShown(box, this))) throw h.fail(this, { message: 'The app did not ask for a name.', hint: 'Use "Save Notebook As…" of the File menu.' });
  }
  const open = await h.oneVisible(h.dialog(this));
  await h.fillLocator(this.page, await h.oneVisible(box), name, 'File name');
  const accept = open.locator('button.jp-mod-accept');
  await h.answerDialog(this, h.clean(await accept.last().innerText()));
  const tab = this.page.locator(`${h.MARK.dockTab}.lm-mod-current`).filter({ has: this.page.locator(h.MARK.tabLabel).filter({ hasText: h.whole(name) }) });
  const named = (await this.page.locator(h.MARK.dockTab).count()) === 0
    ? await h.pollPage(this.page, (title) => document.title.includes(title.replace(/\.ipynb$/, '')), name, h.waitBudget(this, 'step'))
    : await h.shows(tab.first(), h.waitBudget(this, 'step'));
  if (!named || !(await h.pollPage(this.page, savedProbe, null, h.waitBudget(this, 'step')))) {
    throw h.fail(this, {
      message: `The notebook was not saved as "${name}".`,
      found: `the tabs: ${h.listed(await h.visibleTexts(this.page.locator(h.MARK.dockTab).locator(h.MARK.tabLabel)))}`,
      hint: 'Is there a file of that name already? The app asks before it overwrites one.',
    });
  }
});
