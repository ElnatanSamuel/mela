import 'dotenv/config';
import { eq, inArray } from 'drizzle-orm';
import { db } from './index';
import {
  hotels,
  categories,
  menuItems,
  menuModifiers,
  combos,
  comboItems,
  tableSections,
  tables,
  orders,
  orderItems,
  guestSessions,
  serviceRequests,
  transactions,
  tips,
  inventoryItems,
  reservations,
  customerProfiles,
  dietaryTags,
  receiptSettings,
} from './schema';

async function seedDemoHotel() {
  console.log('Seeding realistic Habesha Palace demo data...');

  const [hotel] = await db
    .select()
    .from(hotels)
    .where(eq(hotels.slug, 'habesha-palace'))
    .limit(1);

  if (!hotel) {
    throw new Error('Hotel "habesha-palace" not found. Run db:seed first.');
  }

  const hotelId = hotel.id;

  // 1. Update Hotel Profile
  await db
    .update(hotels)
    .set({
      name: 'Habesha Palace',
      location: 'Bole Medhanialem, Addis Ababa',
      phone: '+251 11 667 8900',
      vatNumber: 'ETH-VAT-0048291',
      logoUrl: '/demo/hotel-logo.svg',
      bannerUrl: '/demo/hotel-banner.jpg',
      status: 'approved',
      subscriptionPlan: 'Pro',
      subscriptionStatus: 'active',
      settings: { vatRate: 0.15, serviceChargeRate: 0.10, currency: 'ETB' },
      updatedAt: new Date(),
    })
    .where(eq(hotels.id, hotelId));

  // 2. Clean existing demo/test records for habesha-palace in FK-safe order
  const existingOrders = await db
    .select({ id: orders.id })
    .from(orders)
    .where(eq(orders.hotelId, hotelId));
  const orderIds = existingOrders.map((o) => o.id);

  if (orderIds.length > 0) {
    await db.delete(orderItems).where(inArray(orderItems.orderId, orderIds));
    await db.delete(transactions).where(inArray(transactions.orderId, orderIds));
    await db.delete(tips).where(inArray(tips.orderId, orderIds));
    await db.delete(orders).where(eq(orders.hotelId, hotelId));
  }

  await db.delete(serviceRequests).where(eq(serviceRequests.hotelId, hotelId));
  await db.delete(guestSessions).where(eq(guestSessions.hotelId, hotelId));
  await db.delete(combos).where(eq(combos.hotelId, hotelId));
  await db.delete(menuModifiers).where(eq(menuModifiers.hotelId, hotelId));
  await db.delete(menuItems).where(eq(menuItems.hotelId, hotelId));
  await db.delete(categories).where(eq(categories.hotelId, hotelId));
  await db.delete(tables).where(eq(tables.hotelId, hotelId));
  await db.delete(tableSections).where(eq(tableSections.hotelId, hotelId));
  await db.delete(inventoryItems).where(eq(inventoryItems.hotelId, hotelId));
  await db.delete(reservations).where(eq(reservations.hotelId, hotelId));
  await db.delete(customerProfiles).where(eq(customerProfiles.hotelId, hotelId));
  await db.delete(dietaryTags).where(eq(dietaryTags.hotelId, hotelId));

  // 3. Receipt Settings
  const [existingReceipt] = await db
    .select()
    .from(receiptSettings)
    .where(eq(receiptSettings.hotelId, hotelId))
    .limit(1);

  if (!existingReceipt) {
    await db.insert(receiptSettings).values({
      hotelId,
      headerText: 'Habesha Palace Hotel & Dining\nBole Medhanialem, Addis Ababa',
      footerText: 'Thank you for dining with us! Visit again.',
      showLogo: true,
      showVat: true,
      showServiceCharge: true,
      showQrCode: true,
    });
  }

  // 4. Table Sections & Tables
  const insertedSections = await db
    .insert(tableSections)
    .values([
      { hotelId, name: 'Main Dining Room', priority: 1 },
      { hotelId, name: 'Garden Terrace', priority: 2 },
      { hotelId, name: 'VIP Lounge', priority: 3 },
      { hotelId, name: 'Poolside Bar', priority: 4 },
    ])
    .returning();

  const secMap = Object.fromEntries(insertedSections.map((s) => [s.name, s.id]));

  const insertedTables = await db
    .insert(tables)
    .values([
      { hotelId, sectionId: secMap['Main Dining Room'], tableNumber: '1', capacity: 4, status: 'occupied', statusChangedAt: new Date(Date.now() - 35 * 60000) },
      { hotelId, sectionId: secMap['Main Dining Room'], tableNumber: '2', capacity: 4, status: 'occupied', statusChangedAt: new Date(Date.now() - 20 * 60000) },
      { hotelId, sectionId: secMap['Main Dining Room'], tableNumber: '3', capacity: 2, status: 'free' },
      { hotelId, sectionId: secMap['Main Dining Room'], tableNumber: '4', capacity: 6, status: 'occupied', statusChangedAt: new Date(Date.now() - 12 * 60000) },
      { hotelId, sectionId: secMap['Garden Terrace'], tableNumber: 'T-1', capacity: 4, status: 'free' },
      { hotelId, sectionId: secMap['Garden Terrace'], tableNumber: 'T-2', capacity: 4, status: 'occupied', statusChangedAt: new Date(Date.now() - 8 * 60000) },
      { hotelId, sectionId: secMap['Garden Terrace'], tableNumber: 'T-3', capacity: 2, status: 'cleaning', statusChangedAt: new Date(Date.now() - 4 * 60000) },
      { hotelId, sectionId: secMap['VIP Lounge'], tableNumber: 'VIP-1', capacity: 8, status: 'occupied', statusChangedAt: new Date(Date.now() - 45 * 60000) },
      { hotelId, sectionId: secMap['VIP Lounge'], tableNumber: 'VIP-2', capacity: 10, status: 'free' },
      { hotelId, sectionId: secMap['Poolside Bar'], tableNumber: 'BAR-1', capacity: 2, status: 'free' },
    ])
    .returning();

  const tableMap = Object.fromEntries(insertedTables.map((t) => [t.tableNumber, t.id]));

  // 5. Dietary Tags
  await db.insert(dietaryTags).values([
    { hotelId, name: 'Fasting / Vegan', slug: 'vegan', icon: 'leaf', color: 'emerald', isAllergen: false, sortOrder: 1 },
    { hotelId, name: 'Spicy', slug: 'spicy', icon: 'flame', color: 'red', isAllergen: false, sortOrder: 2 },
    { hotelId, name: 'Chef Special', slug: 'chef-special', icon: 'star', color: 'amber', isAllergen: false, sortOrder: 3 },
    { hotelId, name: 'Gluten Free', slug: 'gluten-free', icon: 'wheat-off', color: 'blue', isAllergen: false, sortOrder: 4 },
  ]);

  // 6. Categories
  const insertedCats = await db
    .insert(categories)
    .values([
      { hotelId, name: 'Breakfast', nameAm: 'ቁርስ', priority: 1 },
      { hotelId, name: 'Starters & Salads', nameAm: 'መክሰስ እና ሰላጣ', priority: 2 },
      { hotelId, name: 'Traditional Ethiopian', nameAm: 'የባህል ምግቦች', priority: 3 },
      { hotelId, name: 'Grill & Mains', nameAm: 'ዋና ምግቦች እና ጥብስ', priority: 4 },
      { hotelId, name: 'Coffee & Hot Drinks', nameAm: 'ቡና እና ትኩስ መጠጦች', priority: 5 },
      { hotelId, name: 'Drinks & Cocktails', nameAm: 'መጠጦች', priority: 6 },
      { hotelId, name: 'Desserts', nameAm: 'ጣፋጮች', priority: 7 },
    ])
    .returning();

  const catMap = Object.fromEntries(insertedCats.map((c) => [c.name, c.id]));

  // 7. Menu Items
  const insertedItems = await db
    .insert(menuItems)
    .values([
      // Breakfast
      {
        hotelId,
        categoryId: catMap['Breakfast'],
        name: 'Chechebsa Special',
        nameAm: 'ልዩ ጨጨብሳ',
        description: 'Crispy shredded flatbread tossed in berbere spiced butter, served with wildflower honey and fresh yogurt.',
        price: '320.00',
        imageUrl: '/demo/chechebsa.jpg',
        isAvailable: true,
        isDailySpecial: true,
        isSpicy: true,
        isVegetarian: true,
        estimatedPrepTime: 12,
        tags: ['Breakfast', 'Traditional', 'Popular'],
      },
      {
        hotelId,
        categoryId: catMap['Breakfast'],
        name: 'Avocado & Poached Egg Toast',
        nameAm: 'አቮካዶ እና እንቁላል ቶስት',
        description: 'Artisan sourdough topped with smashed avocado, two poached eggs, chili flakes, and microgreens.',
        price: '380.00',
        imageUrl: '/demo/avocado-toast.jpg',
        isAvailable: true,
        isVegetarian: true,
        estimatedPrepTime: 10,
        tags: ['Healthy', 'Brunch'],
      },
      {
        hotelId,
        categoryId: catMap['Breakfast'],
        name: 'Full Palace Breakfast',
        nameAm: 'ሙሉ የቤተ መንግስት ቁርስ',
        description: 'Two farm eggs any style, grilled beef sausage, roasted vine tomatoes, sautéed mushrooms, and toasted brioche.',
        price: '540.00',
        imageUrl: '/demo/full-breakfast.jpg',
        isAvailable: true,
        estimatedPrepTime: 15,
        tags: ['Hearty', 'Breakfast'],
      },

      // Starters & Salads
      {
        hotelId,
        categoryId: catMap['Starters & Salads'],
        name: 'Crispy Sambusa Trio',
        nameAm: 'ሳምቡሳ',
        description: 'Three golden pastries filled with spiced red lentils, fresh herbs, and green chili, served with tamarind dip.',
        price: '240.00',
        imageUrl: '/demo/sambusa.jpg',
        isAvailable: true,
        isSpicy: true,
        isVegetarian: true,
        estimatedPrepTime: 10,
        tags: ['Starter', 'Vegan'],
      },
      {
        hotelId,
        categoryId: catMap['Starters & Salads'],
        name: 'Grilled Chicken Caesar Salad',
        nameAm: 'የዶሮ ቄሳር ሰላጣ',
        description: 'Crisp romaine hearts, herb-grilled chicken breast, shaved parmesan, garlic croutons, and house Caesar dressing.',
        price: '420.00',
        imageUrl: '/demo/caesar-salad.jpg',
        isAvailable: true,
        estimatedPrepTime: 12,
        tags: ['Salad', 'Light'],
      },

      // Traditional Ethiopian
      {
        hotelId,
        categoryId: catMap['Traditional Ethiopian'],
        name: 'Doro Wat',
        nameAm: 'ዶሮ ወጥ',
        description: 'Slow-simmered free-range chicken in rich berbere and caramelized onion sauce with boiled egg, ayib cheese, and teff injera.',
        price: '650.00',
        imageUrl: '/demo/doro-wat.jpg',
        isAvailable: true,
        isDailySpecial: true,
        isSpicy: true,
        estimatedPrepTime: 22,
        tags: ['Signature', 'Ethiopian'],
      },
      {
        hotelId,
        categoryId: catMap['Traditional Ethiopian'],
        name: 'Special Kitfo',
        nameAm: 'ልዩ ክትፎ',
        description: 'Hand-minced prime lean beef warmed in mitmita and niter kibbeh, served with ayib, collard greens, and kocho.',
        price: '680.00',
        imageUrl: '/demo/kitfo.jpg',
        isAvailable: true,
        isDailySpecial: true,
        isSpicy: true,
        estimatedPrepTime: 15,
        tags: ['Chef Special', 'Ethiopian'],
      },
      {
        hotelId,
        categoryId: catMap['Traditional Ethiopian'],
        name: 'Shekla Tibs',
        nameAm: 'ሸክላ ጥብስ',
        description: 'Sizzling prime beef cubes pan-seared with rosemary, garlic, onions, and jalapeño in a traditional clay pot.',
        price: '620.00',
        imageUrl: '/demo/shekla-tibs.jpg',
        isAvailable: true,
        isSpicy: true,
        estimatedPrepTime: 18,
        tags: ['Sizzling', 'Popular'],
      },
      {
        hotelId,
        categoryId: catMap['Traditional Ethiopian'],
        name: 'Royal Beyaynetu Platter',
        nameAm: 'ልዩ በያይነቱ',
        description: 'Vibrant fasting platter of misir wat, kik alicha, shiro, gomen, beetroot, and potato salad over fresh teff injera.',
        price: '480.00',
        imageUrl: '/demo/beyaynetu.jpg',
        isAvailable: true,
        isVegetarian: true,
        estimatedPrepTime: 15,
        tags: ['Fasting', 'Vegan', 'Sharing'],
      },

      // Grill & Mains
      {
        hotelId,
        categoryId: catMap['Grill & Mains'],
        name: 'Chargrilled Ribeye Steak',
        nameAm: 'ሪብአይ ስቴክ',
        description: '300g aged prime ribeye grilled to order, served with rosemary jus, garlic mashed potatoes, and seasonal greens.',
        price: '1250.00',
        imageUrl: '/demo/ribeye-steak.jpg',
        isAvailable: true,
        isDailySpecial: true,
        hasModifiers: true,
        estimatedPrepTime: 25,
        tags: ['Prime Cut', 'Grill'],
      },
      {
        hotelId,
        categoryId: catMap['Grill & Mains'],
        name: 'Pan-Seared Nile Perch',
        nameAm: 'የተጠበሰ ዓሳ',
        description: 'Fresh Nile perch fillet with lemon-caper butter, herb basmati rice, and charred asparagus.',
        price: '780.00',
        imageUrl: '/demo/nile-perch.jpg',
        isAvailable: true,
        estimatedPrepTime: 20,
        tags: ['Seafood', 'Gluten Free'],
      },
      {
        hotelId,
        categoryId: catMap['Grill & Mains'],
        name: 'Palace Wagyu Burger',
        nameAm: 'ፓላስ በርገር',
        description: 'Double-seared beef patty, aged cheddar, caramelized onions, truffle mayo, and toasted brioche with crispy fries.',
        price: '640.00',
        imageUrl: '/demo/wagyu-burger.jpg',
        isAvailable: true,
        hasModifiers: true,
        estimatedPrepTime: 16,
        tags: ['Bestseller', 'Burger'],
      },
      {
        hotelId,
        categoryId: catMap['Grill & Mains'],
        name: 'Truffle Mushroom Risotto',
        nameAm: 'የእንጉዳይ ሪዞቶ',
        description: 'Creamy Arborio rice slow-cooked with wild mushrooms, aged parmesan, fresh thyme, and white truffle oil.',
        price: '590.00',
        imageUrl: '/demo/mushroom-risotto.jpg',
        isAvailable: true,
        isVegetarian: true,
        estimatedPrepTime: 20,
        tags: ['Vegetarian', 'Italian'],
      },

      // Coffee & Hot Drinks
      {
        hotelId,
        categoryId: catMap['Coffee & Hot Drinks'],
        name: 'Traditional Jebena Buna',
        nameAm: 'የጀበና ቡና',
        description: 'Freshly roasted Yirgacheffe single-origin coffee brewed in a clay jebena, served with roasted barley.',
        price: '110.00',
        imageUrl: '/demo/jebena-buna.jpg',
        isAvailable: true,
        isVegetarian: true,
        estimatedPrepTime: 8,
        tags: ['Single Origin', 'Ethiopian'],
      },
      {
        hotelId,
        categoryId: catMap['Coffee & Hot Drinks'],
        name: 'Iced Caramel Macchiato',
        nameAm: 'አይስድ ካራሜል ማኪያቶ',
        description: 'Double espresso poured over chilled milk, Madagascar vanilla, and salted caramel drizzle.',
        price: '180.00',
        imageUrl: '/demo/iced-macchiato.jpg',
        isAvailable: true,
        hasModifiers: true,
        isVegetarian: true,
        estimatedPrepTime: 5,
        tags: ['Iced Coffee', 'Sweet'],
      },
      {
        hotelId,
        categoryId: catMap['Coffee & Hot Drinks'],
        name: 'Spiced Ethiopian Tea',
        nameAm: 'የተቀመመ ሻይ',
        description: 'Black highland tea infused with cinnamon bark, cardamom pods, cloves, and fresh ginger.',
        price: '95.00',
        imageUrl: '/demo/spiced-tea.jpg',
        isAvailable: true,
        isVegetarian: true,
        estimatedPrepTime: 5,
        tags: ['Tea', 'Spiced'],
      },

      // Drinks & Cocktails
      {
        hotelId,
        categoryId: catMap['Drinks & Cocktails'],
        name: 'Tej Carafe (Honey Wine)',
        nameAm: 'ጠጅ',
        description: 'House-aged Ethiopian honey wine brewed with wildflower honey and gesho, served chilled in a berele.',
        price: '260.00',
        imageUrl: '/demo/tej-wine.jpg',
        isAvailable: true,
        estimatedPrepTime: 3,
        tags: ['Traditional', 'Wine'],
      },
      {
        hotelId,
        categoryId: catMap['Drinks & Cocktails'],
        name: 'Fresh Mango & Passion Juice',
        nameAm: 'የማንጎ እና ፓሽን ጁስ',
        description: 'Cold-pressed Ethiopian mango layered with fresh passionfruit pulp and a hint of lime.',
        price: '170.00',
        imageUrl: '/demo/mango-juice.jpg',
        isAvailable: true,
        isVegetarian: true,
        estimatedPrepTime: 5,
        tags: ['Fresh', 'Non-Alcoholic'],
      },
      {
        hotelId,
        categoryId: catMap['Drinks & Cocktails'],
        name: 'Habesha Draft Beer',
        nameAm: 'ሀበሻ ቢራ',
        description: 'Crisp, ice-cold Ethiopian lager poured fresh from the tap.',
        price: '130.00',
        imageUrl: '/demo/habesha-beer.jpg',
        isAvailable: true,
        estimatedPrepTime: 2,
        tags: ['Beer', 'Cold'],
      },

      // Desserts
      {
        hotelId,
        categoryId: catMap['Desserts'],
        name: 'Warm Chocolate Lava Cake',
        nameAm: 'ቾኮሌት ላቫ ኬክ',
        description: 'Molten dark chocolate cake served warm with vanilla bean gelato and fresh berry coulis.',
        price: '340.00',
        imageUrl: '/demo/lava-cake.jpg',
        isAvailable: true,
        isVegetarian: true,
        estimatedPrepTime: 14,
        tags: ['Dessert', 'Signature'],
      },
      {
        hotelId,
        categoryId: catMap['Desserts'],
        name: 'Classic Tiramisu',
        nameAm: 'ቲራሚሱ',
        description: 'Espresso-soaked ladyfingers layered with whipped mascarpone cream and Dutch cocoa.',
        price: '310.00',
        imageUrl: '/demo/tiramisu.jpg',
        isAvailable: true,
        isVegetarian: true,
        estimatedPrepTime: 5,
        tags: ['Dessert', 'Italian'],
      },
    ])
    .returning();

  const itemMap = Object.fromEntries(insertedItems.map((i) => [i.name, i]));

  // 8. Menu Modifiers
  await db.insert(menuModifiers).values([
    {
      hotelId,
      menuItemId: itemMap['Chargrilled Ribeye Steak'].id,
      name: 'Peppercorn Sauce',
      priceModifier: '45.00',
      type: 'side',
    },
    {
      hotelId,
      menuItemId: itemMap['Chargrilled Ribeye Steak'].id,
      name: 'Truffle Fries Upgrade',
      priceModifier: '90.00',
      type: 'size_upgrade',
    },
    {
      hotelId,
      menuItemId: itemMap['Palace Wagyu Burger'].id,
      name: 'Extra Beef Patty',
      priceModifier: '180.00',
      type: 'extra_topping',
    },
    {
      hotelId,
      menuItemId: itemMap['Palace Wagyu Burger'].id,
      name: 'Avocado & Bacon',
      priceModifier: '110.00',
      type: 'extra_topping',
    },
    {
      hotelId,
      menuItemId: itemMap['Iced Caramel Macchiato'].id,
      name: 'Oat Milk',
      priceModifier: '35.00',
      type: 'milk_substitute',
    },
    {
      hotelId,
      menuItemId: itemMap['Iced Caramel Macchiato'].id,
      name: 'Extra Espresso Shot',
      priceModifier: '40.00',
      type: 'add_shot',
    },
  ]);

  // 9. Combos
  const [feastCombo] = await db
    .insert(combos)
    .values({
      hotelId,
      name: 'Taste of Ethiopia Feast',
      nameAm: 'የኢትዮጵያ ድግስ',
      description: 'Doro Wat, Special Kitfo, and a chilled Tej Carafe for two.',
      totalPrice: '1450.00',
      imageUrl: '/demo/doro-wat.jpg',
    })
    .returning();

  const [lunchCombo] = await db
    .insert(combos)
    .values({
      hotelId,
      name: 'Executive Lunch Combo',
      nameAm: 'የምሳ ጥምረት',
      description: 'Palace Wagyu Burger paired with Fresh Mango & Passion Juice.',
      totalPrice: '740.00',
      imageUrl: '/demo/wagyu-burger.jpg',
    })
    .returning();

  await db.insert(comboItems).values([
    { comboId: feastCombo.id, menuItemId: itemMap['Doro Wat'].id, quantity: 1 },
    { comboId: feastCombo.id, menuItemId: itemMap['Special Kitfo'].id, quantity: 1 },
    { comboId: feastCombo.id, menuItemId: itemMap['Tej Carafe (Honey Wine)'].id, quantity: 1 },
    { comboId: lunchCombo.id, menuItemId: itemMap['Palace Wagyu Burger'].id, quantity: 1 },
    { comboId: lunchCombo.id, menuItemId: itemMap['Fresh Mango & Passion Juice'].id, quantity: 1 },
  ]);

  // 10. Realistic Orders (Pending, Confirmed, Preparing, Served, Completed)
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60000);
  const hoursAgo = (h: number) => new Date(now - h * 3600000);

  async function createOrder(opts: {
    tableNumber: string;
    status: 'pending' | 'confirmed' | 'preparing' | 'served' | 'completed';
    paymentStatus: 'unpaid' | 'paid';
    orderType: 'digital' | 'cash';
    createdAt: Date;
    customerPhone?: string;
    items: Array<{ name: string; qty: number; status: 'pending' | 'preparing' | 'ready' | 'served'; notes?: string }>;
  }) {
    const subtotal = opts.items.reduce(
      (sum, it) => sum + Number(itemMap[it.name].price) * it.qty,
      0
    );
    const vat = +(subtotal * 0.15).toFixed(2);
    const svc = +(subtotal * 0.10).toFixed(2);
    const total = +(subtotal + vat + svc).toFixed(2);

    const [order] = await db
      .insert(orders)
      .values({
        hotelId,
        tableId: tableMap[opts.tableNumber],
        status: opts.status,
        paymentStatus: opts.paymentStatus,
        orderType: opts.orderType,
        totalAmount: total.toFixed(2),
        vatAmount: vat.toFixed(2),
        serviceCharge: svc.toFixed(2),
        customerPhone: opts.customerPhone ?? null,
        createdAt: opts.createdAt,
      })
      .returning();

    await db.insert(orderItems).values(
      opts.items.map((it) => ({
        orderId: order.id,
        menuItemId: itemMap[it.name].id,
        quantity: it.qty,
        unitPrice: itemMap[it.name].price,
        status: it.status,
        notes: it.notes ?? null,
        startTime: it.status !== 'pending' ? opts.createdAt : null,
        completedAt: it.status === 'served' || it.status === 'ready' ? new Date() : null,
      }))
    );

    if (opts.paymentStatus === 'paid') {
      await db.insert(transactions).values({
        orderId: order.id,
        hotelId,
        paymentMethod: opts.orderType === 'cash' ? 'cash' : 'telebirr',
        amount: total.toFixed(2),
        status: 'success',
        createdAt: opts.createdAt,
      });
    }
  }

  // Active Kitchen & Live Orders
  await createOrder({
    tableNumber: '1',
    status: 'pending',
    paymentStatus: 'unpaid',
    orderType: 'digital',
    createdAt: minsAgo(4),
    customerPhone: '+251911245890',
    items: [
      { name: 'Special Kitfo', qty: 2, status: 'pending', notes: 'Medium spiced, extra ayib' },
      { name: 'Tej Carafe (Honey Wine)', qty: 1, status: 'pending' },
    ],
  });

  await createOrder({
    tableNumber: 'T-2',
    status: 'pending',
    paymentStatus: 'unpaid',
    orderType: 'digital',
    createdAt: minsAgo(7),
    customerPhone: '+251922334455',
    items: [
      { name: 'Palace Wagyu Burger', qty: 2, status: 'pending' },
      { name: 'Fresh Mango & Passion Juice', qty: 2, status: 'pending' },
    ],
  });

  await createOrder({
    tableNumber: '2',
    status: 'preparing',
    paymentStatus: 'unpaid',
    orderType: 'digital',
    createdAt: minsAgo(14),
    items: [
      { name: 'Doro Wat', qty: 1, status: 'preparing' },
      { name: 'Royal Beyaynetu Platter', qty: 1, status: 'preparing' },
      { name: 'Traditional Jebena Buna', qty: 2, status: 'ready' },
    ],
  });

  await createOrder({
    tableNumber: 'VIP-1',
    status: 'preparing',
    paymentStatus: 'unpaid',
    orderType: 'digital',
    createdAt: minsAgo(19),
    customerPhone: '+251911889900',
    items: [
      { name: 'Chargrilled Ribeye Steak', qty: 2, status: 'preparing', notes: 'Medium rare' },
      { name: 'Pan-Seared Nile Perch', qty: 1, status: 'preparing' },
      { name: 'Habesha Draft Beer', qty: 3, status: 'served' },
    ],
  });

  await createOrder({
    tableNumber: '4',
    status: 'served',
    paymentStatus: 'unpaid',
    orderType: 'digital',
    createdAt: minsAgo(32),
    items: [
      { name: 'Shekla Tibs', qty: 2, status: 'served' },
      { name: 'Crispy Sambusa Trio', qty: 2, status: 'served' },
      { name: 'Habesha Draft Beer', qty: 4, status: 'served' },
    ],
  });

  // Completed Paid Orders (for Analytics & Order History)
  await createOrder({
    tableNumber: '3',
    status: 'completed',
    paymentStatus: 'paid',
    orderType: 'digital',
    createdAt: hoursAgo(2),
    customerPhone: '+251911245890',
    items: [
      { name: 'Chechebsa Special', qty: 2, status: 'served' },
      { name: 'Traditional Jebena Buna', qty: 2, status: 'served' },
    ],
  });

  await createOrder({
    tableNumber: 'T-1',
    status: 'completed',
    paymentStatus: 'paid',
    orderType: 'cash',
    createdAt: hoursAgo(4),
    items: [
      { name: 'Full Palace Breakfast', qty: 2, status: 'served' },
      { name: 'Iced Caramel Macchiato', qty: 2, status: 'served' },
    ],
  });

  await createOrder({
    tableNumber: 'VIP-2',
    status: 'completed',
    paymentStatus: 'paid',
    orderType: 'digital',
    createdAt: hoursAgo(18),
    customerPhone: '+251911889900',
    items: [
      { name: 'Chargrilled Ribeye Steak', qty: 3, status: 'served' },
      { name: 'Truffle Mushroom Risotto', qty: 1, status: 'served' },
      { name: 'Warm Chocolate Lava Cake', qty: 2, status: 'served' },
    ],
  });

  await createOrder({
    tableNumber: '1',
    status: 'completed',
    paymentStatus: 'paid',
    orderType: 'digital',
    createdAt: hoursAgo(26),
    items: [
      { name: 'Doro Wat', qty: 2, status: 'served' },
      { name: 'Special Kitfo', qty: 1, status: 'served' },
      { name: 'Tej Carafe (Honey Wine)', qty: 2, status: 'served' },
    ],
  });

  await createOrder({
    tableNumber: '2',
    status: 'completed',
    paymentStatus: 'paid',
    orderType: 'cash',
    createdAt: hoursAgo(48),
    items: [
      { name: 'Grilled Chicken Caesar Salad', qty: 2, status: 'served' },
      { name: 'Pan-Seared Nile Perch', qty: 2, status: 'served' },
      { name: 'Classic Tiramisu', qty: 2, status: 'served' },
    ],
  });

  // 11. Inventory Items
  await db.insert(inventoryItems).values([
    { hotelId, name: 'Prime Beef Tenderloin', unit: 'kg', stockQuantity: '28.50', unitPrice: '950.00', lowStockThreshold: '8.00' },
    { hotelId, name: 'Teff Flour (White)', unit: 'kg', stockQuantity: '65.00', unitPrice: '140.00', lowStockThreshold: '15.00' },
    { hotelId, name: 'Niter Kibbeh (Spiced Butter)', unit: 'kg', stockQuantity: '12.00', unitPrice: '680.00', lowStockThreshold: '4.00' },
    { hotelId, name: 'Free-Range Chicken', unit: 'pcs', stockQuantity: '22.00', unitPrice: '520.00', lowStockThreshold: '6.00' },
    { hotelId, name: 'Nile Perch Fillets', unit: 'kg', stockQuantity: '4.50', unitPrice: '620.00', lowStockThreshold: '5.00' },
    { hotelId, name: 'Yirgacheffe Coffee Beans', unit: 'kg', stockQuantity: '18.00', unitPrice: '780.00', lowStockThreshold: '5.00' },
    { hotelId, name: 'Fresh Avocados', unit: 'kg', stockQuantity: '14.00', unitPrice: '110.00', lowStockThreshold: '4.00' },
    { hotelId, name: 'Wildflower Honey', unit: 'L', stockQuantity: '9.50', unitPrice: '550.00', lowStockThreshold: '3.00' },
  ]);

  // 12. Reservations
  const today = new Date();
  const resTime = (h: number, addDays = 0) => {
    const d = new Date(today);
    d.setDate(d.getDate() + addDays);
    d.setHours(h, 0, 0, 0);
    return d;
  };

  await db.insert(reservations).values([
    {
      hotelId,
      tableId: tableMap['VIP-2'],
      customerName: 'Selamawit Bekele',
      customerPhone: '+251911456789',
      guestCount: 8,
      reservationDate: resTime(19),
      startTime: resTime(19),
      endTime: resTime(21),
      status: 'confirmed',
      notes: 'Anniversary dinner — complimentary dessert requested',
    },
    {
      hotelId,
      tableId: tableMap['T-1'],
      customerName: 'Daniel Mekonnen',
      customerPhone: '+251922778899',
      guestCount: 4,
      reservationDate: resTime(20),
      startTime: resTime(20),
      endTime: resTime(22),
      status: 'pending',
      notes: 'Garden terrace table preferred',
    },
    {
      hotelId,
      tableId: tableMap['VIP-1'],
      customerName: 'Dr. Helena Tadesse',
      customerPhone: '+251911332211',
      guestCount: 6,
      reservationDate: resTime(13, 1),
      startTime: resTime(13, 1),
      endTime: resTime(15, 1),
      status: 'confirmed',
      notes: 'Executive lunch meeting',
    },
  ]);

  // 13. Customer Profiles
  await db.insert(customerProfiles).values([
    {
      hotelId,
      name: 'Abebe Bikila Jr.',
      phone: '+251911245890',
      visitCount: 14,
      totalSpent: '18450.00',
      lastVisit: minsAgo(4),
      loyaltyPoints: 920,
      favoriteItems: ['Special Kitfo', 'Traditional Jebena Buna'],
    },
    {
      hotelId,
      name: 'Selamawit Bekele',
      phone: '+251911889900',
      visitCount: 9,
      totalSpent: '14200.00',
      lastVisit: minsAgo(19),
      loyaltyPoints: 710,
      favoriteItems: ['Chargrilled Ribeye Steak', 'Warm Chocolate Lava Cake'],
    },
    {
      hotelId,
      name: 'Yohannes Girma',
      phone: '+251922334455',
      visitCount: 5,
      totalSpent: '6340.00',
      lastVisit: minsAgo(7),
      loyaltyPoints: 315,
      favoriteItems: ['Palace Wagyu Burger', 'Fresh Mango & Passion Juice'],
    },
  ]);

  console.log('Seeded Habesha Palace with realistic hotel, menu, tables, orders, inventory, reservations & guests.');
  process.exit(0);
}

seedDemoHotel().catch((err) => {
  console.error('Failed to seed demo hotel:', err);
  process.exit(1);
});
