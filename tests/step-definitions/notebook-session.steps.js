'use strict';

// Logging in to the notebook server and out of it, and whether a session is
// open.
//
// The server's login page has one box, "Password or token:", and a "Log in"
// button. It takes the server's password, or its token (the long key the
// server prints when it starts). A wrong one shows "Invalid credentials". The
// accounts come from worldParameters.users by handle: `password`, and
// `token` for the token login (WEBSHIP_USER_<HANDLE>_PASSWORD and _TOKEN win).
// A session is proved by the server itself: its "who am I" address answers
// with the browser's cookies.

const { Given, Then, When } = require('@cucumber/cucumber');
const h = require('./notebook-helpers');

/** Opens the login page from no session and sends the form with a password or a token. */
async function submitLogin(world, secret, what) {
  await world.context.clearCookies();
  // After the login the app opens with a fresh layout (reset), not the tabs a run before left open.
  await h.gotoUrl(world.page, h.appUrl(world, '/login?next=%2Flab%3Freset'));
  await world.smartSettle();
  const box = world.page.getByLabel('Password or token:', { exact: true });
  if (!(await h.shows(box.first(), h.waitBudget(world, 'page')))) {
    throw h.fail(world, {
      message: 'There is no login form on the login page of the server.',
      found: `the page "${await world.page.title()}" at ${world.page.url()}`,
      hint: 'check launchUrl in cucumber.js: it is the address of the notebook server. A server started with no password and no token has no login.',
    });
  }
  if (secret === undefined || secret === null || secret === '') {
    throw h.fail(world, { message: `The account has no ${what}.`, hint: `add ${what} to the account in worldParameters.users in cucumber.js.` });
  }
  await h.fillLocator(world.page, await h.oneVisible(box), String(secret), 'Password or token');
  await h.clickLocator(world.page, world.page.getByRole('button', { name: 'Log in', exact: true }), 'Log in', { world });
  await world.smartSettle();
}

/** What the login page says against the login ("Invalid credentials"), or "". */
async function refusal(world) {
  return h.clean((await h.visibleTexts(world.page.locator('.message.error, .alert, .error'))).join(' '));
}

/** Logs in with the password or the token of an account and proves the session (the app opens, the server knows it). */
async function logIn(world, handle, kind) {
  const user = h.account(world, handle);
  await submitLogin(world, kind === 'token' ? user.token : user.password, kind === 'token' ? 'token' : 'password');
  const opened = !/\/login\b/.test(world.page.url()) && (await h.shellReady(world));
  if (!opened || !(await h.hasSession(world))) {
    const said = await refusal(world);
    throw h.fail(world, {
      message: `The login as "${handle}" with the ${kind} did not open a session.`,
      found: said ? `the login page says "${said}"` : `the page "${await world.page.title()}" at ${world.page.url()}`,
      hint: `check the ${kind} of the account in worldParameters.users (or WEBSHIP_USER_${handle.toUpperCase()}_${kind.toUpperCase()}): it is the one the server was started with.`,
    });
  }
}

/**
 * Log in through the login page with the password of an account of worldParameters.users, by its handle, and prove
 * the session: the app opens and the server answers with the browser's cookies.
 *
 * Example #1: When I log in as "user"
 * Example #2: Given I log in as "user"
 * Example #3: And we log in as "user"
 * Example #4: When log in as "user"
 * Example #5: When I log in as "analyst"
 */
When(/^(?:I |we )*log in as "([^"]*)"$/, async function (handle) {
  await logIn(this, handle, 'password');
});

/**
 * A session opened with the password of an account, as the first step of a scenario (each scenario starts with a
 * browser of its own).
 *
 * Example #1: Given I am logged in as "user"
 * Example #2: Given we are logged in as "user"
 * Example #3: And I am logged in as "user"
 * Example #4: Given am logged in as "user"
 * Example #5: Given I am logged in as "analyst"
 */
Given(/^(?:I |we )*(?:am|are) logged in as "([^"]*)"$/, async function (handle) {
  await logIn(this, handle, 'password');
});

