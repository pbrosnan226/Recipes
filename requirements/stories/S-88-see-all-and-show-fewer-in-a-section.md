# S-88 See all and Show fewer in a section

**Workflow:** [W-01 Browse the recipe list](../workflows/W-01-browse-the-recipe-list.html), steps 1b (second part) and 1f (changed 2026-12-13)
**Screens:** Home (layout reference: [home-courses.html](../mockups/home-courses.html), Option B; not a formal mockup)

## Actors
- **Visitor**: anyone who opens the site (primary)

## Trigger
The Visitor selects **See all <course>** or **Show fewer <course>** in a section heading.

## Pre-conditions
- The Home page is open with the chip **All** selected.
- At least one section has more than 3 matching recipes (S-87).

## Acceptance criteria
- S-88.1 Verify that when the Visitor selects **See all <course>**, the system expands that section in place to show every matching recipe of that course.
- S-88.2 Verify that selecting **See all <course>** doesn't leave the Home page, doesn't change the selected chip, the search box or the **Sort by** control, and doesn't change any other section.
- S-88.3 Verify that once a section is expanded, its link reads **Show fewer <course>** with the course name as stored, for example **Show fewer Breakfast**.
- S-88.4 Verify that when the Visitor selects **Show fewer <course>**, the system returns that section to its first 3 recipes and the link reads **See all <course>** again.
- S-88.5 Verify that the Visitor can expand several sections at once, and that each keeps its own state.
- S-88.6 Verify that an expanded section stays expanded when the Visitor changes the **Sort by** control, and that its recipes are re-ordered inside it.
- S-88.7 Verify that when the Visitor types in the search box or selects a tag, the system returns every section to 3.
- S-88.8 Verify that when the Visitor changes the second chip row (**All**, **Want to try**, **Rated**), the system returns every section to 3.

## Post-conditions
- The chosen section shows all or 3 of its matching recipes. Nothing is saved; reloading the page returns every section to 3.
