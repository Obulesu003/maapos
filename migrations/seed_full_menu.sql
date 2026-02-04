-- SEED FULL MENU
-- Run this in Supabase SQL Editor

-- 1. Helper: Get Main Outlet ID
DO $$
DECLARE
    v_outlet_id UUID;
    v_cat_sandwich UUID;
    v_cat_burger UUID;
    v_cat_wraps UUID;
    v_cat_rolls UUID;
    v_cat_noodles UUID;
    v_cat_rice UUID;
    v_cat_fries UUID;
    v_cat_gravy UUID;
    v_cat_chicken_kilo UUID;
    v_cat_hot_drinks UUID;
    v_cat_milkshakes UUID;
    v_cat_desserts UUID;
    v_cat_pizza UUID;
    
    -- Function to get category UUID
    v_mod_group_burger_veg UUID;
    v_mod_group_burger_nonveg UUID;

BEGIN
    -- Get Outlet
    SELECT id INTO v_outlet_id FROM outlets LIMIT 1;

    -- ============================================
    -- CATEGORIES
    -- ============================================
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Sandwich', 1) RETURNING id INTO v_cat_sandwich;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Burger', 2) RETURNING id INTO v_cat_burger;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Wraps', 3) RETURNING id INTO v_cat_wraps;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Rolls', 4) RETURNING id INTO v_cat_rolls;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Noodles', 5) RETURNING id INTO v_cat_noodles;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Rice', 6) RETURNING id INTO v_cat_rice;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Fries', 7) RETURNING id INTO v_cat_fries;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Gravy', 8) RETURNING id INTO v_cat_gravy;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Chicken by Kilo', 9) RETURNING id INTO v_cat_chicken_kilo;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Hot Drinks', 10) RETURNING id INTO v_cat_hot_drinks;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Milk Shakes', 11) RETURNING id INTO v_cat_milkshakes;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Desserts', 12) RETURNING id INTO v_cat_desserts;
    
    INSERT INTO categories (outlet_id, name, sort_order) VALUES 
    (v_outlet_id, 'Pizza', 13) RETURNING id INTO v_cat_pizza;


    -- ============================================
    -- MODIFIER GROUPS (For Burgers)
    -- ============================================
    -- Veg Combo adds 70 (119-49=70, 139-69=70)
    INSERT INTO modifier_groups (outlet_id, name, min_select, max_select) 
    VALUES (v_outlet_id, 'Burger Meal (Veg)', 1, 1) 
    RETURNING id INTO v_mod_group_burger_veg;

    INSERT INTO modifier_options (group_id, name, price, sort_order) VALUES
    (v_mod_group_burger_veg, 'Regular', 0, 1),
    (v_mod_group_burger_veg, 'Combo', 70, 2);

    -- Non-Veg Combo adds 60 (139-79=60, 159-99=60)
    INSERT INTO modifier_groups (outlet_id, name, min_select, max_select) 
    VALUES (v_outlet_id, 'Burger Meal (Non-Veg)', 1, 1) 
    RETURNING id INTO v_mod_group_burger_nonveg;

    INSERT INTO modifier_options (group_id, name, price, sort_order) VALUES
    (v_mod_group_burger_nonveg, 'Regular', 0, 1),
    (v_mod_group_burger_nonveg, 'Combo', 60, 2);


    -- ============================================
    -- PRODUCTS
    -- ============================================

    -- SANDWICH
    INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES
    (v_outlet_id, v_cat_sandwich, 'Veg Sandwich', 79, true),
    (v_outlet_id, v_cat_sandwich, 'Chicken Sandwich', 99, false),
    (v_outlet_id, v_cat_sandwich, 'Egg Sandwich', 79, false),
    (v_outlet_id, v_cat_sandwich, 'Paneer Sandwich', 99, true),
    (v_outlet_id, v_cat_sandwich, 'Fish Sandwich', 99, false);

    -- BURGERS (With Links to Modifiers)
    -- Mini Veg
    WITH p AS (INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES (v_outlet_id, v_cat_burger, 'Mini Veg Burger', 49, true) RETURNING id)
    INSERT INTO product_modifiers (product_id, group_id) SELECT id, v_mod_group_burger_veg FROM p;

    -- Supreme Veg
    WITH p AS (INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES (v_outlet_id, v_cat_burger, 'Supreme Veg Burger', 69, true) RETURNING id)
    INSERT INTO product_modifiers (product_id, group_id) SELECT id, v_mod_group_burger_veg FROM p;

    -- Mini Chicken
    WITH p AS (INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES (v_outlet_id, v_cat_burger, 'Mini Chicken Burger', 79, false) RETURNING id)
    INSERT INTO product_modifiers (product_id, group_id) SELECT id, v_mod_group_burger_nonveg FROM p;

    -- Supreme Chicken
    WITH p AS (INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES (v_outlet_id, v_cat_burger, 'Supreme Chicken Burger', 99, false) RETURNING id)
    INSERT INTO product_modifiers (product_id, group_id) SELECT id, v_mod_group_burger_nonveg FROM p;

    -- Mini Fish
    WITH p AS (INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES (v_outlet_id, v_cat_burger, 'Mini Fish Burger', 79, false) RETURNING id)
    INSERT INTO product_modifiers (product_id, group_id) SELECT id, v_mod_group_burger_nonveg FROM p;

    -- Supreme Fish
    WITH p AS (INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES (v_outlet_id, v_cat_burger, 'Supreme Fish Burger', 99, false) RETURNING id)
    INSERT INTO product_modifiers (product_id, group_id) SELECT id, v_mod_group_burger_nonveg FROM p;

    -- WRAPS
    INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES
    (v_outlet_id, v_cat_wraps, 'Veg Wrap', 79, true),
    (v_outlet_id, v_cat_wraps, 'Chicken Wrap', 99, false),
    (v_outlet_id, v_cat_wraps, 'Egg Wrap', 79, false),
    (v_outlet_id, v_cat_wraps, 'Paneer Wrap', 99, true),
    (v_outlet_id, v_cat_wraps, 'Fish Wrap', 99, false),
    (v_outlet_id, v_cat_wraps, 'Falafel Wrap', 99, true),
    (v_outlet_id, v_cat_wraps, 'Chilli Garlic Potato Wrap', 89, true),
    (v_outlet_id, v_cat_wraps, 'Chicken Seek Kabab Wrap', 119, false);

    -- ROLLS
    INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES
    (v_outlet_id, v_cat_rolls, 'Veg Roll', 79, true),
    (v_outlet_id, v_cat_rolls, 'Chicken Roll', 99, false),
    (v_outlet_id, v_cat_rolls, 'Egg Roll', 79, false),
    (v_outlet_id, v_cat_rolls, 'Paneer Roll', 99, true),
    (v_outlet_id, v_cat_rolls, 'Fish Roll', 99, false),
    (v_outlet_id, v_cat_rolls, 'Falafel Roll', 99, true),
    (v_outlet_id, v_cat_rolls, 'Chilli Garlic Potato Roll', 89, true),
    (v_outlet_id, v_cat_rolls, 'Chicken Seek Kabab Roll', 119, false);

    -- NOODLES
    INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES
    (v_outlet_id, v_cat_noodles, 'Veg Hakka Noodles', 109, true),
    (v_outlet_id, v_cat_noodles, 'Veg Noodles in Hot Garlic Sauce', 139, true),
    (v_outlet_id, v_cat_noodles, 'Veg Noodles in Schezwan Sauce', 139, true),
    (v_outlet_id, v_cat_noodles, 'Chicken Hakka Noodles', 149, false),
    (v_outlet_id, v_cat_noodles, 'Chicken Noodles in Schezwan Sauce', 159, false),
    (v_outlet_id, v_cat_noodles, 'Chicken Noodles in Hot Garlic Sauce', 159, false),
    (v_outlet_id, v_cat_noodles, 'Paneer Noodles', 149, true),
    (v_outlet_id, v_cat_noodles, 'Egg Noodles', 129, false);

    -- RICE
    INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES
    (v_outlet_id, v_cat_rice, 'Veggie Rice', 109, true),
    (v_outlet_id, v_cat_rice, 'Veggie Fried Rice in Hot Garlic Sauce', 139, true),
    (v_outlet_id, v_cat_rice, 'Veggie Fried Rice in Schezwan Sauce', 139, true),
    (v_outlet_id, v_cat_rice, 'Chicken Fried Rice', 149, false),
    (v_outlet_id, v_cat_rice, 'Chicken Fried Rice in Hot Garlic Sauce', 159, false),
    (v_outlet_id, v_cat_rice, 'Chicken Fried Rice in Schezwan Sauce', 159, false),
    (v_outlet_id, v_cat_rice, 'Egg Rice', 129, false);

    -- FRIES
    INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES
    (v_outlet_id, v_cat_fries, 'Salted Fries', 49, true),
    (v_outlet_id, v_cat_fries, 'Flavored Fries', 79, true);

    -- GRAVY
    INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES
    (v_outlet_id, v_cat_gravy, 'Veg Manchurian', 119, true),
    (v_outlet_id, v_cat_gravy, 'Chilli Chicken', 159, false),
    (v_outlet_id, v_cat_gravy, 'Schezwan Chicken', 169, false),
    (v_outlet_id, v_cat_gravy, 'Gochujang Chicken', 169, false),
    (v_outlet_id, v_cat_gravy, 'Chilli Paneer', 149, true),
    (v_outlet_id, v_cat_gravy, 'Chicken Hot Garlic', 169, false),
    (v_outlet_id, v_cat_gravy, 'Paneer Butter Masala', 199, true),
    (v_outlet_id, v_cat_gravy, 'Paneer Makhani', 199, true),
    (v_outlet_id, v_cat_gravy, 'Chicken Makhani', 199, false),
    (v_outlet_id, v_cat_gravy, 'Chicken Butter Masala', 199, false);

    -- CHICKEN BY KILO
    INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES
    (v_outlet_id, v_cat_chicken_kilo, 'Kabab', 599, false),
    (v_outlet_id, v_cat_chicken_kilo, 'Pakoda', 599, false),
    (v_outlet_id, v_cat_chicken_kilo, 'Grill', 599, false);

    -- HOT DRINKS
    INSERT INTO products (outlet_id, category_id, name, price, kitchen_station) VALUES
    (v_outlet_id, v_cat_hot_drinks, 'Hot Chocolate', 49, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Boost', 25, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Horlicks', 25, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Badam Milk', 25, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Turmeric Milk', 19, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Large Chai', 19, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Chai', 12, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Ilaichi Chai', 19, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Cinnamon Chai', 19, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Jaggery Chai', 19, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Saffron Chai', 29, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Saffron Ilaichi Chai', 19, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Ginger Chai', 19, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Lemon Tea', 19, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Ginger Lemon Tea', 25, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Green Tea', 19, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Hibiscus Tea', 29, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Black Coffee', 19, 'bar'),
    (v_outlet_id, v_cat_hot_drinks, 'Coffee', 25, 'bar');

    -- MILK SHAKES
    INSERT INTO products (outlet_id, category_id, name, price, kitchen_station) VALUES
    (v_outlet_id, v_cat_milkshakes, 'Butterscotch', 99, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Vanilla', 59, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Banana Shake', 59, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Chocolate', 79, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Kitkat', 79, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Oreo', 79, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Cold Coffee', 39, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Mango Mastani', 129, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Strawberry', 69, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Pineapple', 69, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Kajoor (Date)', 119, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Dry Fruit', 119, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Mix Fruit', 99, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Hazelnut', 79, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Caramel', 79, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Mocha', 79, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Iris', 79, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Ferrero Rocher', 89, 'bar'),
    (v_outlet_id, v_cat_milkshakes, 'Nutella Shake', 89, 'bar');

    -- DESSERTS
    INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES
    (v_outlet_id, v_cat_desserts, 'Walnut Brownie', 69, false), 
    (v_outlet_id, v_cat_desserts, 'Choco Lava Cake', 59, false),
    (v_outlet_id, v_cat_desserts, 'Death by Chocolate', 129, false);

    -- PIZZA
    INSERT INTO products (outlet_id, category_id, name, price, is_veg) VALUES
    (v_outlet_id, v_cat_pizza, 'Margherita', 99, true),
    (v_outlet_id, v_cat_pizza, 'Golden Corn', 119, true),
    (v_outlet_id, v_cat_pizza, 'Onion Pizza', 109, true),
    (v_outlet_id, v_cat_pizza, 'Tomato Pizza', 109, true),
    (v_outlet_id, v_cat_pizza, 'Capsicum', 119, true),
    (v_outlet_id, v_cat_pizza, 'Mushroom', 119, true),
    (v_outlet_id, v_cat_pizza, 'Olive', 119, true),
    (v_outlet_id, v_cat_pizza, 'Jalapeno', 129, true),
    (v_outlet_id, v_cat_pizza, 'Red Peprica', 129, true),
    (v_outlet_id, v_cat_pizza, 'Black Olive', 129, true),
    (v_outlet_id, v_cat_pizza, 'Paneer Pizza', 129, true),
    (v_outlet_id, v_cat_pizza, 'Paneer and Onion', 139, true),
    (v_outlet_id, v_cat_pizza, 'Onion Tomato', 129, true),
    (v_outlet_id, v_cat_pizza, 'Onion Tomato Capsicum', 139, true),
    (v_outlet_id, v_cat_pizza, 'Onion Capsicum', 129, true),
    (v_outlet_id, v_cat_pizza, 'Capsicum Tomato', 129, true),
    (v_outlet_id, v_cat_pizza, 'Onion Corn', 129, true),
    (v_outlet_id, v_cat_pizza, 'Chicken Pizza', 149, false),
    (v_outlet_id, v_cat_pizza, 'Tandoori Paneer', 169, true),
    (v_outlet_id, v_cat_pizza, 'Tandoori Chicken', 169, false),
    (v_outlet_id, v_cat_pizza, 'Farm House', 169, true);

END $$;
