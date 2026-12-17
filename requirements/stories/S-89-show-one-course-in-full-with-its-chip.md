# S-89 Show one course in full with its chip

**Workflow:** [W-01 Browse the recipe list](../workflows/W-01-browse-the-recipe-list.html), steps 1c and 2 (changed 2026-12-13)
**Screens:** Home (layout reference: [home-courses.html](../mockups/home-courses.html), Option B; not a formal mockup)

## Actors
- **Visitor**: anyone who opens the site (primary)

## Trigger
The Visitor selects a course chip on the Home page.

## Pre-conditions
- The Home page is open.

## Acceptance criteria
- S-89.1 Verify that when the Visitor selects a course chip, the system shows only that course's section, with every matching recipe of that course.
- S-89.2 Verify that with a course chip selected the section has a heading with the course name and no **See all** or **Show fewer** link.
- S-89.3 Verify that with a course chip selected no other course section and no "Other" section shows.
- S-89.4 Verify that when the Visitor selects **All**, the system goes back to the sections of S-86 with every section collapsed to 3, even if the Visitor had expanded sections before selecting a course chip.
- S-89.5 Verify that when no recipe has the selected course (with the current search text), the page shows no section and shows "Nothing matches that. Try another word."
- S-89.6 Verify that the selected course chip is shown as selected, and only one chip at a time.

## Post-conditions
- The page shows one full course section, or the sections again after **All**. Nothing is saved.
