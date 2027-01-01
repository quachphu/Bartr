-- Made-up settings for a computer. Never for a hosted project.
update app.campuses set is_open = true where short_name = 'CSULB';
insert into app.policy_versions (document, version) values
  ('terms', 'draft'), ('guidelines', 'draft'), ('privacy', 'draft');
insert into app.campus_places (campus_id, name, note, area, position)
select id, place.name, place.note, place.area, place.position
from app.campuses
cross join (values
  ('Library entrance', 'Open until 10:00 PM', 'Center', 1),
  ('Student union, first floor', 'Tables and good light', 'Center', 2),
  ('Recreation center lobby', 'Staff at the desk', 'North', 3),
  ('Campus bookstore', 'Next to the bus stop', 'Center', 4)
) as place (name, note, area, position)
where short_name = 'CSULB';
-- These are not the prices of BARTR. They only fill the screens.
insert into app.price_rules (kind, percent_hundredths, fixed_cents) values
  ('purchase', 1000, 100), ('loan', 0, 300), ('withdrawal', 0, 200);
