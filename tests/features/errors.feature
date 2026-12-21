@errors
Feature: A cell that fails
  As a person who works in notebooks
  I want to see the error a cell raises, and the run stop there
  So that I can fix the code before the cells below it run

  Scenario: Run all cells of a notebook with an error
    Given I am logged in as "user"
    When I open "Errors.ipynb" in the file browser
    And I run all cells
    Then cell 2 should show the output "before"
    And cell 3 should show the error "ZeroDivisionError"
    And cell 3 should show the error "division by zero"
    And cell 2 should not show the error "Error"
    And cell 4 should not have run
    And cell 4 should not show the output "after"
    When I close the "Errors.ipynb" tab without saving
    Then the "Errors.ipynb" tab should not be open
