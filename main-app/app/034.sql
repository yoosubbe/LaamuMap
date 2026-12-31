-- 2.27.0: 30 more types of businesses, each with its own picture. Those that are there keep their type.
ALTER TABLE businesses
  DROP CONSTRAINT businesses_type_check,
  ADD CONSTRAINT businesses_type_check CHECK (type IN ('cafe','cornercafe','restaurant','takeaway','bakery','shop','cornershop','grocery','general','retail','supermarket','market','fish','plants','hardware','clothes','phones','electronics','furniture','fuel','garage','workshop','carpentry','tailor','laundry','salon','pharmacy','guesthouse','gym','bank','power','utilities','boats','other','place'));
