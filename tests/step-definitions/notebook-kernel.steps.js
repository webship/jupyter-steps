'use strict';

// The kernel of the notebook shown now (the process that runs its code), and
// the kernels the server runs.
//
// The notebook's toolbar shows its kernel by name ("Python 3 (ipykernel)")
// and its state (the execution indicator: starting, idle, busy, …). Restart
// and interrupt are buttons of the toolbar; a restart asks first. The server
// lists its kernels; the Kernel menu shuts them all down, and asks first.

const { Then, When } = require('@cucumber/cucumber');
const h = require('./notebook-helpers');
const { eventually } = require('webship-js/tests/step-definitions/webship');

/**
 * Wait until the kernel of the notebook shown now has started and runs nothing.
 *
 * Example #1: When I wait for the kernel to be idle
 * Example #2: And we wait for the kernel to be idle
 * Example #3: Then I wait for the kernel to be idle
 * Example #4: When wait for the kernel to be idle
 * Example #5: Given I wait for the kernel to be idle
 */
When(/^(?:I |we )*wait for the kernel to be idle$/, async function () {
  await h.kernelIdle(this);
});

/**
 * The kernel of the notebook shown now is in a state, or not: "idle", "busy", "starting", "restarting", "unknown"
 * (no kernel) and the others the app names (waited for, web-first).
 *
 * Example #1: Then the kernel should be "idle"
 * Example #2: And the kernel should be "busy"
 * Example #3: Then the kernel should not be "busy"
 * Example #4: Then the kernel should not be "unknown"
 * Example #5: And the kernel should be "idle"
 */
Then(/^the kernel should( not)? be "([^"]*)"$/, async function (not, state) {
  await h.notebook(this);
  const ok = await h.pollPage(this.page, ({ want, negate }) => {
    const panel = [...document.querySelectorAll('.jp-NotebookPanel')].find((p) => p.getClientRects().length && !p.classList.contains('lm-mod-hidden'));
    const indicator = panel && panel.querySelector('.jp-Notebook-ExecutionIndicator');
    if (!indicator) return false;
    return (indicator.getAttribute('data-status') === want) !== negate;
  }, { want: state, negate: Boolean(not) }, h.waitBudget(this, 'run'));
  if (!ok) {
    throw h.fail(this, {
      message: `Expected the kernel ${not ? 'not ' : ''}to be "${state}".`,
      found: `it is "${await h.kernelState(this)}"`,
      hint: 'The states the app names: idle, busy, starting, restarting, autorestarting, dead, unknown.',
    });
  }
});

/**
 * The kernel of the notebook shown now is the one of a name, as its toolbar shows it.
 *
 * Example #1: Then the kernel of the notebook should be "Python 3 (ipykernel)"
 * Example #2: And the kernel of the notebook should be "No Kernel"
 * Example #3: Then the kernel of the notebook should be "Python 3 (ipykernel)"
 * Example #4: Then the kernel of the notebook should be "R"
 * Example #5: And the kernel of the notebook should be "Python 3 (ipykernel)"
 */
Then(/^the kernel of the notebook should be "([^"]*)"$/, async function (name) {
  const panel = await h.notebook(this);
  const shown = panel.locator('.jp-Toolbar').first().getByRole('button', { name: h.whole(name) });
  if (!(await h.shows(shown.first(), h.waitBudget(this, 'run')))) {
    const names = await h.visibleTexts(panel.locator(h.MARK.kernelName));
    throw h.fail(this, {
      message: `The kernel of the notebook is not "${name}".`,
      found: `the toolbar shows ${h.listed(names)}`,
      hint: 'The name matches whole, as the toolbar shows it.',
    });
  }
});

/**
 * Restart the kernel of the notebook shown now with its toolbar's "Restart the kernel", confirm the app's dialog, and
 * wait until it is idle again. The variables of the notebook are gone; the cells keep their outputs.
 *
 * Example #1: When I restart the kernel
 * Example #2: And I restart the kernel
 * Example #3: When we restart the kernel
 * Example #4: When restart the kernel
 * Example #5: Given I restart the kernel
 */
When(/^(?:I |we )*restart the kernel$/, async function () {
  await h.kernelIdle(this);
  await h.clickLocator(this.page, await h.toolbarButton(this, 'Restart the kernel', true), 'Restart the kernel', { world: this });
  await h.answerDialog(this, 'Restart');
  await h.kernelIdle(this);
});

/**
 * Interrupt the kernel of the notebook shown now with its toolbar's "Interrupt the kernel", and wait until it is idle
 * (the cell that ran shows a KeyboardInterrupt).
 *
 * Example #1: When I interrupt the kernel
 * Example #2: And I interrupt the kernel
 * Example #3: When we interrupt the kernel
 * Example #4: When interrupt the kernel
 * Example #5: Then I interrupt the kernel
 */
When(/^(?:I |we )*interrupt the kernel$/, async function () {
  await h.clickLocator(this.page, await h.toolbarButton(this, 'Interrupt the kernel'), 'Interrupt the kernel', { world: this });
  await h.runDone(this);
});

/**
 * Shut down every kernel of the server with "Shut Down All Kernels…" of the Kernel menu, and confirm the app's dialog.
 * With no kernel running there is nothing to shut down, and the step does nothing.
 *
 * Example #1: When I shut down all kernels
 * Example #2: And I shut down all kernels
 * Example #3: When we shut down all kernels
 * Example #4: When shut down all kernels
 * Example #5: Then I shut down all kernels
 */
When(/^(?:I |we )*shut down all kernels$/, async function () {
  if ((await kernelCount(this)) === 0) return;
  await h.chooseFromMenu(this, 'Kernel', 'Shut Down All Kernels…');
  await h.answerDialog(this, 'Shut Down All');
  await waitForCount(this, 0, 'A kernel the server could not stop shows in its log.');
});

/** The number of kernels the server runs, from its own list (with the browser's session). */
async function kernelCount(world) {
  const answer = await h.sendRequest(world, { method: 'GET', url: h.appUrl(world, '/api/kernels'), session: true });
  if (answer.status !== 200 || !Array.isArray(answer.data)) {
    throw h.fail(world, {
      message: 'The server did not list its kernels.',
      found: `it answered ${answer.status}`,
      hint: 'Log in first: Given I am logged in as "user"',
    });
  }
  return answer.data.length;
}

/** Waits (webship-js's `eventually`) until the server runs a number of kernels; fails with the last count. */
async function waitForCount(world, wanted, hint) {
  await eventually(world, () => kernelCount(world), (n) => n === wanted, {
    timeout: h.waitBudget(world, 'step'),
    message: `Expected the server to run ${wanted} kernel${wanted === 1 ? '' : 's'}.`,
    found: (n) => `${n} kernel${n === 1 ? '' : 's'}`,
    hint,
  });
}

/**
 * The server runs a number of kernels (waited for: a kernel starts and stops a moment after the action).
 *
 * Example #1: Then the server should run 0 kernels
 * Example #2: And the server should run 1 kernel
 * Example #3: Then the server should run 2 kernels
 * Example #4: Then the server should run 0 kernels
 * Example #5: And the server should run 1 kernel
 */
Then(/^the server should run (\d+) kernels?$/, async function (count) {
  const wanted = Number(count);
  await waitForCount(this, wanted, 'A closed notebook shuts its kernel down only when the app is set to; shut them all down first: When I shut down all kernels');
});
