# @js-warn: the Notebook pages of release 7.7.0 throw "Cannot read properties of undefined (reading 'schema')" while
# they load their settings, on a plain server too (not caused by this site). The steps report it and go on.
@notebook-pages @js-warn
Feature: The single-notebook pages
  As a person who prefers one notebook per browser tab
  I want the same cells, runs and outputs on the notebook pages of the server
  So that the steps hold on both ways of working

  Background:
    Given I am logged in as "user"

  Scenario: The files page lists the notebooks
    When I open the notebook app at "/tree"
    Then the file browser should list "Welcome.ipynb"
    And the file browser should list "data"

  Scenario: Run the cells of a notebook on its own page
    When I open the notebook app at "/notebooks/Welcome.ipynb"
    Then the notebook should have 4 cells
    And cell 1 should show the text "Tea shop notebook"
    When I run all cells
    Then cell 2 should show the output "3 products"
    And cell 3 should show the output "Total: 9"
    When I write "print(6 * 7)" in cell 2
    And I run cell 2
    Then cell 2 should show the output "42"
    When I shut down all kernels
    Then the server should run 0 kernels
