@kernel
Feature: The kernel of a notebook
  As a person who works in notebooks
  I want to see the kernel's state, restart it and shut kernels down
  So that a stuck or stale kernel never holds my work

  Background:
    Given I am logged in as "user"
    When I shut down all kernels
    And I open "Sales.ipynb" in the file browser
    And I wait for the kernel to be idle

  Scenario: The kernel runs the data notebook, then restarts
    Then the kernel of the notebook should be "Python 3 (ipykernel)"
    And the server should run 1 kernel
    When I run all cells
    Then cell 2 should show the output "5 rows"
    And cell 3 should show the output "tea: 5"
    And cell 4 should show the output "Report ready"
    When I restart the kernel
    Then the kernel should be "idle"
    When I run cell 3
    Then cell 3 should show the error "NameError"
    When I close the "Sales.ipynb" tab without saving
    Then the server should run 0 kernels

  Scenario: Shut down every kernel from the menu
    Then the server should run 1 kernel
    When I open the "Running Terminals and Kernels" side panel
    Then the "Running Terminals and Kernels" side panel should be open
    When I shut down all kernels
    Then the server should run 0 kernels
    And the kernel should not be "idle"
