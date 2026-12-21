@must-fail
Feature: The cell and kernel steps fail with a plain message
  Each scenario asserts something that is not true of a notebook of the test
  site. Its last step must fail with the message in its description, a hint
  and the page. No scenario saves a notebook.

  Background:
    Given I am logged in as "user"
    When I open "Welcome.ipynb" in the file browser

  Scenario: A number of cells the notebook does not have
    Fails with: Expected the notebook to have 9 cells.
    Then the notebook should have 9 cells

  Scenario: A cell of another kind
    Fails with: Cell 1 is not a "Code" cell.
    Then cell 1 should be a "Code" cell

  Scenario: A cell that is not there
    Fails with: The notebook has no cell 9.
    Then cell 9 should contain "prices"

  Scenario: Code a cell does not hold
    Fails with: Expected cell 2 to contain "pandas".
    Then cell 2 should contain "pandas"

  Scenario: Writing into a rendered text cell
    Fails with: Cell 1 shows no editor.
    When I write "print(1)" in cell 1

  Scenario: A cell that has not run
    Fails with: Expected cell 2 to have run.
    Then cell 2 should have run

  Scenario: An output of a cell that has not run
    Fails with: Expected cell 2 to show the output "3 products".
    Then cell 2 should show the output "3 products"

  Scenario: An output a cell does not show
    Fails with: Expected cell 2 to show the output "4 products".
    When I run cell 2
    Then cell 2 should show the output "4 products"

  Scenario: A cell with an output
    Fails with: Cell 2 shows an output.
    When I run cell 2
    Then cell 2 should show no output

  Scenario: An error a cell does not show
    Fails with: Expected cell 2 to show the error "ZeroDivisionError".
    When I run cell 2
    Then cell 2 should show the error "ZeroDivisionError"

  Scenario: A text a rendered cell does not show
    Fails with: Expected cell 1 to show the text "Coffee shop".
    Then cell 1 should show the text "Coffee shop"

  Scenario: A kernel state the kernel is not in
    Fails with: Expected the kernel to be "dead".
    When I wait for the kernel to be idle
    Then the kernel should be "dead"

  Scenario: A kernel the notebook does not use
    Fails with: The kernel of the notebook is not "R".
    Then the kernel of the notebook should be "R"

  Scenario: A number of kernels the server does not run
    Fails with: Expected the server to run 3 kernels.
    When I wait for the kernel to be idle
    Then the server should run 3 kernels
