# S-91 Sort inside the sections and count the total

**Workflow:** [W-01 Browse the recipe list](../workflows/W-01-browse-the-recipe-list.html), steps 1e and 1f, with step 3 (changed 2026-12-13)
**Screens:** Home (layout reference: [home-courses.html](../mockups/home-courses.html), Option B; not a formal mockup)

## Actors
- **Visitor**: anyone who opens the site (primary)
- **Member**: anyone signed in with an account (can also choose **Rating** as before)

## Trigger
The Visitor changes the **Sort by** control, or the list of matching recipes changes.

## Pre-conditions
- The Home page is open and shows sections (S-86).

## Acceptance criteria
- S-91.1 Verify that when the Visitor changes the **Sort by** control, the system orders the recipes inside each section by that choice, and the sections stay in the course chip order.
- S-91.2 Verify that with **Sort by** set to **Name**, the first 3 recipes of a collapsed section are the first 3 in recipe-name order, A to Z, of that course's matching recipes.
- S-91.3 Verify that the rules of S-06 (ignoring case, **Site** order with no site last and ties by name) and S-67 (**Rating**) apply inside each section.
- S-91.4 Verify that the recipe count shows the total number of matching recipes in all sections, as "N recipes", or "1 recipe" when there is one, including the recipes a collapsed section isn't showing.
- S-91.5 Verify that the recipe count doesn't change when the Visitor selects **See all** or **Show fewer**.
- S-91.6 Verify that with a course chip selected the count is the number of matching recipes of that course.
- S-91.7 Verify that changing **Sort by** doesn't change the selected chip, the search box or which sections are expanded (S-88.6).
- S-91.8 Verify that the second chip row (**All**, **Want to try**, **Rated**) and the card contents work as before, with the count following the recipes it leaves.

## Post-conditions
- The recipes show in the chosen order inside each section. Nothing is saved; reloading the page returns to **Name**, A to Z.
