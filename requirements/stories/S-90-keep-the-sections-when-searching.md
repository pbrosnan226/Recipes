# S-90 Keep the sections when searching

**Workflow:** [W-01 Browse the recipe list](../workflows/W-01-browse-the-recipe-list.html), steps 1d and 1f, with steps 4 and 5 (changed 2026-12-13)
**Screens:** Home (layout reference: [home-courses.html](../mockups/home-courses.html), Option B; not a formal mockup)

## Actors
- **Visitor**: anyone who opens the site (primary)
- **Member**: anyone signed in with an account (in Favorites, Want to try and Rated)

## Trigger
The Visitor types in the search box, or selects a tag on a card.

## Pre-conditions
- The Home page is open with the chip **All** selected.

## Acceptance criteria
- S-90.1 Verify that when the Visitor types in the search box or selects a tag, the page still shows sections, one per course, and only recipes that match show.
- S-90.2 Verify that each section keeps its heading and shows at most its first 3 matching recipes, with **See all <course>** when the course has more than 3 matches.
- S-90.3 Verify that a course with no matching recipe has no section, and that recipes with no course that match show in the "Other" section.
- S-90.4 Verify that the **See all** and **Show fewer** links work in a searched list as in S-88.
- S-90.5 Verify that when the search text changes or a tag is selected, sections the Visitor had expanded return to 3 (S-88.7).
- S-90.6 Verify that when the search is combined with a course chip, the page shows only that course's section with every matching recipe (S-89).
- S-90.7 Verify that when nothing matches, the page shows no section and shows "Nothing matches that. Try another word."
- S-90.8 Verify that in the Favorites view, and under the **Want to try** and **Rated** chips, search keeps the sections in the same way.

## Post-conditions
- The sections show the recipes that match. Nothing is saved.
