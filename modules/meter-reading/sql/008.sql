-- 1.12.0: every button of the menu has a right of its own. Everyone keeps the buttons they had.
SELECT split_right('{read}', 'meter-reading.mylist'), split_right('{check,assign}', 'meter-reading.all'), split_right('{meters}', 'meter-reading.list'),
       split_right('{meters}', 'meter-reading.houses'), split_right('{check}', 'meter-reading.report');
