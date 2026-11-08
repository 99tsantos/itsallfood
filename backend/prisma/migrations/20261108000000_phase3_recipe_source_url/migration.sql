-- Phase 3 (recipe import): store where an imported recipe came from.
-- Nullable: every pre-import recipe keeps null, and pasted imports have no URL.
ALTER TABLE "Recipe" ADD COLUMN     "sourceUrl" TEXT;
