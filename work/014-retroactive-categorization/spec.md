# 014: Retroactive categorization

Status: approved
Size: feature

## Intent
Categorizing expenses by hand is the most tedious part of the dashboard, and the keywords only act when a statement is imported. The owner wants the keywords to also categorize the movements already saved, setting the category and the subcategory, so the existing backlog of uncategorized movements shrinks without editing them one by one.

## Rules
1. A keyword gives a category and, optionally, a subcategory of that category.
2. When the owner saves a new keyword, the app looks at every saved movement, expenses and income, and proposes the ones whose description contains it. The same first-match rule as the import applies: an older keyword that also matches wins.
3. Nothing is written before the owner reviews the list of movements that would change and confirms it.
4. A movement that already has a category is only overwritten after an explicit warning.
5. Cancelling the warning keeps the selection as it was; the owner can deselect single movements and continue.
6. The owner can undo the last application (only if it is not costly; see parked questions).

## Examples
```gherkin
Scenario: Saving a keyword proposes the matching movements
  Given saved movements without category whose descriptions contain the new keyword
  When the owner saves the keyword
  Then a list shows each movement that would change, with its new category and subcategory
  And after confirming, those movements have that category and subcategory

Scenario: A keyword with subcategory
  Given the keyword "mercadona" gives the category "Food" and the subcategory "Groceries"
  When it is saved and a movement's description contains "Mercadona"
  Then the movement gets "Food" and "Groceries"

Scenario: Income is included
  Given an income movement whose description contains a keyword
  When the owner saves that keyword
  Then it appears in the list and is categorized like an expense

Scenario: Overwriting needs a warning
  Given a movement that already has a category and matches a keyword with another category
  When the owner confirms the selection
  Then a warning says how many movements already have a category
  And nothing is overwritten until the owner accepts it

Scenario: Cancelling the warning keeps the selection
  Given the owner has selected some movements and the warning is shown
  When the owner cancels the warning
  Then the list and its selection stay as they were

Scenario: Deselecting one movement and continuing
  Given the list of movements that would change
  When the owner deselects one movement and confirms
  Then that movement is not changed and the rest are

Scenario: Nothing to change
  Given no saved movement matches the new keyword, or all already have that category
  When the owner saves the keyword
  Then the keyword is saved, no list is shown and nothing else is written

Scenario: Undo the last application
  Given the owner has just confirmed the changes proposed by a new keyword
  When the owner undoes it
  Then those movements return to the category and subcategory they had before
```

## Non-functional
- Only the owner's own movements are read and written (row level security stays in force).
- All user-facing text in Spanish.
- Keyboard accessible list, with the selection announced to screen readers.

## Manual checks
- Review list readability with many movements (scroll, selection, warning dialog) in light and dark theme.

## Out of scope
- Automatic PSD2 connection and anything about statement import itself.
- Changing how the first-match rule works.

## Parked questions
- [decided] It runs when a keyword is created (owner, 2026-12-30). No separate button.
- [reversible] Whether the owner can decline the list and still keep the new keyword (assumed yes: the keyword is saved first).
- [reversible] What a movement that matches both the new keyword and an older one does (assumed: the older keyword wins, so it is not proposed).
- [one-way] A keyword gets an optional subcategory: this is a migration of `category_keywords` (owner approved the subcategory in the chat; the map records it).
- [one-way] Undo needs the previous values stored somewhere; the owner said yes only if it is not costly. Decide its shape in the map.
- [reversible] What happens to a keyword's subcategory when that subcategory is deleted.
- [reversible] Whether the import wizard also uses the keyword's subcategory.
- [reversible] How many movements the list shows at once with thousands of rows.
