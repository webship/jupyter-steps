@must-fail
Feature: The file browser steps fail with a plain message
  Each scenario asserts something that is not true on the test site. Its last
  step must fail with the message in its description, a hint and the page.
  Every scenario only reads the site.

  Background:
    Given I am logged in as "user"

  Scenario: A file the folder does not hold
    Fails with: Expected the file browser to list "budget.xlsx".
    Then the file browser should list "budget.xlsx"

  Scenario: A file the folder holds
    Fails with: Expected the file browser not to list "Welcome.ipynb".
    Then the file browser should not list "Welcome.ipynb"

  Scenario: Opening a file that is not there
    Fails with: The file browser lists no "budget.xlsx".
    When I open "budget.xlsx" in the file browser

  Scenario: Another folder than the one shown
    Fails with: The file browser does not show the folder "data".
    Then the file browser should show the folder "data"

  Scenario: Renaming a file that is not there
    Fails with: The file browser lists no "ghost.txt".
    When I rename "ghost.txt" to "spirit.txt" in the file browser

  Scenario: Deleting a file that is not there
    Fails with: The file browser lists no "ghost.txt".
    When I delete "ghost.txt" in the file browser
