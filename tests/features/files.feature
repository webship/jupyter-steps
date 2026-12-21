@files
Feature: The file browser
  As a person who works in notebooks
  I want to find, open, make, rename, upload and delete files
  So that my notebooks and their data stay in order

  Background:
    Given I am logged in as "user"

  Scenario: The notebooks and folders of the server are listed
    Then the file browser should list "Welcome.ipynb"
    And the file browser should list "Sales.ipynb"
    And the file browser should list "data"
    And the file browser should not list "Untitled.ipynb"
    And the file browser should show the folder "/"

  Scenario: Open a folder, then go back to the top
    When I open "data" in the file browser
    Then the file browser should show the folder "data"
    And the file browser should list "sales.csv"
    When I go to the top folder in the file browser
    Then the file browser should show the folder "/"
    And the file browser should list "README.md"

  Scenario: Make a folder, rename it and delete it
    When I make the folder "reports" in the file browser
    Then the file browser should list "reports"
    When I rename "reports" to "archive" in the file browser
    Then the file browser should list "archive"
    And the file browser should not list "reports"
    When I delete "archive" in the file browser
    Then the file browser should not list "archive"

  Scenario: Upload a file, then delete it
    When I upload "notes.txt" in the file browser
    Then the file browser should list "notes.txt"
    When I delete "notes.txt" in the file browser
    Then the file browser should not list "notes.txt"
