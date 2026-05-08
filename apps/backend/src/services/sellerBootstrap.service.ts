import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";

const DEFAULT_WELCOME_MESSAGE = `Assalomu alaykum!
Do'konimizga xush kelibsiz.

Mahsulotlar, narxlar yoki buyurtma haqida yozishingiz mumkin.
Sizga eng yaxshi variantni topib beraman.`;

export const DEFAULT_GUARANTEE_INFO = [
  "Mahsulot turiga qarab kafolat shartlari oldindan aytiladi.",
  "Texnik mahsulotlarda ishga tushirib tekshirish bo'yicha yordam beramiz.",
  "Zavod nuqsoni aniqlansa, imkon qadar tez yechim beriladi.",
].join(" ");

export const DEFAULT_RETURN_POLICY = [
  "7 kun ichida zavod nuqsoni bo'lsa almashtirish bo'yicha yordam beramiz.",
  "Qadoq va holati saqlangan mahsulotlar bo'yicha qayta ko'rib chiqiladi.",
  "Har bir holat mahsulot turiga qarab individual tekshiriladi.",
].join(" ");

const DEFAULT_SELLING_POINT_LIBRARY = [
  "Kundalik foydalanish uchun qulay.",
  "Eng ko'p so'raladigan variantlardan.",
  "Narx va sifat muvozanati yaxshi.",
  "Sotuvda tez aylanadigan model.",
  "Boshlanish uchun ishonchli tanlov.",
  "Sovg'a uchun ham mos variant.",
  "Amaliy va ixcham yechim.",
  "Qulay foydalanish uchun o'ylangan.",
  "Mijozlar ko'p tanlaydigan turdan.",
  "Byudjetga nisbatan foydali variant.",
  "Sifatli materialdan tayyorlangan.",
  "Tez tavsiya beriladigan model.",
  "Uy va ish uchun mos keladi.",
  "Uzoqroq foydalanishga qulay variant.",
  "Ko'p holatda universal tanlov.",
];

const DEFAULT_FAQS = [
  {
    question: "Yetkazib berish bormi?",
    answer: "Ha, yetkazib berish xizmati mavjud. Manzilingizga qarab narx va muddatni aniqlab beramiz.",
    category: "Delivery",
  },
  {
    question: "Qancha vaqtda yetadi?",
    answer: "Odatda buyurtmalar 1-24 soat ichida yetkaziladi. Aniq vaqt manzilga qarab aytiladi.",
    category: "Delivery",
  },
  {
    question: "To'lov qanday qilinadi?",
    answer: "To'lovni naqd, karta yoki bank o'tkazma orqali qilishingiz mumkin.",
    category: "Payment",
  },
  {
    question: "Mahsulot originalmi?",
    answer: "Do'kondagi mahsulotlar sifat nazoratidan o'tgan. Har bir model bo'yicha kelib chiqishi va xususiyatini aniq aytamiz.",
    category: "Quality",
  },
  {
    question: "Kafolat bormi?",
    answer: "Kafolat mavjud bo'lsa albatta oldindan aytamiz. Modelga qarab kafolat shartlari farq qiladi.",
    category: "Guarantee",
  },
];

type BaseProductSeed = {
  name: string;
  price: number;
  description: string;
  tags: string[];
  brand?: string;
  color?: string;
  size?: string;
  benefit?: string;
  sellingPoints?: string[];
  attributes?: Record<string, string | number | boolean>;
  bestseller?: boolean;
  discount?: boolean;
};

type SeededProduct = BaseProductSeed & {
  category: string;
  stockStatus: "in_stock";
};

function buildCategoryProducts(category: string, items: BaseProductSeed[]): SeededProduct[] {
  return items.map((item, index) => ({
    ...item,
    benefit: item.benefit ?? item.description,
    sellingPoints:
      item.sellingPoints ??
      [
        DEFAULT_SELLING_POINT_LIBRARY[index % DEFAULT_SELLING_POINT_LIBRARY.length],
        item.bestseller ? "Eng ko'p tanlanadigan variantlardan." : "Qisqa muddatda tavsiya berishga qulay model.",
        item.description,
      ],
    attributes: item.attributes ?? {},
    category,
    stockStatus: "in_stock" as const,
  }));
}

