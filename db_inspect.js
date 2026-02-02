const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

// Load env from the web dashboard app
dotenv.config({ path: path.join(__dirname, 'apps/web_dashboard/.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials in .env.local');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function inspect() {
    console.log('--- Inspecting Cigarettes Category ---');

    // 1. Get the category
    const { data: cat } = await supabase.from('categories')
        .select('id, name')
        .ilike('name', '%Cigarette%')
        .maybeSingle();

    if (!cat) {
        console.log('Category not found');
        return;
    }
    console.log(`Found Category: ${cat.name} (${cat.id})`);

    // 2. Get products
    const { data: prods } = await supabase.from('products')
        .select('*')
        .eq('category_id', cat.id);

    if (!prods) {
        console.log('No products found');
        return;
    }

    console.log(`Total Products: ${prods.length}`);
    console.log('| Name | Available | Image | Variations |');
    console.log('| --- | --- | --- | --- |');
    prods.forEach(p => {
        const variations = p.pack_variations ? JSON.stringify(p.pack_variations) : 'None';
        const img = p.image_url ? (p.image_url.length > 30 ? p.image_url.substring(0, 30) + '...' : p.image_url) : 'MISSING';
        console.log(`| ${p.name} | ${p.is_available} | ${img} | ${variations} |`);
    });

    console.log('\n--- Active Stock Items for Cigarettes ---');
    const { data: stock } = await supabase.from('stock_items')
        .select('*')
        .eq('is_active', true)
        .ilike('category', '%Cigarette%');

    if (stock) {
        stock.forEach(s => {
            console.log(`- ${s.name} (ID: ${s.id}, Price: ${s.sell_price})`);
        });
    }
}

inspect();
