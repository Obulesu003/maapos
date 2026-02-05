-- ============================================================================
-- MENU IMPORT - Complete Food Menu
-- Run this in Supabase SQL Editor
-- ============================================================================

-- First, get or create the outlet_id (adjust if needed)
DO $$
DECLARE
    v_outlet_id UUID;
BEGIN
    SELECT id INTO v_outlet_id FROM outlets LIMIT 1;
    
    -- Store for use in inserts
    PERFORM set_config('app.outlet_id', v_outlet_id::TEXT, false);
END $$;

-- ============================================================================
-- STEP 1: Create Categories (Skip if exists)
-- ============================================================================

INSERT INTO categories (name, sort_order)
SELECT name, sort_order FROM (VALUES
    ('Sandwich', 1),
    ('Burger', 2),
    ('Wraps', 3),
    ('Rolls', 4),
    ('Noodles', 5),
    ('Rice', 6),
    ('Fries', 7),
    ('Gravy', 8),
    ('Chicken by Kilo', 9),
    ('Hot Drinks', 10),
    ('Milk Shakes', 11),
    ('Desserts', 12),
    ('Pizza', 13),
    ('Starters', 14),
    ('Maggie', 15),
    ('Omlette', 16),
    ('Mojitos', 17)
) AS t(name, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM categories c WHERE c.name = t.name);

-- ============================================================================
-- STEP 2: Insert Products
-- ============================================================================

-- Helper: Get category ID
CREATE OR REPLACE FUNCTION get_cat_id(cat_name TEXT) RETURNS UUID AS $$
    SELECT id FROM categories WHERE name = cat_name LIMIT 1;
$$ LANGUAGE SQL;

