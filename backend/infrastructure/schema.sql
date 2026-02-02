-- =============================================
-- Petpooja Ecosystem: Core Schema + Modifiers
-- =============================================

-- 1. Multi-Tenancy
CREATE TABLE Tenants (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    business_name NVARCHAR(200) NOT NULL,
    created_at DATETIME2 DEFAULT SYSUTCDATETIME()
);

-- 2. Catalog
CREATE TABLE Categories (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    tenant_id UNIQUEIDENTIFIER REFERENCES Tenants(id),
    name NVARCHAR(100) NOT NULL
);

CREATE TABLE Products (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    tenant_id UNIQUEIDENTIFIER REFERENCES Tenants(id),
    category_id UNIQUEIDENTIFIER REFERENCES Categories(id),
    name NVARCHAR(200) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    is_veg BIT DEFAULT 1
);

-- 3. Modifiers (Option C - Enterprise Billing)
CREATE TABLE ModifierGroups (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    tenant_id UNIQUEIDENTIFIER REFERENCES Tenants(id),
    name NVARCHAR(100) NOT NULL, -- e.g., "Choose Crust", "Add Toppings"
    min_selection INT DEFAULT 0, -- 0 = Optional, 1 = Mandatory
    max_selection INT DEFAULT 1  -- 1 = Radio, >1 = Checkbox
);

CREATE TABLE Modifiers (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    group_id UNIQUEIDENTIFIER REFERENCES ModifierGroups(id),
    name NVARCHAR(100) NOT NULL, -- e.g., "Cheese Burst"
    price_extra DECIMAL(10, 2) DEFAULT 0.00
);

-- Link Product -> ModifierGroup (Many-to-Many)
CREATE TABLE ProductModifierMaps (
    product_id UNIQUEIDENTIFIER REFERENCES Products(id),
    group_id UNIQUEIDENTIFIER REFERENCES ModifierGroups(id),
    sort_order INT DEFAULT 0,
    PRIMARY KEY (product_id, group_id)
);

-- 4. Orders
CREATE TABLE Orders (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    tenant_id UNIQUEIDENTIFIER REFERENCES Tenants(id),
    table_no NVARCHAR(20),
    total_amount DECIMAL(10, 2) DEFAULT 0.00,
    status NVARCHAR(50) DEFAULT 'Placed', -- Placed, KOT_Printed, Completed
    created_at DATETIME2 DEFAULT SYSUTCDATETIME()
);

CREATE TABLE OrderItems (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    order_id UNIQUEIDENTIFIER REFERENCES Orders(id),
    product_id UNIQUEIDENTIFIER REFERENCES Products(id),
    name NVARCHAR(200) NOT NULL, -- Snapshot name
    qty INT NOT NULL,
    base_price DECIMAL(10, 2) NOT NULL
);

-- Track selected modifiers for an item
CREATE TABLE OrderItemModifiers (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    order_item_id UNIQUEIDENTIFIER REFERENCES OrderItems(id),
    modifier_id UNIQUEIDENTIFIER REFERENCES Modifiers(id),
    name NVARCHAR(200) NOT NULL, -- Snapshot name
    price_extra DECIMAL(10, 2) NOT NULL
);
