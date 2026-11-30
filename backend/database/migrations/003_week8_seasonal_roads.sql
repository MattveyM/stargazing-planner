-- Week 8: seasonal road closures (from stakeholder feedback: my #1 November pick was a road closed for winter).
-- open_from_month / open_to_month = the months the road is USUALLY open at night (1 = Jan, 12 = Dec).
-- Both empty = open all year. These are typical seasons from park and highway info, not live road status,
-- so the app says "usually closed" and still tells people to check before they go.
-- Safe to run more than once.
SET client_min_messages = warning;

ALTER TABLE sites
    ADD COLUMN IF NOT EXISTS open_from_month SMALLINT CHECK (open_from_month BETWEEN 1 AND 12),
    ADD COLUMN IF NOT EXISTS open_to_month   SMALLINT CHECK (open_to_month BETWEEN 1 AND 12);

UPDATE sites AS s SET open_from_month = v.open_from, open_to_month = v.open_to
FROM (VALUES
    ('Hurricane Ridge',               5, 10),  -- winter access is limited and daytime only
    ('Mount Pilchuck Road',           6, 10),  -- upper road closes in winter
    ('Artist Point',                  7,  9),  -- mid-summer to early fall
    ('Washington Pass Overlook',      5, 10),  -- SR 20 usually closed Nov to Apr
    ('Mount Rainier - Sunrise',       7,  9),  -- roughly July to early October
    ('Mount Rainier - Paradise',      5, 10),  -- winter gate hours block night access
    ('Mount St. Helens - Windy Ridge',7, 10),  -- Forest Road 99 closed in winter
    ('Trillium Lake',                 6, 10),  -- snow-park route in winter
    ('Pine Mountain Observatory',     5,  9)   -- gravel road, late spring to early fall
) AS v(name, open_from, open_to)
WHERE s.name = v.name;