-- ============================================================================
-- SANDWICH
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Veg Sandwich', 79, get_cat_id('Sandwich'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Sandwich', 99, get_cat_id('Sandwich'), true, (SELECT id FROM outlets LIMIT 1)),
('Egg Sandwich', 79, get_cat_id('Sandwich'), true, (SELECT id FROM outlets LIMIT 1)),
('Paneer Sandwich', 99, get_cat_id('Sandwich'), true, (SELECT id FROM outlets LIMIT 1)),
('Fish Sandwich', 99, get_cat_id('Sandwich'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- BURGER
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Mini Veg Burger', 49, get_cat_id('Burger'), true, (SELECT id FROM outlets LIMIT 1)),
('Supreme Veg Burger', 69, get_cat_id('Burger'), true, (SELECT id FROM outlets LIMIT 1)),
('Mini Chicken Burger', 79, get_cat_id('Burger'), true, (SELECT id FROM outlets LIMIT 1)),
('Supreme Chicken Burger', 99, get_cat_id('Burger'), true, (SELECT id FROM outlets LIMIT 1)),
('Mini Fish Burger', 79, get_cat_id('Burger'), true, (SELECT id FROM outlets LIMIT 1)),
('Supreme Fish Burger', 99, get_cat_id('Burger'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- WRAPS
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Veg Wrap', 79, get_cat_id('Wraps'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Wrap', 99, get_cat_id('Wraps'), true, (SELECT id FROM outlets LIMIT 1)),
('Egg Wrap', 79, get_cat_id('Wraps'), true, (SELECT id FROM outlets LIMIT 1)),
('Paneer Wrap', 99, get_cat_id('Wraps'), true, (SELECT id FROM outlets LIMIT 1)),
('Fish Wrap', 99, get_cat_id('Wraps'), true, (SELECT id FROM outlets LIMIT 1)),
('Falafel Wrap', 99, get_cat_id('Wraps'), true, (SELECT id FROM outlets LIMIT 1)),
('Chilli Garlic Potato Wrap', 89, get_cat_id('Wraps'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Seekh Kabab Wrap', 119, get_cat_id('Wraps'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- ROLLS
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Veg Roll', 79, get_cat_id('Rolls'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Roll', 99, get_cat_id('Rolls'), true, (SELECT id FROM outlets LIMIT 1)),
('Egg Roll', 79, get_cat_id('Rolls'), true, (SELECT id FROM outlets LIMIT 1)),
('Paneer Roll', 99, get_cat_id('Rolls'), true, (SELECT id FROM outlets LIMIT 1)),
('Fish Roll', 99, get_cat_id('Rolls'), true, (SELECT id FROM outlets LIMIT 1)),
('Falafel Roll', 99, get_cat_id('Rolls'), true, (SELECT id FROM outlets LIMIT 1)),
('Chilli Garlic Potato Roll', 89, get_cat_id('Rolls'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Seekh Kabab Roll', 119, get_cat_id('Rolls'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- NOODLES
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Veg Hakka Noodles', 109, get_cat_id('Noodles'), true, (SELECT id FROM outlets LIMIT 1)),
('Veg Noodles in Hot Garlic Sauce', 139, get_cat_id('Noodles'), true, (SELECT id FROM outlets LIMIT 1)),
('Veg Noodles in Schezwan Sauce', 139, get_cat_id('Noodles'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Hakka Noodles', 149, get_cat_id('Noodles'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Noodles in Schezwan Sauce', 159, get_cat_id('Noodles'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Noodles in Hot Garlic Sauce', 159, get_cat_id('Noodles'), true, (SELECT id FROM outlets LIMIT 1)),
('Paneer Noodles', 149, get_cat_id('Noodles'), true, (SELECT id FROM outlets LIMIT 1)),
('Egg Noodles', 129, get_cat_id('Noodles'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- RICE
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Veggie Fried Rice', 109, get_cat_id('Rice'), true, (SELECT id FROM outlets LIMIT 1)),
('Veggie Fried Rice in Hot Garlic Sauce', 139, get_cat_id('Rice'), true, (SELECT id FROM outlets LIMIT 1)),
('Veggie Fried Rice in Schezwan Sauce', 139, get_cat_id('Rice'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Fried Rice', 149, get_cat_id('Rice'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Fried Rice in Hot Garlic Sauce', 159, get_cat_id('Rice'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Fried Rice in Schezwan Sauce', 159, get_cat_id('Rice'), true, (SELECT id FROM outlets LIMIT 1)),
('Egg Fried Rice', 129, get_cat_id('Rice'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- FRIES
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Salted Fries', 49, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Lime & Chilli', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Sour Cream & Onion', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - BBQ', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Schezwan', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Mexican Pepper', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Spice Cheese', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Tandoori', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Butter Salt', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Spanish Tomato', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Pudina', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Manchurian', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Hot Tomato', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1)),
('Fries - Cheddar Cheese', 79, get_cat_id('Fries'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- GRAVY
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Veg Manchurian', 119, get_cat_id('Gravy'), true, (SELECT id FROM outlets LIMIT 1)),
('Chilli Chicken', 159, get_cat_id('Gravy'), true, (SELECT id FROM outlets LIMIT 1)),
('Schezwan Chicken', 169, get_cat_id('Gravy'), true, (SELECT id FROM outlets LIMIT 1)),
('Gochu Gang Chicken', 169, get_cat_id('Gravy'), true, (SELECT id FROM outlets LIMIT 1)),
('Chilli Paneer', 149, get_cat_id('Gravy'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Hot Garlic', 169, get_cat_id('Gravy'), true, (SELECT id FROM outlets LIMIT 1)),
('Paneer Butter Masala', 199, get_cat_id('Gravy'), true, (SELECT id FROM outlets LIMIT 1)),
('Paneer Makni', 199, get_cat_id('Gravy'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Makni', 199, get_cat_id('Gravy'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Butter Masala', 199, get_cat_id('Gravy'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- CHICKEN BY KILO
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Chicken Kabab (1 Kg)', 599, get_cat_id('Chicken by Kilo'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Pakoda (1 Kg)', 599, get_cat_id('Chicken by Kilo'), true, (SELECT id FROM outlets LIMIT 1)),
('Grilled Chicken (1 Kg)', 599, get_cat_id('Chicken by Kilo'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- HOT DRINKS
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Hot Chocolate', 49, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Boost', 25, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Horlicks', 25, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Badam Milk', 25, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Turmeric Milk', 19, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Large Chai', 19, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Chai', 12, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Ilaichi Chai', 19, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Cinnamon Chai', 19, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Jaggery Chai', 19, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Saffron Chai', 29, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Saffron Ilaichi', 19, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Ginger Chai', 19, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Lemon Tea', 19, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Ginger Lemon Tea', 25, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Green Tea', 19, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Hibiscus Tea', 29, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Black Coffee', 19, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1)),
('Coffee', 25, get_cat_id('Hot Drinks'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- MILK SHAKES
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Butterscotch Shake', 99, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Vanilla Shake', 59, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Banana Shake', 59, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Chocolate Shake', 79, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('KitKat Shake', 79, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Oreo Shake', 79, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Cold Coffee', 39, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Hazelnut Cold Coffee', 79, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Caramel Cold Coffee', 79, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Mocha Coffee', 79, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Irish Coffee', 79, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Mango Mastani', 129, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Strawberry Shake', 69, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Pineapple Shake', 69, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Kajoor Shake', 119, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Dry Fruit Shake', 119, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Mix Fruit Shake', 99, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Ferrero Rocher Shake', 89, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1)),
('Nutella Shake', 89, get_cat_id('Milk Shakes'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- DESSERTS
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Walnut Brownie', 69, get_cat_id('Desserts'), true, (SELECT id FROM outlets LIMIT 1)),
('Choco Lava Cake', 59, get_cat_id('Desserts'), true, (SELECT id FROM outlets LIMIT 1)),
('Death by Chocolate', 129, get_cat_id('Desserts'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- PIZZA
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Margherita Pizza', 99, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Golden Corn Pizza', 119, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Onion Pizza', 109, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Tomato Pizza', 109, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Capsicum Pizza', 119, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Mushroom Pizza', 119, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Olive Pizza', 119, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Jalapeno Pizza', 129, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Red Paprica Pizza', 129, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Black Olive Pizza', 129, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Paneer Pizza', 129, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Paneer & Onion Pizza', 139, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Onion Tomato Pizza', 129, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Onion Tomato Capsicum Pizza', 139, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Onion Capsicum Pizza', 129, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Capsicum Tomato Pizza', 129, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Onion Corn Pizza', 129, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Chicken Pizza', 149, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Tandoori Paneer Pizza', 169, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Tandoori Chicken Pizza', 169, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1)),
('Farm House Pizza', 169, get_cat_id('Pizza'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- STARTERS
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id, description) VALUES
('Chilli Garlic Potato Shots', 69, get_cat_id('Starters'), true, (SELECT id FROM outlets LIMIT 1), '10 pcs'),
('Falafel', 99, get_cat_id('Starters'), true, (SELECT id FROM outlets LIMIT 1), '8 pcs'),
('Cheese Corn Nuggets', 120, get_cat_id('Starters'), true, (SELECT id FROM outlets LIMIT 1), '8 pcs'),
('Veg Spring Roll', 120, get_cat_id('Starters'), true, (SELECT id FROM outlets LIMIT 1), '8 pcs'),
('Fish Pops', 99, get_cat_id('Starters'), true, (SELECT id FROM outlets LIMIT 1), '10 pcs'),
('Crispy Corn', 149, get_cat_id('Starters'), true, (SELECT id FROM outlets LIMIT 1), '200 gm'),
('Potato Chilli', 149, get_cat_id('Starters'), true, (SELECT id FROM outlets LIMIT 1), NULL),
('Chicken Lollipop', 159, get_cat_id('Starters'), true, (SELECT id FROM outlets LIMIT 1), '4 pcs'),
('Chicken Wings', 159, get_cat_id('Starters'), true, (SELECT id FROM outlets LIMIT 1), NULL);

-- ============================================================================
-- MAGGIE
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Plain Maggie', 35, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Egg Maggie', 60, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Veg Maggie', 60, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Cheese Maggie', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Cheese Corn Maggie', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Paneer Maggie', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Lime & Chilli', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Sour Cream & Onion', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - BBQ', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Schezwan', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Mexican Pepper', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Spice Cheese', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Tandoori', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Butter Salt', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Spanish Tomato', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Pudina', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Manchurian', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Hot Tomato', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1)),
('Maggie - Cheddar Cheese', 70, get_cat_id('Maggie'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- OMELETTE
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Plain Omelette', 40, get_cat_id('Omlette'), true, (SELECT id FROM outlets LIMIT 1)),
('Veg Omelette', 50, get_cat_id('Omlette'), true, (SELECT id FROM outlets LIMIT 1)),
('Bread Omelette', 50, get_cat_id('Omlette'), true, (SELECT id FROM outlets LIMIT 1)),
('Veg Bread Omelette', 60, get_cat_id('Omlette'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- MOJITOS
-- ============================================================================
INSERT INTO products (name, price, category_id, is_available, outlet_id) VALUES
('Normal Mojito', 49, get_cat_id('Mojitos'), true, (SELECT id FROM outlets LIMIT 1)),
('Peach Mojito', 79, get_cat_id('Mojitos'), true, (SELECT id FROM outlets LIMIT 1)),
('Spicy Mango Mojito', 79, get_cat_id('Mojitos'), true, (SELECT id FROM outlets LIMIT 1)),
('Bubble Gum Mojito', 79, get_cat_id('Mojitos'), true, (SELECT id FROM outlets LIMIT 1)),
('Green Apple Mojito', 79, get_cat_id('Mojitos'), true, (SELECT id FROM outlets LIMIT 1)),
('Blue Curacao Mojito', 79, get_cat_id('Mojitos'), true, (SELECT id FROM outlets LIMIT 1)),
('Watermelon Mojito', 79, get_cat_id('Mojitos'), true, (SELECT id FROM outlets LIMIT 1)),
('Ice Tea', 79, get_cat_id('Mojitos'), true, (SELECT id FROM outlets LIMIT 1)),
('Caramel Mojito', 79, get_cat_id('Mojitos'), true, (SELECT id FROM outlets LIMIT 1)),
('Irish Creme Mojito', 79, get_cat_id('Mojitos'), true, (SELECT id FROM outlets LIMIT 1)),
('Hazelnut Mojito', 79, get_cat_id('Mojitos'), true, (SELECT id FROM outlets LIMIT 1));

-- ============================================================================
-- CLEANUP: Drop helper function
-- ============================================================================
DROP FUNCTION IF EXISTS get_cat_id(TEXT);

-- ============================================================================
-- DONE!
-- ============================================================================
SELECT 'MENU IMPORT COMPLETE - ' || COUNT(*) || ' products added' AS status FROM products WHERE created_at > NOW() - INTERVAL '5 minutes';
