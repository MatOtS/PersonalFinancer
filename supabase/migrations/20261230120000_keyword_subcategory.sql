-- A word may also give a subcategory (work item 014). The column is optional:
-- the words that already exist keep it empty. Rules live in src/domain/; the
-- keys only enforce.

alter table category_keywords add column subcategory_id uuid;

-- A subcategory used by a word belongs to the same user. Deleting it keeps the
-- word and clears only the subcategory, like in `movements`.
alter table category_keywords
  add constraint category_keywords_subcategory_fkey
    foreign key (subcategory_id, user_id)
    references categories (id, user_id) on delete set null (subcategory_id);

-- And it is a subcategory of the category of the word. As in `movements`, the
-- key above clears the subcategory in any order of deletion.
alter table category_keywords
  add constraint category_keywords_subcategory_category_fkey
    foreign key (subcategory_id, user_id, category_id)
    references categories (id, user_id, parent_id)
    on delete set null (subcategory_id);
