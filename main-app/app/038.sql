-- The first page: what the app opens for the people of a group, or for one person.
-- The key of a button in the menu, such as 'edit' or 'meter-reading/read'. Empty for a group: the page that was used last, as before. Empty for a person: the same as the group. 'last' for a person: the page that was used last, whatever the group says.
ALTER TABLE people_groups ADD COLUMN first_page text;
ALTER TABLE users ADD COLUMN first_page text;
