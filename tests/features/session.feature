@session
Feature: Logging in to the notebook server
  As a person who works in notebooks
  I want to log in with the server's password or its token, and out again
  So that only people who know them can run code on the server

  Scenario: Log in with the password, then log out
    Given I am logged in as "user"
    Then I should be logged in
    And the "File Browser" side panel should be open
    When I log out
    Then I should not be logged in
    And I should see "Successfully logged out"

  Scenario: Log in with the token
    When I log in as "user" with the token
    Then I should be logged in
    And the file browser should list "Welcome.ipynb"

  Scenario: A wrong password is refused
    When I try to log in with the password "not-the-password"
    Then the login should be refused with "Invalid credentials"
    And I should not be logged in
