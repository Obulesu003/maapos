-- Run this in Supabase SQL Editor to ensure columns for images and pricing exist

-- 1. Products Table Updates
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS image_url TEXT,
ADD COLUMN IF NOT EXISTS price_per_piece DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS pieces_per_pack INT DEFAULT 1,
ADD COLUMN IF NOT EXISTS night_surcharge_rs DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS pack_variations JSONB DEFAULT '[]'::jsonb;

-- 2. Stock Items Table Updates
ALTER TABLE stock_items 
ADD COLUMN IF NOT EXISTS image_url TEXT,
ADD COLUMN IF NOT EXISTS price_per_piece DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS pieces_per_pack INT DEFAULT 1,
ADD COLUMN IF NOT EXISTS night_surcharge_rs DECIMAL(10,2) DEFAULT 0;
