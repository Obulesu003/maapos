// Base URLs for convenience
const SUTTA = 'https://cdn.dotpe.in/longtail/store-items/8498388';
const PUFF = 'https://www.therollnpuff.com/cdn/shop';
const WIKI = 'https://commons.wikimedia.org/wiki/Special:FilePath';
const WU = 'https://upload.wikimedia.org/wikipedia/commons';

export const PRODUCT_DATABASE = [

    // ─── ITC BRANDS ───────────────────────────────────────────────

    {
        brand: 'Gold Flake',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 12,
        piecesPerPack: 10,
        variants: ['Kings', 'Lights', 'Small', 'Super Star', 'Premium Lights', 'Indie Mint'],
        images: {
            'Kings':          'https://www.driftbasket.com/wp-content/uploads/2024/05/IND_MUM_H1_015_4.jpg',
            'Lights':         'https://blinkit.com/cdn-cgi/image/f=auto,fit=cover,q=80,w=300,h=300/rms/media/products/Gold_Flake_KIngs_Lights.jpg',
            'Small':          'https://www.driftbasket.com/wp-content/uploads/2024/05/IND_MUM_H1_015_4.jpg',
            'Super Star':     `${WIKI}/Gold_flake_superster_cigarette.jpg`,
            'Premium Lights': 'https://www.driftbasket.com/wp-content/uploads/2024/05/IND_MUM_H1_015_4.jpg',
            'Indie Mint':     'https://www.driftbasket.com/wp-content/uploads/2024/05/IND_MUM_H1_015_4.jpg',
            'default':        'https://www.driftbasket.com/wp-content/uploads/2024/05/IND_MUM_H1_015_4.jpg',
        }
    },
    {
        brand: 'Classic',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 22,
        piecesPerPack: 20,
        variants: ['Regular', 'Milds', 'Ultra Milds', 'Connect', 'Ice Burst', 'Compact'],
        images: {
            'Regular':    `${SUTTA}/sz5iLGp4.webp`,
            'Milds':      `${SUTTA}/k0FjXm6Y.webp`,
            'Ultra Milds':`${SUTTA}/k0FjXm6Y.webp`,
            'Connect':    `${SUTTA}/Rw46280Z.webp`,
            'Ice Burst':  `${SUTTA}/Rw46280Z.webp`,
            'Compact':    `${SUTTA}/sz5iLGp4.webp`,
            'default':    `${SUTTA}/sz5iLGp4.webp`,
        }
    },
    {
        brand: 'Wills',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 12,
        piecesPerPack: 10,
        variants: ['Regular', 'Filter', 'Plain'],
        images: {
            'Regular': 'https://onlinealcohol.in/storage/2020/09/Wills-Navy-Cut.jpg',
            'Filter':  'https://onlinealcohol.in/storage/2020/09/Wills-Navy-Cut.jpg',
            'Plain':   'https://onlinealcohol.in/storage/2020/09/Wills-Navy-Cut.jpg',
            'default': 'https://onlinealcohol.in/storage/2020/09/Wills-Navy-Cut.jpg',
        }
    },
    {
        brand: 'India Kings',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 25,
        piecesPerPack: 20,
        variants: ['Regular', 'Slims'],
        images: {
            'Regular': `${SUTTA}/5djIXz4Q.webp`,
            'Slims':   `${SUTTA}/5djIXz4Q.webp`,
            'default': `${SUTTA}/5djIXz4Q.webp`,
        }
    },
    {
        brand: 'Bristol',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 10,
        piecesPerPack: 10,
        variants: ['Regular', 'Filter', 'Plain'],
        images: {
            'default': `${WIKI}/Gold_Flake_pack_of_10.JPG`,
        }
    },
    {
        brand: 'Capstan',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 10,
        piecesPerPack: 10,
        variants: ['Navy Cut', 'Plain', 'Medium'],
        images: {
            'default': `${WIKI}/Capstan_cigarettes_tin,_WD%26HO_Wills.JPG`,
        }
    },
    // ─── GODFREY PHILLIPS INDIA ───────────────────────────────────
    {
        brand: 'Four Square',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 9,
        piecesPerPack: 10,
        variants: ['Regular', 'Kings', 'Lights', 'Slims', 'Premium'],
        images: {
            'Regular': `${WIKI}/Dobie%27s_Four_Square_cigarettes.JPG`,
            'Kings':   `${WIKI}/Dobie%27s_Four_Square_cigarettes.JPG`,
            'Lights':  `${WIKI}/Dobie%27s_Four_Square_cigarettes.JPG`,
            'Slims':   `${WIKI}/Dobie%27s_Four_Square_cigarettes.JPG`,
            'Premium': `${WIKI}/Dobie%27s_Four_Square_cigarettes.JPG`,
            'default': `${WIKI}/Dobie%27s_Four_Square_cigarettes.JPG`,
        }
    },
    {
        brand: 'Red & White',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 8,
        piecesPerPack: 10,
        variants: ['Regular', 'Milds', 'Filter'],
        images: {
            'default': `${WIKI}/Gold_Flake_pack_of_10.JPG`,
        }
    },
    {
        brand: 'Cavanders',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 8,
        piecesPerPack: 10,
        variants: ['Regular', 'Filter'],
        images: {
            'default': `${WIKI}/Gold_Flake_pack_of_10.JPG`,
        }
    },
    {
        brand: 'Jaisalmer',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 22,
        piecesPerPack: 20,
        variants: ['Regular', 'Gold'],
        images: {
            'default': `${WIKI}/Gold_Flake_pack_of_10.JPG`,
        }
    },
    {
        brand: 'Panama',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 10,
        piecesPerPack: 10,
        variants: ['Regular', 'Lights', 'De Luxe'],
        images: {
            'default': `${WIKI}/Gold_Flake_pack_of_10.JPG`,
        }
    },
    {
        brand: 'Chancellor',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 20,
        piecesPerPack: 20,
        variants: ['Regular'],
        images: {
            'default': `${WIKI}/Gold_Flake_pack_of_10.JPG`,
        }
    },
    // ─── VST INDUSTRIES ───────────────────────────────────────────

    {
        brand: 'Charminar',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 7,
        piecesPerPack: 10,
        variants: ['Regular', 'Filter'],
        images: {
            'default': `${WIKI}/Gold_Flake_pack_of_10.JPG`,
        }
    },
    {
        brand: 'Charms',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 8,
        piecesPerPack: 10,
        variants: ['Regular', 'Lights', 'Classic'],
        images: {
            'default': `${WIKI}/Gold_Flake_pack_of_10.JPG`,
        }
    },
    {
        brand: 'Scissors',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 7,
        piecesPerPack: 10,
        variants: ['Regular', 'Filter'],
        images: {
            'default': `${WIKI}/Gold_Flake_pack_of_10.JPG`,
        }
    },
    {
        brand: 'Total',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 6,
        piecesPerPack: 10,
        variants: ['Regular'],
        images: {
            'Regular': `${SUTTA}/GDu8EogO.webp`,
            'default': `${SUTTA}/GDu8EogO.webp`,
        }
    },

    // ─── PHILIP MORRIS INTERNATIONAL ─────────────────────────────

    {
        brand: 'Marlboro',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 22,
        piecesPerPack: 20,
        variants: ['Red', 'Gold', 'Lights', 'Advance', 'Double Burst', 'Fuse Beyond', 'Compact', 'Ice Burst', 'Filter Plus'],
        images: {
            'Red':          `${PUFF}/files/10834332-851e-4e3b-8f02-25b3e46741ac.webp?v=1702812088`,
            'Gold':         `${PUFF}/files/WhatsApp-Image-2022-07-22-at-4.42.01-PM.jpg?v=1707997442`,
            'Lights':       `${WU}/e/e0/Pack_of_Marlboro_Gold_Soft_Pack.jpg`,
            'Advance':      `${WU}/e/e0/Pack_of_Marlboro_Gold_Soft_Pack.jpg`,
            'Double Burst': `${PUFF}/files/images--_2024-07-14T144948.931.jpg?v=1722446915`,
            'Fuse Beyond':  `${PUFF}/files/images--_2024-07-14T144948.931.jpg?v=1722446915`,
            'Compact':      `${PUFF}/files/10834332-851e-4e3b-8f02-25b3e46741ac.webp?v=1702812088`,
            'Ice Burst':    `${PUFF}/products/images_-_2023-02-12T211403.100.jpg?v=1676623883`,
            'Filter Plus':  `${PUFF}/files/10834332-851e-4e3b-8f02-25b3e46741ac.webp?v=1702812088`,
            'default':      `${PUFF}/files/10834332-851e-4e3b-8f02-25b3e46741ac.webp?v=1702812088`,
        }
    },
    {
        brand: 'Marlboro Black',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 25,
        piecesPerPack: 20,
        variants: ['Regular', 'Menthol', 'Gold'],
        images: {
            'Regular': `${PUFF}/files/10834332-851e-4e3b-8f02-25b3e46741ac.webp?v=1702812088`,
            'Menthol': `${PUFF}/files/10834332-851e-4e3b-8f02-25b3e46741ac.webp?v=1702812088`,
            'Gold':    `${PUFF}/files/10834332-851e-4e3b-8f02-25b3e46741ac.webp?v=1702812088`,
            'default': `${PUFF}/files/10834332-851e-4e3b-8f02-25b3e46741ac.webp?v=1702812088`,
        }
    },
    {
        brand: 'Philip Morris',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 25,
        piecesPerPack: 20,
        variants: ['Regular', 'Lights', 'Blue'],
        images: {
            'default': `${PUFF}/files/10834332-851e-4e3b-8f02-25b3e46741ac.webp?v=1702812088`,
        }
    },
    {
        brand: 'Parliament',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 30,
        piecesPerPack: 20,
        variants: ['Regular', 'Lights', 'Night Blue', 'Aqua Blue'],
        images: {
            'Regular':    `${WIKI}/Parliament_cigarettes.JPG`,
            'Lights':     `${WIKI}/Parliament_cigarettes.JPG`,
            'Night Blue': `${WIKI}/Parliament_Block.JPG`,
            'Aqua Blue':  `${PUFF}/files/images-_21.jpg?v=1745390292`,
            'default':    `${PUFF}/files/images-_21.jpg?v=1745390292`,
        }
    },
    {
        brand: 'L&M',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 15,
        piecesPerPack: 20,
        variants: ['Red Label', 'Blue Label', 'Lights', 'Milds'],
        images: {
            'Red Label':  `${WIKI}/LM_Blue_Label_(20).JPG`,
            'Blue Label': `${WIKI}/LM_Blue_Label_(20).JPG`,
            'Lights':     `${WIKI}/LM_Blue_Label_(20).JPG`,
            'Milds':      `${WIKI}/LM_Blue_Label_(20).JPG`,
            'default':    `${WIKI}/LM_Blue_Label_(20).JPG`,
        }
    },
    {
        brand: 'Chesterfield',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 18,
        piecesPerPack: 20,
        variants: ['Red', 'Blue', 'Original', 'Lights'],
        images: {
            'Red':      `${WIKI}/Chesterfield_Red.JPG`,
            'Blue':     `${WIKI}/Chesterfield_Blue.JPG`,
            'Original': `${WIKI}/Chesterfield_cigarettes.JPG`,
            'Lights':   `${WIKI}/Chesterfield_Red.JPG`,
            'default':  `${WIKI}/Chesterfield_Red.JPG`,
        }
    },
    // ─── BRITISH AMERICAN TOBACCO ─────────────────────────────────

    {
        brand: 'Dunhill',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 30,
        piecesPerPack: 20,
        variants: ['International', 'Switch', 'Fine Cut', 'Master Blend', 'Lights'],
        images: {
            'International': `${PUFF}/files/images-_2.jpg?v=1708578208`,
            'Switch':        `${PUFF}/files/dunhillswitch.jpg?v=1683701663`,
            'Fine Cut':      `${SUTTA}/qyfrOvxh.webp`,
            'Master Blend':  `${PUFF}/files/images-_2.jpg?v=1708578208`,
            'Lights':        `${PUFF}/files/images--_2023-10-05T111438.775.jpg?v=1698481587`,
            'default':       `${PUFF}/files/images-_2.jpg?v=1708578208`,
        }
    },
    {
        brand: '555',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 28,
        piecesPerPack: 20,
        variants: ['Regular', 'Lights', 'Gold', 'State Express'],
        images: {
            'Regular':       `${PUFF}/files/VIE-HC_H1_018_1_JPG.webp?v=1727624970`,
            'Lights':        `${PUFF}/files/VIE-HC_H1_018_1_JPG.webp?v=1727624970`,
            'Gold':          `${PUFF}/files/VIE-HC_H1_018_1_JPG.webp?v=1727624970`,
            'State Express': `${PUFF}/files/VIE-HC_H1_018_1_JPG.webp?v=1727624970`,
            'default':       `${PUFF}/files/VIE-HC_H1_018_1_JPG.webp?v=1727624970`,
        }
    },
    {
        brand: 'Benson & Hedges',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 28,
        piecesPerPack: 20,
        variants: ['Gold', 'Silver', 'Lights', 'Menthol'],
        images: {
            'Gold':    `${PUFF}/files/cdab2f20-9ac0-498b-ab4e-7a59aa9e9495.webp?v=1734372304`,
            'Silver':  `${WIKI}/Benson_%26_Hedges_Silver_20.jpg`,
            'Lights':  `${PUFF}/files/images--_2023-12-17T165519.118.jpg?v=1702814774`,
            'Menthol': `${PUFF}/files/images--_2023-12-17T165519.118.jpg?v=1702814774`,
            'default': `${PUFF}/files/cdab2f20-9ac0-498b-ab4e-7a59aa9e9495.webp?v=1734372304`,
        }
    },
    {
        brand: 'Lucky Strike',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 25,
        piecesPerPack: 20,
        variants: ['Original Red', 'Click', 'Light', 'Double Click'],
        images: {
            'Original Red': `${WIKI}/Lucky_Strike_Red.JPG`,
            'Click':        `${WIKI}/Lucky_Strike_Red.JPG`,
            'Light':        `${WIKI}/Lucky_Strike_cigarettes_pack,_front.JPG`,
            'Double Click': `${WIKI}/Lucky_Strike_Red.JPG`,
            'default':      `${WIKI}/Lucky_Strike_Red.JPG`,
        }
    },
    // ─── JAPAN TOBACCO INTERNATIONAL ─────────────────────────────

    {
        brand: 'Camel',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 22,
        piecesPerPack: 20,
        variants: ['Regular', 'Blue', 'Yellow', 'Lights', 'Activate', 'Click & Roll'],
        images: {
            'Regular':    `${PUFF}/files/Photoroom-20241124-165640.png?v=1732467825`,
            'Blue':       `${PUFF}/files/images--_2023-10-05T110925.604.jpg?v=1696488341`,
            'Yellow':     `${PUFF}/files/images--_2023-10-05T110904.919.jpg?v=1698481677`,
            'Lights':     `${PUFF}/files/camel-gold-turkish-blend-min-large.jpg?v=1716314268`,
            'Activate':   `${PUFF}/files/images--_2023-10-05T110925.604.jpg?v=1696488341`,
            'Click & Roll': `${PUFF}/files/images--_2023-10-05T110925.604.jpg?v=1696488341`,
            'default':    `${PUFF}/files/Photoroom-20241124-165640.png?v=1732467825`,
        }
    },
    {
        brand: 'Winston',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 22,
        piecesPerPack: 20,
        variants: ['Red', 'Blue', 'White', 'Gold', 'Super Lights', 'XS Silver'],
        images: {
            'Red':         `${PUFF}/files/winston-blue-20s-001.jpg?v=1748265807`,
            'Blue':        `${PUFF}/files/winston-blue-20s-001.jpg?v=1748265807`,
            'White':       `${PUFF}/files/winston-blue-20s-001.jpg?v=1748265807`,
            'Gold':        `${PUFF}/files/winston-blue-20s-001.jpg?v=1748265807`,
            'Super Lights':`${PUFF}/files/winston-blue-20s-001.jpg?v=1748265807`,
            'XS Silver':   `${PUFF}/files/winston-blue-20s-001.jpg?v=1748265807`,
            'default':     `${PUFF}/files/winston-blue-20s-001.jpg?v=1748265807`,
        }
    },
    // ─── IMPERIAL BRANDS ──────────────────────────────────────────

    {
        brand: 'Davidoff',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 35,
        piecesPerPack: 20,
        variants: ['Classic', 'Lights', 'Gold Slims', 'Magnum', 'One', 'White'],
        images: {
            'Classic':    `${PUFF}/files/images--_2024-02-15T163935.504.jpg?v=1707997568`,
            'Lights':     `${PUFF}/files/images--_2024-02-15T163935.504.jpg?v=1707997568`,
            'Gold Slims': `${PUFF}/files/images--_2023-10-02T123810.675.jpg?v=1696484133`,
            'Magnum':     `${PUFF}/products/images_-_2023-02-12T211516.223.jpg?v=1676290199`,
            'One':        `${PUFF}/files/images--_2024-02-15T163935.504.jpg?v=1707997568`,
            'White':      `${PUFF}/files/grocerapp-davidoff-white-cigarette-5e6cf1ccb6dd8.png?v=1695074897`,
            'default':    `${PUFF}/files/images--_2024-02-15T163935.504.jpg?v=1707997568`,
        }
    },
    // ─── KT&G (KOREAN) ────────────────────────────────────────────

    {
        brand: 'Esse',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 20,
        piecesPerPack: 20,
        variants: ['Regular', 'Lights', 'One', 'Change', 'Gold', 'Special Gold', 'Pop'],
        images: {
            'Regular':      `${PUFF}/files/Screenshot-2023-12-17-17-39-50-33_a1363d441b86cbce409dd3aa27ae376c.jpg?v=1702815103`,
            'Lights':       `${PUFF}/files/Screenshot-2023-12-17-17-39-50-33_a1363d441b86cbce409dd3aa27ae376c.jpg?v=1702815103`,
            'One':          `${PUFF}/files/Screenshot-2023-12-17-17-39-50-33_a1363d441b86cbce409dd3aa27ae376c.jpg?v=1702815103`,
            'Change':       `${PUFF}/products/images_-_2023-02-12T211534.974.jpg?v=1676882676`,
            'Gold':         `${PUFF}/files/essegoldenleaf.jpg?v=1683705774`,
            'Special Gold': `${PUFF}/files/image-ff197259-4a64-41b4-95a3-e978088ddb62_large_0f205754-da44-4e12-92a1-f48a3ad01f18.jpg?v=1699294232`,
            'Pop':          `${PUFF}/files/essegoldenleaf.jpg?v=1683705774`,
            'default':      `${PUFF}/files/Screenshot-2023-12-17-17-39-50-33_a1363d441b86cbce409dd3aa27ae376c.jpg?v=1702815103`,
        }
    },
    // ─── PREMIUM / SPECIALTY ──────────────────────────────────────

    {
        brand: 'Sobranie',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 50,
        piecesPerPack: 20,
        variants: ['Black Russian', 'Cocktail', 'White', 'Gold'],
        images: {
            'Black Russian': `${PUFF}/files/images--_2024-02-15T164244.099.jpg?v=1707997761`,
            'Cocktail':      `${PUFF}/files/sobranie-cocktail.jpg?v=1721403654`,
            'White':         `${PUFF}/files/sobranie-cocktail.jpg?v=1721403654`,
            'Gold':          `${PUFF}/files/images--_2024-02-15T164244.099.jpg?v=1707997761`,
            'default':       `${PUFF}/files/images--_2024-02-15T164244.099.jpg?v=1707997761`,
        }
    },
    {
        brand: 'Djarum',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 25,
        piecesPerPack: 20,
        variants: ['Black', 'Super', 'Cherry', 'Vanilla', 'Menthol'],
        images: {
            'Black':   `${PUFF}/files/DjarumBlackCloveCigarette-720x.jpg?v=1722447058`,
            'Super':   `${PUFF}/files/DjarumBlackCloveCigarette-720x.jpg?v=1722447058`,
            'Cherry':  `${PUFF}/files/DjarumBlackCloveCigarette-720x.jpg?v=1722447058`,
            'Vanilla': `${PUFF}/files/DjarumBlackCloveCigarette-720x.jpg?v=1722447058`,
            'Menthol': `${PUFF}/files/DjarumBlackCloveCigarette-720x.jpg?v=1722447058`,
            'default': `${PUFF}/files/DjarumBlackCloveCigarette-720x.jpg?v=1722447058`,
        }
    },
    {
        brand: 'Pall Mall',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 20,
        piecesPerPack: 20,
        variants: ['Red', 'Blue', 'Black', 'Extra', '100s'],
        images: {
            'default': `${WIKI}/Parliament_cigarettes.JPG`,
        }
    },
    {
        brand: 'Rothmans',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 20,
        piecesPerPack: 20,
        variants: ['International', 'King Size', 'Blue', 'Special Mild'],
        images: {
            'International': `${PUFF}/files/images--_2024-07-14T143225.751.jpg?v=1721385324`,
            'King Size':     `${PUFF}/files/images-_1_1.jpg?v=1743096104`,
            'Blue':          `${PUFF}/files/rothmans-blue-20s-001.jpg?v=1725354369`,
            'Special Mild':  `${PUFF}/files/images--_2024-07-14T143225.751.jpg?v=1721385324`,
            'default':       `${PUFF}/files/images--_2024-07-14T143225.751.jpg?v=1721385324`,
        }
    },
    {
        brand: 'Kent',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 22,
        piecesPerPack: 20,
        variants: ['Original', 'HD', 'Convertibles', 'Switch', 'Blue'],
        images: {
            'default': `${WIKI}/Parliament_cigarettes.JPG`,
        }
    },
    {
        brand: 'American Spirit',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 30,
        piecesPerPack: 20,
        variants: ['Organic Yellow', 'Organic Blue', 'Organic Orange', 'Turquoise', 'Perique'],
        images: {
            'Organic Yellow': `${PUFF}/files/5302030444.jpg?v=1760519786`,
            'Organic Blue':   `${PUFF}/files/BUYAMERICANSPIRITBLUECIGARETTEONLINEININDIA-1946x.jpg?v=1702811331`,
            'Organic Orange': `${PUFF}/files/BUYAMERICANSPIRITORANGECIGARETTEONLINEININDIA-1946x.jpg?v=1702811495`,
            'Turquoise':      `${PUFF}/files/BUYAMERICANSPIRITBLUECIGARETTEONLINEININDIA-1946x.jpg?v=1702811331`,
            'Perique':        `${PUFF}/files/5302030444.jpg?v=1760519786`,
            'default':        `${PUFF}/files/5302030444.jpg?v=1760519786`,
        }
    },
    {
        brand: 'Viceroy',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 15,
        piecesPerPack: 20,
        variants: ['Regular', 'Lights', 'Filter'],
        images: {
            'default': `${WIKI}/Parliament_cigarettes.JPG`,
        }
    },
    {
        brand: 'Newport',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 28,
        piecesPerPack: 20,
        variants: ['Menthol', 'Menthol Gold', 'Red', 'Non-Menthol'],
        images: {
            'default': `${WIKI}/Parliament_cigarettes.JPG`,
        }
    },
    {
        brand: 'Kool',
        category: 'Cigarettes',
        unit: 'pack',
        pricePerPiece: 25,
        piecesPerPack: 20,
        variants: ['Regular', 'Mild', 'Filter Kings', 'Super Longs'],
        images: {
            'default': `${WIKI}/Parliament_cigarettes.JPG`,
        }
    },

    // ─── CIGARS — CUBAN ───────────────────────────────────────────

    {
        brand: 'Cohiba',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 2500,
        piecesPerPack: 1,
        variants: ['Robustos', 'Esplendidos', 'Lanceros', 'Siglo I', 'Siglo II', 'Siglo III', 'Siglo IV', 'Siglo V', 'Siglo VI', 'Behike 52', 'Behike 54', 'Behike 56', 'Coronas Especiales', 'Panetelas'],
        images: {
            'Behike 52': `${WIKI}/COHIBA_BEHIKE_52.jpg`,
            'Behike 54': `${WIKI}/COHIBA_BEHIKE_52.jpg`,
            'Behike 56': `${WIKI}/COHIBA_BEHIKE_52.jpg`,
            'default':   `${WIKI}/Cohiba.jpg`,
        }
    },
    {
        brand: 'Montecristo',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 1500,
        piecesPerPack: 1,
        variants: ['No. 1', 'No. 2', 'No. 3', 'No. 4', 'No. 5', 'Open Eagle', 'Open Junior', 'Open Master', 'Edmundo', 'Double Edmundo'],
        images: {
            'No. 2':   `${WIKI}/Montecristo2.jpg`,
            'default': `${WIKI}/Montecristo_de_loin.JPG`,
        }
    },
    {
        brand: 'Romeo y Julieta',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 1200,
        piecesPerPack: 1,
        variants: ['Churchills', 'No. 1', 'No. 2', 'No. 3', 'Wide Churchill', 'Short Churchill', 'Exhibition No. 3', 'Exhibition No. 4', 'Cedros de Luxe'],
        images: {
            'Churchills': `${WIKI}/Romeo_Y_Julieta_Churchill_Cigars_Tubo.jpg`,
            'default':    `${WIKI}/Romeo_Y_Julieta_Churchill_Cigars_Tubo.jpg`,
        }
    },
    {
        brand: 'Partagas',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 1400,
        piecesPerPack: 1,
        variants: ['Serie D No. 4', 'Lusitanias', '8-9-8', 'Shorts', 'Mille Fleurs', 'Corona', 'Serie P No. 2', 'Presidentes'],
        images: {
            'default': `${WIKI}/Cohiba.jpg`,
        }
    },
    {
        brand: 'H. Upmann',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 1300,
        piecesPerPack: 1,
        variants: ['No. 1', 'No. 2', 'Magnum 46', 'Magnum 50', 'Corona', 'Half Corona', 'Sir Winston'],
        images: {
            'default': `${WIKI}/Cohiba.jpg`,
        }
    },
    {
        brand: 'Punch',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 1000,
        piecesPerPack: 1,
        variants: ['Punch Punch', 'Royal Coronation', 'Double Coronas', 'Black Prince', 'Churchills', 'Ninfas'],
        images: {
            'default': `${WIKI}/Cohiba.jpg`,
        }
    },
    {
        brand: 'Bolivar',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 1100,
        piecesPerPack: 1,
        variants: ['Royal Coronas', 'Belicosos Finos', 'Corona Gigantes', 'Petit Coronas', 'Libertador'],
        images: {
            'Royal Coronas':    `${WIKI}/Bolivar_coronas_extras.JPG`,
            'Belicosos Finos':  `${WIKI}/Bolivar_coronas_extras.JPG`,
            'Corona Gigantes':  `${WIKI}/Bolivar_coronas_extras.JPG`,
            'Petit Coronas':    `${WIKI}/Bolivar_coronas_extras.JPG`,
            'Libertador':       `${WIKI}/Bolivar_coronas_extras.JPG`,
            'default':          `${WIKI}/Bolivar_coronas_extras.JPG`,
        }
    },
    // ─── CIGARS — NON-CUBAN ───────────────────────────────────────

    {
        brand: 'Arturo Fuente',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 1800,
        piecesPerPack: 1,
        variants: ['Hemingway Classic', 'Hemingway Masterpiece', 'Hemingway Short Story', 'Opus X', 'Rosado Sungrown', '8-5-8', 'Flor Fina 858', 'Don Carlos No. 2'],
        images: {
            'default': `${WIKI}/Montecristo_de_loin.JPG`,
        }
    },
    {
        brand: 'Padron',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 2000,
        piecesPerPack: 1,
        variants: ['1964 Diplomatico', '1964 Torpedo', '1926 No. 1', '1926 No. 2', 'Family Reserve No. 45', 'Family Reserve No. 50', '2000 Natural', '3000 Natural'],
        images: {
            'default': `${WIKI}/Montecristo_de_loin.JPG`,
        }
    },
    {
        brand: 'Macanudo',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 800,
        piecesPerPack: 1,
        variants: ['Cafe Hyde Park', 'Cafe Hampton Court', 'Inspirado White Robusto', 'Inspirado Orange', 'Gold Label Baron de Rothschild'],
        images: {
            'default': `${WIKI}/Montecristo_de_loin.JPG`,
        }
    },
    {
        brand: 'CAO',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 900,
        piecesPerPack: 1,
        variants: ['Flathead Steel Horse Carb', 'Cameroon Toro', 'Italia Ciao', 'Brazilia Gol!', 'OSA Sol Belicoso', 'Pilon'],
        images: {
            'default': `${WIKI}/Montecristo_de_loin.JPG`,
        }
    },
    {
        brand: 'Gurkha',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 1500,
        piecesPerPack: 1,
        variants: ['Ghost Shadow', 'Heritage Toro', 'Black Dragon Churchill', 'Cellar Reserve', 'Evil', 'Royal Challenge'],
        images: {
            'default': `${WIKI}/Cohiba.jpg`,
        }
    },
    {
        brand: 'Rocky Patel',
        category: 'Cigars',
        unit: 'stick',
        pricePerPiece: 1200,
        piecesPerPack: 1,
        variants: ['Vintage 1992 Toro', 'Vintage 1999 Toro', 'Edge Habano Toro', 'Fifteenth Anniversary', 'Sun Grown Toro'],
        images: {
            'default': `${WIKI}/Cohiba.jpg`,
        }
    },

    // ─── CIGARILLOS ───────────────────────────────────────────────

    {
        brand: 'Café Crème',
        category: 'Cigarillos',
        unit: 'pack',
        pricePerPiece: 30,
        piecesPerPack: 10,
        variants: ['Original', 'Blue', 'Arome', 'Filter'],
        images: {
            'Original': `${WIKI}/Caf%C3%A9_Cr%C3%A8me_Cigarillos.jpg`,
            'Blue':     `${WIKI}/Caf%C3%A9_Cr%C3%A8me_Cigarillos.jpg`,
            'Arome':    `${WIKI}/Caf%C3%A9_Cr%C3%A8me_Cigarillos.jpg`,
            'Filter':   `${WIKI}/Caf%C3%A9_Cr%C3%A8me_Cigarillos.jpg`,
            'default':  `${WIKI}/Caf%C3%A9_Cr%C3%A8me_Cigarillos.jpg`,
        }
    },
    {
        brand: 'Villiger',
        category: 'Cigarillos',
        unit: 'pack',
        pricePerPiece: 40,
        piecesPerPack: 5,
        variants: ['Premium No. 7', 'Kiel', 'Braniff', 'Export', '1492 Robusto'],
        images: {
            'default': `${WIKI}/Caf%C3%A9_Cr%C3%A8me_Cigarillos.jpg`,
        }
    },
    {
        brand: 'Dannemann',
        category: 'Cigarillos',
        unit: 'pack',
        pricePerPiece: 35,
        piecesPerPack: 10,
        variants: ['Stratos', 'Pierrot', 'Vanilla', 'Speciale Brasil'],
        images: {
            'default': `${WIKI}/Caf%C3%A9_Cr%C3%A8me_Cigarillos.jpg`,
        }
    },
    {
        brand: 'Neos',
        category: 'Cigarillos',
        unit: 'pack',
        pricePerPiece: 25,
        piecesPerPack: 10,
        variants: ['Classico', 'Intenso', 'Red', 'Dark Chocolate', 'Vanilla'],
        images: {
            'default': `${WIKI}/Caf%C3%A9_Cr%C3%A8me_Cigarillos.jpg`,
        }
    },
    {
        brand: 'Backwoods',
        category: 'Cigarillos',
        unit: 'pack',
        pricePerPiece: 50,
        piecesPerPack: 5,
        variants: ['Original', 'Honey', 'Wild Rum', 'Sweet Aromatic', 'Black & Sweet'],
        images: {
            'Original':       `${WIKI}/Backwoods_cigars.JPG`,
            'Honey':          `${WIKI}/Backwoods_cigars.JPG`,
            'Wild Rum':       `${WIKI}/Backwoods_cigars.JPG`,
            'Sweet Aromatic': `${WIKI}/Backwoods_cigars.JPG`,
            'Black & Sweet':  `${WIKI}/Backwoods_cigars.JPG`,
            'default':        `${WIKI}/Backwoods_cigars.JPG`,
        }
    },
    {
        brand: 'Swisher Sweets',
        category: 'Cigarillos',
        unit: 'pack',
        pricePerPiece: 30,
        piecesPerPack: 5,
        variants: ['Original', 'Peach', 'Strawberry', 'Grape', 'Blueberry', 'Tropical Fusion'],
        images: {
            'default': `${WIKI}/Backwoods_cigars.JPG`,
        }
    },
];
