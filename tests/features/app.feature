@app
Feature: The frame of the notebook app
  As a person who works in notebooks
  I want the launcher, the menus, the side panels and the tabs
  So that I can move around the app

  Background:
    Given I am logged in as "user"

  Scenario: Make a new notebook from the launcher, save it, then delete it
    When I start "Python 3 (ipykernel)" from the "Notebook" section of the launcher
    Then the "Untitled.ipynb" tab should be open
    And the notebook should have 1 cell
    When I write "print('fresh')" in cell 1
    And I run cell 1
    Then cell 1 should show the output "fresh"
    When I save the notebook as "Prices.ipynb"
    Then the "Prices.ipynb" tab should not have unsaved changes
    And the file browser should list "Prices.ipynb"
    When I write "print('again')" in cell 1
    And I save the notebook
    Then the "Prices.ipynb" tab should not have unsaved changes
    When I close the "Prices.ipynb" tab
    Then the server should run 0 kernels
    When I delete "Prices.ipynb" in the file browser
    Then the file browser should not list "Prices.ipynb"
    And the file browser should not list "Untitled.ipynb"

  Scenario: Side panels and tabs
    When I open the "Table of Contents" side panel
    Then the "Table of Contents" side panel should be open
    And the "File Browser" side panel should not be open
    When I open the "File Browser" side panel
    And I open "README.md" in the file browser
    Then the "README.md" tab should be open
    When I switch to the "Launcher" tab
    And I close the "README.md" tab
    Then the "README.md" tab should not be open
    And the "Launcher" tab should be open

  Scenario: Open a notebook from its address and run it from the menu
    When I open the notebook app at "/lab/tree/Welcome.ipynb"
    And I choose "Run All Cells" from the "Run" menu
    And I wait for the kernel to be idle
    Then cell 3 should show the output "Total: 9"
    When I close the "Welcome.ipynb" tab without saving
    Then the "Welcome.ipynb" tab should not be open
