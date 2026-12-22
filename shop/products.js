/* ===== נתוני החנות של קדם: המקום היחיד לעדכון מחירים, מידות, מלאי, תמונות ומשלוח =====
   בהמשך הנתונים האלה יגיעו מלשונית "מלאי" בגיליון, והקובץ הזה ישמש רק כגיבוי.
   כל מה שבאתר (כרטיסי הקולקציה, חלון השמלה, הסל ודף התשלום) נבנה מהרשימה הזו. */
window.KEDAM_SHOP = {
  currency: '₪',

  // סדר המידות כפי שיוצגו בחלון השמלה
  sizes: ['XS', 'S', 'M', 'L'],

  // דרכי משלוח (המחירים זמניים)
  shipping: [
    { id: 'home',   label: 'משלוח עד הבית', price: 30, needsAddress: true },
    { id: 'pickup', label: 'איסוף עצמי',    price: 0,  needsAddress: false }
  ],

  // דרכי תשלום לבחירה בדף התשלום
  payments: [
    { id: 'bit',    label: 'ביט' },
    { id: 'paybox', label: 'פייבוקס' },
    { id: 'self',   label: 'תיאום תשלום עצמאי' }
  ],

  // השמלות. מלאי = כמה נשארו מכל מידה (0 = אזלה)
  products: [
    {
      id: 'floral',
      name: 'שמלת פרחים',
      price: 690,                       // מחיר זמני
      images: ['shop/img/floral-1.jpg', 'shop/img/floral-2.jpg', 'shop/img/floral-3.jpg', 'shop/img/floral-4.jpg'],
      stock: { XS: 3, S: 7, M: 5, L: 2 }
    },
    {
      id: 'sand',
      name: 'שמלת חול',
      price: 740,
      images: ['shop/img/sand-1.jpg', 'shop/img/sand-2.jpg', 'shop/img/sand-3.jpg', 'shop/img/sand-4.jpg'],
      stock: { XS: 1, S: 4, M: 9, L: 6 }
    }
  ]
};
