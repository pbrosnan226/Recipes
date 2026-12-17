# S-86 Group the recipes in a section per course

**Workflow:** [W-01 Browse the recipe list](../workflows/W-01-browse-the-recipe-list.html), steps 1a and 1g (changed 2026-12-13)
**Screens:** Home (layout reference: [home-courses.html](../mockups/home-courses.html), Option B; not a formal mockup)

## Actors
- **Visitor**: anyone who opens the site (primary)
- **Member**: anyone signed in with an account (sees the same sections in Favorites, Want to try and Rated)

## Trigger
The Home page has loaded its recipes (S-54).

## Pre-conditions
- The Home page is open with the chip **All** selected.
- The recipes and the courses are loaded.

## Acceptance criteria
- S-86.1 Verify that the Home page shows the matching recipes in sections, one per course, instead of one flat grid.
- S-86.2 Verify that each section has a heading with the course name as stored.
- S-86.3 Verify that the sections are in the order of the course chips (the COURSE position order): **Breakfast**, **Main**, **Side**, **Soup**, **Dessert**, **Sauce**.
- S-86.4 Verify that a course with no matching recipes has no section and no heading.
- S-86.5 Verify that recipes with no course show in a final section headed "Other", after the course sections.
- S-86.6 Verify that the "Other" section follows the same rules as the course sections (S-87, S-88).
- S-86.7 Verify that each card keeps the contents it had before: photo, course label, name and tags (S-05.4), the average rating (S-65), and for a Member their own rating or **Want to try** badge (S-66).
- S-86.8 Verify that when the Member selects **Favorites**, the Favorites view shows its recipes in the same sections.
- S-86.9 Verify that when the Member selects **Want to try** or **Rated** in the second chip row, the page shows the matching recipes in the same sections.

## Post-conditions
- The Visitor sees the recipes grouped by course. Nothing is saved.
