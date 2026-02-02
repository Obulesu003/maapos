export const PRODUCT_DATABASE = [
    // Cigarettes - Comprehensive Indian Market Database with Variety-Specific Images
    {
        brand: 'Marlboro',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 22,
        piecesPerPack: 20,
        variants: ['Red', 'Gold', 'Advance', 'Double Burst', 'Fuse Beyond', 'Compact', 'Ice Burst'],
        images: {
            'Advance': 'https://www.bigbasket.com/media/uploads/p/l/40108343_2-marlboro-gold-cigarettes.jpg', // Placeholders that are more likely to work
            'Gold': 'https://upload.wikimedia.org/wikipedia/commons/e/e0/Pack_of_Marlboro_Gold_Soft_Pack.jpg',
            'Red': 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/01/Marlboro_Red_Pack.jpg/800px-Marlboro_Red_Pack.jpg',
            'Ice Burst': 'https://blinkit.com/images/products/marlboro-ice-burst.jpg',
            'default': 'https://upload.wikimedia.org/wikipedia/commons/e/e0/Pack_of_Marlboro_Gold_Soft_Pack.jpg'
        }
    },
    {
        brand: 'Classic',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 22,
        piecesPerPack: 20,
        variants: ['Regular', 'Milds', 'Ultra Milds', 'Connect', 'Ice Burst'],
        images: {
            'Regular': 'https://5.imimg.com/data5/SELLER/Default/2021/3/YK/YF/XP/124355555/classic-regular-cigarette-500x500.jpg',
            'Milds': 'https://5.imimg.com/data5/SELLER/Default/2021/3/YK/YF/XP/124355555/classic-regular-cigarette-500x500.jpg',
            'default': 'https://5.imimg.com/data5/SELLER/Default/2021/3/YK/YF/XP/124355555/classic-regular-cigarette-500x500.jpg'
        }
    },
    {
        brand: 'Gold Flake',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 22,
        piecesPerPack: 10,
        variants: ['Kings', 'Lights', 'Super Star', 'Indie Mint'],
        images: {
            'Kings': 'https://5.imimg.com/data5/ANDROID/Default/2021/2/PE/QX/YH/122555555/product-jpeg-500x500.jpg',
            'default': 'https://5.imimg.com/data5/ANDROID/Default/2021/2/PE/QX/YH/122555555/product-jpeg-500x500.jpg'
        }
    },
    { brand: 'Wills', category: 'Cigarettes', unit: 'pack', pricePerPiece: 12, piecesPerPack: 10, variants: ['Navy Cut', 'Classic', 'Insignia'], images: { 'default': 'https://5.imimg.com/data5/SELLER/Default/2021/3/YK/YF/XP/124355555/classic-regular-cigarette-500x500.jpg' } },
    { brand: 'Dunhill', category: 'Cigarettes', unit: 'pack', pricePerPiece: 30, piecesPerPack: 20, variants: ['International', 'Switch'], images: { 'default': 'https://upload.wikimedia.org/wikipedia/commons/b/b3/Dunhill_Pack.jpg' } },
];