const DEFAULT_PRODUCTS: SeededProduct[] = [
  ...buildCategoryProducts("Electronics", [
    { name: "AirPods Lite", price: 189000, description: "Kundalik foydalanish uchun qulay simsiz quloqchin.", tags: ["airpods", "audio", "quloqchin"], bestseller: true },
    { name: "AirPods Pro 2", price: 399000, description: "Shovqinni pasaytiruvchi va ovozi tiniq premium model.", tags: ["airpods", "pro", "audio"], bestseller: true },
    { name: "TWS Neo Buds", price: 159000, description: "Byudjetga mos, batareyasi yaxshi TWS quloqchin.", tags: ["earbuds", "tws", "audio"] },
    { name: "Smart Watch Active", price: 279000, description: "Kunlik faollik va qo'ng'iroqlarni kuzatish uchun aqlli soat.", tags: ["watch", "smart", "wearable"] },
    { name: "Smart Watch Pro", price: 459000, description: "Katta ekranli va uzoq quvvat ushlaydigan premium aqlli soat.", tags: ["watch", "premium", "smart"] },
    { name: "Mini Speaker Go", price: 169000, description: "Yengil va portativ bluetooth karnay.", tags: ["speaker", "bluetooth", "audio"] },
    { name: "SoundBox Max", price: 349000, description: "Kuchli bass va uzoq batareya bilan portativ karnay.", tags: ["speaker", "music", "premium"] },
    { name: "Tablet S8", price: 1199000, description: "O'qish va ish uchun mos katta ekranli planshet.", tags: ["tablet", "device", "screen"] },
    { name: "Phone X Mini", price: 1499000, description: "Ixcham va tezkor kundalik smartfon.", tags: ["phone", "smartphone", "mobile"] },
    { name: "Phone X Pro", price: 2299000, description: "Kamera va unumdorlikka urg'u berilgan flagship model.", tags: ["phone", "camera", "premium"], bestseller: true },
    { name: "Laptop Air 13", price: 4499000, description: "O'qish, ofis va sayohat uchun yengil noutbuk.", tags: ["laptop", "notebook", "office"] },
    { name: "Laptop Pro 15", price: 6999000, description: "Dasturlash va og'ir ishlar uchun quvvatli noutbuk.", tags: ["laptop", "pro", "work"] },
    { name: "Gaming Laptop G5", price: 8299000, description: "O'yin va render uchun kuchli videokartali model.", tags: ["gaming", "laptop", "performance"] },
    { name: "Webcam HD Live", price: 219000, description: "Onlayn dars va uchrashuvlar uchun HD kamera.", tags: ["webcam", "stream", "office"] },
    { name: "Wireless Mouse M2", price: 99000, description: "Shovqinsiz va qulay simsiz sichqoncha.", tags: ["mouse", "wireless", "office"] },
    { name: "Mechanical Keyboard K87", price: 329000, description: "Tezkor yozish va o'yin uchun mexanik klaviatura.", tags: ["keyboard", "gaming", "office"] },
    { name: "Monitor 24 IPS", price: 1399000, description: "Ko'zga qulay ranglar bilan 24 dyuymli monitor.", tags: ["monitor", "screen", "office"] },
    { name: "Monitor 27 Pro", price: 1999000, description: "Katta ekran va yuqori aniqlikdagi premium monitor.", tags: ["monitor", "display", "premium"] },
    { name: "Router Home WiFi 6", price: 459000, description: "Uy va ofis uchun tezkor barqaror internet router.", tags: ["router", "wifi", "internet"] },
    { name: "Security Cam Mini", price: 289000, description: "Uy kuzatuvi uchun ixcham smart kamera.", tags: ["camera", "security", "smart"] },
    { name: "Smart Lamp Touch", price: 149000, description: "Yotoqxona va ish stoli uchun sensorli lampa.", tags: ["lamp", "smart", "home"] },
    { name: "Portable SSD 512GB", price: 579000, description: "Tezkor fayl saqlash uchun tashqi SSD.", tags: ["ssd", "storage", "memory"] },
    { name: "USB Microphone Voice", price: 259000, description: "Podkast va onlayn dars uchun toza ovozli mikrofon.", tags: ["microphone", "voice", "recording"] },
    { name: "Projector Beam Mini", price: 1899000, description: "Uy kinoteatri va prezentatsiya uchun mini proyektor.", tags: ["projector", "home", "office"] },
    { name: "E-Reader Light", price: 899000, description: "Ko'zga qulay elektron kitob o'quvchi.", tags: ["reader", "books", "screen"] },
  ]),
  ...buildCategoryProducts("Accessories", [
    { name: "Fast Charger 20W", price: 79000, description: "Telefon uchun tez quvvatlovchi adapter.", tags: ["charger", "adapter", "fast"] },
    { name: "Fast Charger 33W", price: 119000, description: "Ko'p modelga mos kuchli tezkor adapter.", tags: ["charger", "fast", "phone"], bestseller: true },
    { name: "Power Bank 10000", price: 169000, description: "Kun bo'yi yetadigan ixcham power bank.", tags: ["power bank", "battery", "portable"] },
    { name: "Power Bank 20000", price: 249000, description: "Uzoq safar uchun katta sig'imli power bank.", tags: ["power bank", "travel", "battery"], bestseller: true },
    { name: "USB-C Cable Pro", price: 39000, description: "Mustahkam va tez uzatishli Type-C kabel.", tags: ["cable", "usb-c", "charger"] },
    { name: "Lightning Cable Flex", price: 49000, description: "Apple qurilmalari uchun egiluvchan kabel.", tags: ["cable", "iphone", "lightning"] },
    { name: "Phone Case Clear", price: 35000, description: "Smartfonni himoya qiluvchi shaffof g'ilof.", tags: ["case", "phone", "cover"] },
    { name: "Phone Case Armor", price: 59000, description: "Qalin himoyali va zarbaga chidamli g'ilof.", tags: ["case", "armor", "cover"] },
    { name: "MagSafe Case Plus", price: 89000, description: "Magnitli quvvatlashga mos premium g'ilof.", tags: ["case", "magsafe", "premium"] },
    { name: "Screen Protector Glass", price: 29000, description: "Telefon ekrani uchun himoya oynasi.", tags: ["glass", "screen", "protector"] },
    { name: "Laptop Sleeve Soft", price: 79000, description: "Noutbukni tirnalishdan asraydigan yeng.", tags: ["laptop", "sleeve", "bag"] },
    { name: "Backpack Urban Tech", price: 199000, description: "Laptop va aksessuarlar uchun shahar ryukzagi.", tags: ["bag", "backpack", "laptop"] },
    { name: "Cable Organizer Mini", price: 25000, description: "Simlarni tartibli saqlash uchun organayzer.", tags: ["organizer", "cable", "desk"] },
    { name: "Wireless Charger Pad", price: 149000, description: "Telefon va quloqchin uchun qulay simsiz quvvatlash.", tags: ["wireless", "charger", "pad"] },
    { name: "Car Charger Dual", price: 69000, description: "Mashina uchun ikki portli zaryadlovchi.", tags: ["car", "charger", "usb"] },
    { name: "Earbuds Case Pouch", price: 32000, description: "Quloqchin qutisi uchun yumshoq himoya g'ilof.", tags: ["airpods", "case", "pouch"] },
    { name: "Tripod Flex", price: 59000, description: "Telefon va kamera uchun egiluvchan tripod.", tags: ["tripod", "camera", "phone"] },
    { name: "Ring Light Studio", price: 139000, description: "Kontent va videoqo'ng'iroq uchun ring light.", tags: ["light", "studio", "video"] },
    { name: "Memory Card 128GB", price: 99000, description: "Kamera va telefon uchun tezkor xotira kartasi.", tags: ["memory", "card", "storage"] },
    { name: "OTG Adapter Duo", price: 29000, description: "Telefon va fleshka ulash uchun universal adapter.", tags: ["adapter", "otg", "usb"] },
    { name: "Headphone Stand Wood", price: 89000, description: "Stol uchun chiroyli quloqchin stendi.", tags: ["stand", "headphone", "desk"] },
    { name: "Smart Tag Finder", price: 129000, description: "Kalit va sumka uchun kuzatuv trekeri.", tags: ["tag", "tracker", "smart"] },
    { name: "Camera Lens Protector", price: 24000, description: "Telefon kamerasi uchun himoya to'plami.", tags: ["camera", "protector", "phone"] },
    { name: "Desk Mat Pro", price: 99000, description: "Sichqoncha va klaviatura uchun keng stol qoplami.", tags: ["desk", "mat", "office"] },
    { name: "Travel Adapter World", price: 159000, description: "Turli rozetkalarga mos universal adapter.", tags: ["travel", "adapter", "charger"] },
  ]),
  ...buildCategoryProducts("Clothing", [
    { name: "Basic T-Shirt White", price: 89000, description: "Har kuni kiyish uchun yumshoq oq futbolka.", tags: ["t-shirt", "basic", "white"], bestseller: true },
    { name: "Basic T-Shirt Black", price: 89000, description: "Universal qora futbolka, kundalik uslub uchun.", tags: ["t-shirt", "basic", "black"] },
    { name: "Oversize Tee Sand", price: 119000, description: "Erkin fasonli zamonaviy oversize futbolka.", tags: ["t-shirt", "oversize", "casual"] },
    { name: "Premium Polo Navy", price: 169000, description: "Saranjom va ixcham ko'rinish uchun polo futbolka.", tags: ["polo", "shirt", "classic"] },
    { name: "Hoodie Classic Gray", price: 229000, description: "Issiq va qulay kundalik xudi.", tags: ["hoodie", "warm", "casual"], bestseller: true },
    { name: "Hoodie Street Black", price: 259000, description: "Ko'cha uslubidagi zich matoli qora xudi.", tags: ["hoodie", "street", "black"] },
    { name: "Sweatshirt Urban", price: 199000, description: "Sodda, qulay va har faslga mos svitshot.", tags: ["sweatshirt", "casual", "urban"] },
    { name: "Denim Jacket Blue", price: 319000, description: "Klassik ko'k jinsi kurtka.", tags: ["jacket", "denim", "outerwear"] },
    { name: "Bomber Jacket Night", price: 379000, description: "Yengil va uslubli bomber kurtka.", tags: ["jacket", "bomber", "style"] },
    { name: "Jogger Pants Sport", price: 179000, description: "Sport va kundalik yurish uchun qulay jogger.", tags: ["pants", "jogger", "sport"] },
    { name: "Chino Pants Beige", price: 219000, description: "Ofis va kundalik uslub uchun chino shim.", tags: ["pants", "chino", "classic"] },
    { name: "Jeans Regular Fit", price: 239000, description: "Har kuni uchun mos regular fit jinsi shim.", tags: ["jeans", "denim", "pants"] },
    { name: "Shirt Oxford Blue", price: 199000, description: "Toza ko'rinish beradigan oxford ko'ylak.", tags: ["shirt", "oxford", "office"] },
    { name: "Shirt Linen Sand", price: 229000, description: "Yengil va yozgi matodan tikilgan ko'ylak.", tags: ["shirt", "linen", "summer"] },
    { name: "Track Suit Flex", price: 339000, description: "Faollik va sayr uchun sport kostyum.", tags: ["tracksuit", "sport", "set"] },
    { name: "Winter Hoodie Fleece", price: 299000, description: "Ichki qismi yumshoq va iliq qishki xudi.", tags: ["hoodie", "winter", "fleece"] },
    { name: "Cap Minimal", price: 69000, description: "Quyoshli kunlar uchun minimal kepka.", tags: ["cap", "hat", "casual"] },
    { name: "Beanie Soft", price: 59000, description: "Sovuq kunlar uchun yumshoq shapka.", tags: ["beanie", "winter", "hat"] },
    { name: "Puffer Vest Light", price: 279000, description: "Yengil va issiq pufkali jilet.", tags: ["vest", "outerwear", "winter"] },
    { name: "Premium Hoodie Cream", price: 329000, description: "Yuqori sifatli matodan tikilgan premium xudi.", tags: ["hoodie", "premium", "fashion"] },
    { name: "Cargo Pants Utility", price: 249000, description: "Ko'p cho'ntakli zamonaviy cargo shim.", tags: ["cargo", "pants", "street"] },
    { name: "Long Sleeve Basic", price: 109000, description: "Fasl oralig'i uchun qulay uzun yengli futbolka.", tags: ["long sleeve", "basic", "casual"] },
    { name: "Classic Shorts", price: 129000, description: "Yozgi kunlar uchun qulay shorti.", tags: ["shorts", "summer", "casual"] },
    { name: "Home Set Comfort", price: 189000, description: "Uyda kiyish uchun yumshoq to'plam.", tags: ["homewear", "comfort", "set"] },
    { name: "Rain Jacket Pack", price: 259000, description: "Yengil yomg'irga chidamli kurtka.", tags: ["rain", "jacket", "travel"] },
  ]),
  ...buildCategoryProducts("Home goods", [
    { name: "Storage Box Fold", price: 69000, description: "Uy jihozlarini tartibli saqlash uchun quti.", tags: ["storage", "box", "home"] },
    { name: "Organizer Shelf Mini", price: 119000, description: "Kichik buyumlar uchun tokchali organayzer.", tags: ["organizer", "shelf", "home"] },
    { name: "Vacuum Flask 1L", price: 129000, description: "Issiq-sovuqni uzoq saqlaydigan termos.", tags: ["flask", "kitchen", "travel"] },
    { name: "Ceramic Mug Set", price: 99000, description: "Kundalik choy-qahva uchun chiroyli krujkalar to'plami.", tags: ["mug", "kitchen", "set"] },
    { name: "Kitchen Knife Pro", price: 149000, description: "Oshxona uchun o'tkir va qulay pichoq.", tags: ["knife", "kitchen", "cooking"] },
    { name: "Cutting Board Bamboo", price: 79000, description: "Mustahkam bambuk taxta.", tags: ["board", "kitchen", "bamboo"] },
    { name: "Pan Non-Stick 24", price: 219000, description: "Yopishmaydigan qoplamali tova.", tags: ["pan", "kitchen", "cookware"], bestseller: true },
    { name: "Cookware Set Daily", price: 459000, description: "Kundalik pishirish uchun amaliy idishlar to'plami.", tags: ["cookware", "kitchen", "set"] },
    { name: "Bedside Lamp Warm", price: 139000, description: "Yumshoq yorug'lik beruvchi tungi lampa.", tags: ["lamp", "bedroom", "light"] },
    { name: "Aroma Diffuser Calm", price: 199000, description: "Xonaga yoqimli muhit beruvchi aroma diffuser.", tags: ["aroma", "home", "relax"] },
    { name: "Wall Clock Simple", price: 89000, description: "Uy va ofis uchun sodda devor soati.", tags: ["clock", "decor", "home"] },
    { name: "Laundry Basket Soft", price: 119000, description: "Kiyimlar uchun buklanadigan savat.", tags: ["laundry", "basket", "home"] },
    { name: "Cleaning Set Compact", price: 169000, description: "Uy tozaligi uchun ixcham to'plam.", tags: ["cleaning", "home", "set"] },
    { name: "Bathroom Shelf Duo", price: 149000, description: "Hammom buyumlari uchun ikki qavatli tokcha.", tags: ["bathroom", "shelf", "home"] },
    { name: "Mirror LED Touch", price: 299000, description: "LED yoritgichli sensor boshqaruvli oynak.", tags: ["mirror", "led", "bathroom"] },
    { name: "Blanket Soft Winter", price: 249000, description: "Yumshoq va issiq qishki pled.", tags: ["blanket", "winter", "bedroom"], bestseller: true },
    { name: "Pillow Comfort", price: 129000, description: "Bo'yin uchun qulay yostiq.", tags: ["pillow", "sleep", "bedroom"] },
    { name: "Table Clock Digital", price: 109000, description: "Stol uchun raqamli soat va budilnik.", tags: ["clock", "digital", "desk"] },
    { name: "Water Filter Jug", price: 159000, description: "Ichimlik suvini tozalash uchun filtrli idish.", tags: ["water", "filter", "kitchen"] },
    { name: "Food Container Set", price: 99000, description: "Oziq-ovqat saqlash uchun yopiq konteynerlar.", tags: ["container", "kitchen", "storage"] },
    { name: "Shoe Rack Home", price: 189000, description: "Poyabzalni tartibli saqlash uchun tokcha.", tags: ["shoe", "rack", "home"] },
    { name: "Curtain Blackout", price: 279000, description: "Xonani qorong'iroq qiluvchi sifatli parda.", tags: ["curtain", "bedroom", "home"] },
    { name: "Mini Iron Steam", price: 179000, description: "Safar va uy uchun qulay bug'li dazmol.", tags: ["iron", "steam", "home"] },
    { name: "Air Humidifier Pure", price: 239000, description: "Xona havosini namlab turuvchi qurilma.", tags: ["humidifier", "air", "home"], bestseller: true },
    { name: "Storage Basket Woven", price: 79000, description: "Dekorativ ko'rinishdagi saqlash savati.", tags: ["basket", "storage", "decor"] },
  ]),
];