/**
 * Log in with the token of an account instead of its password (the key the server prints when it starts), and prove
 * the session.
 *
 * Example #1: When I log in as "user" with the token
 * Example #2: Given I log in as "user" with the token
 * Example #3: And we log in as "user" with the token
 * Example #4: When log in as "user" with the token
 * Example #5: When I log in as "analyst" with the token
 */
When(/^(?:I |we )*log in as "([^"]*)" with the token$/, async function (handle) {
  await logIn(this, handle, 'token');
});

/**
 * Try to log in with a password or a token the scenario gives (for the refusals): the step only fills and sends the
 * form; the next step says what the page should show.
 *
 * Example #1: When I try to log in with the password "not-the-password"
 * Example #2: When we try to log in with the password "123"
 * Example #3: And I try to log in with the password "wrong"
 * Example #4: When try to log in with the password "nope"
 * Example #5: When I try to log in with the password "old-token"
 */
When(/^(?:I |we )*try to log in with the password "([^"]*)"$/, async function (secret) {
  await submitLogin(this, secret, 'password');
});

/**
 * The login page refused the login with a message ("Invalid credentials"), and no session is open.
 *
 * Example #1: Then the login should be refused with "Invalid credentials"
 * Example #2: And the login should be refused with "Invalid credentials"
 * Example #3: Then login should be refused with "Invalid credentials"
 * Example #4: Then the login should be refused with "Invalid"
 * Example #5: Then the login should be refused with "credentials"
 */
Then(/^(?:the )*login should be refused with "([^"]*)"$/, async function (message) {
  const said = this.page.locator('.message.error, .alert, .error').filter({ hasText: message });
  if (!(await h.shows(said.first(), h.waitBudget(this, 'step')))) {
    if (await h.hasSession(this)) {
      throw h.fail(this, {
        message: 'The login was not refused: a session is open.',
        hint: 'check the password the scenario gives: a refusal needs a wrong one.',
      });
    }
    const text = await refusal(this);
    throw h.fail(this, {
      message: `The login page does not say "${message}".`,
      found: text ? `it says "${text}"` : `no message, at ${this.page.url()}`,
      hint: 'The message matches a part of what the page says, letter case counts.',
    });
  }
  if (await h.hasSession(this)) {
    throw h.fail(this, { message: `The login page says "${message}", yet a session is open.`, hint: 'A session of an earlier login is kept in the cookies; log out first: When I log out' });
  }
});

/**
 * Log out with the app's own "Log Out" (the File menu), and prove the session ended: the server no longer knows the
 * browser.
 *
 * Example #1: When I log out
 * Example #2: And we log out
 * Example #3: When log out
 * Example #4: Then I log out
 * Example #5: Given I log out
 */
When(/^(?:I |we )*log out$/, async function () {
  await h.chooseFromMenu(this, 'File', 'Log Out');
  try {
    await this.page.waitForURL(/\/logout\b/, { timeout: h.waitBudget(this, 'page') });
  } catch (error) {
    if (!h.isTimeout(error)) throw error;
    throw h.fail(this, { message: 'The app did not go to its logout page.', found: `the page is at ${this.page.url()}`, hint: 'Is a dialog over the app? A server with no login has no "Log Out".' });
  }
  await this.smartSettle();
  if (await h.hasSession(this)) {
    throw h.fail(this, { message: 'The session is still open after "Log Out".', hint: 'A server with no login keeps every browser in.' });
  }
});

/**
 * A session of the server is open, or not, in this browser (the server's own "who am I" answers it).
 *
 * Example #1: Then I should be logged in
 * Example #2: Then I should not be logged in
 * Example #3: And we should be logged in
 * Example #4: And we should not be logged in
 * Example #5: Then should be logged in
 */
Then(/^(?:I |we )*should( not)? be logged in$/, async function (not) {
  const open = await h.hasSession(this);
  if (open === Boolean(not)) {
    throw h.fail(this, {
      message: not ? 'A session is open; none was expected.' : 'No session is open.',
      found: `the page is at ${this.page.url()}`,
      hint: not ? 'Log out first: When I log out' : 'Log in first: Given I am logged in as "user"',
    });
  }
});
