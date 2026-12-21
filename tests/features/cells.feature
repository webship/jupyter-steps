@cells
Feature: Cells of a notebook
  As a person who works in notebooks
  I want to read, write and run the cells of a notebook
  So that I see what my code gives

  Background:
    Given I am logged in as "user"
    When I open "Welcome.ipynb" in the file browser

  Scenario: Read the cells of a notebook
    Then the notebook should have 4 cells
    And cell 1 should be a "Markdown" cell
    And cell 1 should show the text "Tea shop notebook"
    And cell 2 should be a "Code" cell
    And cell 2 should contain "prices"
    And cell 2 should not have run
    And cell 2 should show no output
    When I close the "Welcome.ipynb" tab without saving
    Then the "Welcome.ipynb" tab should not be open

  Scenario: Run one cell, then all of them
    When I run cell 2
    Then cell 2 should have run
    And cell 2 should show the output "3 products"
    And cell 3 should not have run
    When I run all cells
    Then cell 3 should show the output "Total: 9"
    And the kernel should be "idle"
    When I close the "Welcome.ipynb" tab without saving
    Then the "Welcome.ipynb" tab should not be open

  Scenario: Write code into a cell and run it, then leave without saving
    When I write "print(6 * 7)" in cell 2
    Then cell 2 should contain "print(6 * 7)"
    And the "Welcome.ipynb" tab should have unsaved changes
    When I run cell 2
    Then cell 2 should show the output "42"
    When I write in cell 3:
      """
      for name in ['tea', 'cake']:
          print(name.upper())
      """
    And I run cell 3
    Then cell 3 should show the output "TEA CAKE"
    When I close the "Welcome.ipynb" tab
    Then I should see "Save changes in" in the modal
    When I click "Discard" in the modal
    Then the "Welcome.ipynb" tab should not be open

  Scenario: Add, change and delete cells
    When I add a "Code" cell below cell 4
    Then the notebook should have 5 cells
    And cell 5 should be a "Code" cell
    When I change cell 5 to "Markdown"
    Then cell 5 should be a "Markdown" cell
    When I write "## Closing time" in cell 5
    And I run cell 5
    Then cell 5 should show the text "Closing time"
    When I delete cell 5
    Then the notebook should have 4 cells
    When I close the "Welcome.ipynb" tab without saving
    Then the "Welcome.ipynb" tab should not be open