export async function ensureSellerDefaults(sellerId: string) {
  const [productCount, faqCount] = await Promise.all([
    prisma.product.count({ where: { sellerId } }),
    prisma.fAQ.count({ where: { sellerId } }),
  ]);

  const operations: Prisma.PrismaPromise<unknown>[] = [
    prisma.businessProfile.upsert({
      where: { sellerId },
      update: {},
      create: {
        sellerId,
        businessName: "Sellora AI Store",
        businessCategory: "General retail",
        phone: "+998 90 000 00 00",
        address: "Toshkent",
        workingHours: "Har kuni 09:00 - 21:00",
        deliveryInfo: "Toshkent bo'ylab yetkazib berish mavjud.",
        paymentInfo: "Naqd, karta, bank o'tkazma",
        guaranteeInfo: DEFAULT_GUARANTEE_INFO,
        returnPolicy: DEFAULT_RETURN_POLICY,
        location: "https://maps.google.com/?q=Tashkent",
        salesTone: "friendly, concise, sales-focused",
        deliveryEnabled: true,
        pickupEnabled: true,
        storeAddress: "Toshkent",
        deliveryZones: [],
        baseDeliveryFee: new Prisma.Decimal(15000),
        estimatedDeliveryTime: "1-3 soat",
        pickupPreparationTime: "30-60 daqiqa",
      },
    }),
    prisma.botConfig.upsert({
      where: { sellerId },
      update: {
        welcomeMessage: DEFAULT_WELCOME_MESSAGE,
        isActive: true,
      },
      create: {
        sellerId,
        welcomeMessage: DEFAULT_WELCOME_MESSAGE,
        isActive: true,
      },
    }),
  ];

  if (faqCount === 0) {
    operations.push(
      prisma.fAQ.createMany({
        data: DEFAULT_FAQS.map((faq) => ({
          sellerId,
          ...faq,
        })),
      }),
    );
  }

  if (productCount === 0) {
    operations.push(
      prisma.product.createMany({
        data: DEFAULT_PRODUCTS.map((product) => ({
          sellerId,
          name: product.name,
          category: product.category,
          brand: product.brand,
          color: product.color,
          size: product.size,
          price: new Prisma.Decimal(product.price),
          description: product.description,
          benefit: product.benefit,
          sellingPoints: product.sellingPoints ?? [],
          attributes: product.attributes,
          stockStatus: product.stockStatus,
          tags: product.tags,
          bestseller: product.bestseller ?? false,
          discount: product.discount ?? false,
        })),
      }),
    );
  }

  await prisma.$transaction(operations);
}

export { DEFAULT_WELCOME_MESSAGE };
