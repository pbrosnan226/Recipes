# S-87 Show the first 3 recipes of each section

**Workflow:** [W-01 Browse the recipe list](../workflows/W-01-browse-the-recipe-list.html), step 1b, first part (changed 2026-12-13)
**Screens:** Home (layout reference: [home-courses.html](../mockups/home-courses.html), Option B; not a formal mockup)

## Actors
- **Visitor**: anyone who opens the site (primary)

## Trigger
The Home page shows its sections with the chip **All** selected.

## Pre-conditions
- The Home page is open with the chip **All** selected (S-86).

## Acceptance criteria
- S-87.1 Verify that each section shows at most its first 3 matching recipes, in the order set by **Sort by**.
- S-87.2 Verify that when a course has more than 3 matching recipes, the section's heading has a link **See all <course>** with the course name as stored, for example **See all Breakfast**.
- S-87.3 Verify that when the recipes with no course number more than 3, the "Other" section's heading has the link **See all Other**.
- S-87.4 Verify that when a course has 3 or fewer matching recipes, its section shows all of them and has no **See all** link.
- S-87.5 Verify that a section with more than 3 matching recipes shows exactly 3 cards before the Visitor selects **See all**.
- S-87.6 Verify that when the page opens, every section is collapsed to 3.

## Post-conditions
- Each section shows up to 3 recipes. Nothing is saved.
