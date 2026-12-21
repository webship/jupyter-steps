@must-fail
Feature: The session and frame steps fail with a plain message
  Each scenario asserts something that is not true on the test site, or asks
  for something it does not have. Its last step must fail with the message in
  its description, a hint and the page. Every scenario only reads the site.

  Scenario: A refusal the login page does not show
    Fails with: The login page does not say "Welcome back".
    When I try to log in with the password "not-the-password"
    Then the login should be refused with "Welcome back"

  Scenario: An account that is not configured
    Fails with: There is no account "nobody" in worldParameters.users.
    When I log in as "nobody"

  Scenario: A session that is open
    Fails with: A session is open; none was expected.
    Given I am logged in as "user"
    Then I should not be logged in

  Scenario: No session before the login
    Fails with: No session is open.
    When I try to log in with the password "not-the-password"
    Then I should be logged in

  Scenario: A side panel the app does not have
    Fails with: There is no side panel "Version Control".
    Given I am logged in as "user"
    When I open the "Version Control" side panel

  Scenario: A side panel that is not open
    Fails with: Expected the "Table of Contents" side panel to be open.
    Given I am logged in as "user"
    Then the "Table of Contents" side panel should be open

  Scenario: A tab that is not open
    Fails with: Expected the "Missing.ipynb" tab to be open.
    Given I am logged in as "user"
    Then the "Missing.ipynb" tab should be open

  Scenario: Switching to a tab that is not open
    Fails with: No tab "Sales.ipynb" is open.
    Given I am logged in as "user"
    When I switch to the "Sales.ipynb" tab

  Scenario: A tab with no changes
    Fails with: Expected the "Launcher" tab to have unsaved changes.
    Given I am logged in as "user"
    Then the "Launcher" tab should have unsaved changes

  Scenario: A menu the app does not have
    Fails with: There is no "Tools" menu.
    Given I am logged in as "user"
    When I choose "Run All Cells" from the "Tools" menu

  Scenario: A menu item the app does not have
    Fails with: The "Run" menu has no item "Run Everything".
    Given I am logged in as "user"
    When I choose "Run Everything" from the "Run" menu

  Scenario: A launcher section the app does not have
    Fails with: The launcher has no section "Desktop".
    Given I am logged in as "user"
    When I start "Python 3 (ipykernel)" from the "Desktop" section of the launcher

  Scenario: A launcher card the app does not have
    Fails with: The "Notebook" section of the launcher has no "R".
    Given I am logged in as "user"
    When I start "R" from the "Notebook" section of the launcher

  Scenario: No notebook is open
    Fails with: No notebook is open.
    Given I am logged in as "user"
    Then the notebook should have 4 cells
