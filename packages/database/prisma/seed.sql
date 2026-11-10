BEGIN;

INSERT INTO
    "supported_languages" ("code", "name")
VALUES
    ('en', 'English'),
    ('hi', 'Hindi'),
    ('bn', 'Bengali'),
    ('ta', 'Tamil'),
    ('te', 'Telugu') ON CONFLICT ("code") DO
UPDATE
SET
    "name" = EXCLUDED."name";

COMMIT;
