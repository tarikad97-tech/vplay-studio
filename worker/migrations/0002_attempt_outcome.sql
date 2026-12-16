-- How an attempt ended, so a re-sent "finish" (e.g. after a lost response) can be told apart:
--   'recorded' : the result was saved (progress updated, reward paid if due)
--   'too_fast' : the win was rejected as faster than possible; nothing was saved
-- NULL while the attempt is open.
ALTER TABLE attempts ADD COLUMN outcome TEXT CHECK (outcome IN ('recorded', 'too_fast'));
