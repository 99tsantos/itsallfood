-- Products tab: "Not food" categories (household items). Products in one are
-- hidden from recipe ingredient search; nothing else changes. Default false.
ALTER TABLE "Category" ADD COLUMN     "isNonFood" BOOLEAN NOT NULL DEFAULT false;
