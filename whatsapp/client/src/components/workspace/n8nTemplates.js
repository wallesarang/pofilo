import { makeStepId, makeEdgeId, makeOptId } from './n8nNodes.js';

export const TEMPLATE_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'order', label: 'Order & Store' },
  { id: 'support', label: 'Support & Tickets' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'food', label: 'Food & Cafe' },
  { id: 'health', label: 'Clinic & Health' },
  { id: 'realestate', label: 'Real Estate' },
  { id: 'education', label: 'Education' },
  { id: 'travel', label: 'Travel & Stay' },
  { id: 'lifestyle', label: 'Salon & Gym' },
  { id: 'business', label: 'SaaS & Agency' },
  { id: 'local', label: 'Events & Local' },
  { id: 'meta', label: 'Meta Buttons' },
  { id: 'crm_pro', label: 'CRM Sync (Pro)' },
  { id: 'ai_pro', label: 'AI Concierge (Pro)' },
  { id: 'marketing_pro', label: 'Marketing (Pro)' }
];

// Compact template definition helper
function tpl(id, name, category, plan, pattern, desc, keywords, spec = {}) {
  return { id, name, category, plan, pattern, desc, keywords, spec };
}

// ============================================================================
// 100 FREE BOT TEMPLATES (100% Free — Word Triggers, 1-2-3-4 Menus, Orders, Tickets, UPI, Sheets)
// ============================================================================
const FREE_TEMPLATES = [
  // ---- 1. ORDER & STORE (16 FREE) ----
  tpl('ord_product_full', 'Order a Product — Full Checkout Bot', 'order', 'free', 'order_flow',
    'Complete product ordering bot: 1-2-3-4 menu, item & quantity capture, delivery address, UPI payment & #ORD confirmation.',
    ['order', 'buy', 'shop', 'hi', 'menu'],
    { itemPrompt: 'Which product & quantity would you like to order?', amount: '₹799', upi: 'yourstore@upi', offer: 'WELCOME10 · 10% OFF' }),
  tpl('ord_clothing_boutique', 'Clothing & Boutique Order Bot', 'order', 'free', 'order_flow',
    'Takes dress/t-shirt orders with size (S/M/L/XL), color choice, delivery address & instant UPI checkout.',
    ['dress', 'shirt', 'order', 'size', 'shop'],
    { itemPrompt: 'Share the outfit name, size (S/M/L/XL) & color you want to order:', amount: '₹1,299', upi: 'boutique@upi', offer: 'STYLE15 · 15% OFF' }),
  tpl('ord_grocery_express', 'Grocery & Mart Doorstep Order Bot', 'order', 'free', 'order_flow',
    'Accept daily grocery lists on WhatsApp, collect doorstep address, slot & UPI payment.',
    ['grocery', 'mart', 'order', 'vegetables', 'milk'],
    { itemPrompt: 'Reply with your grocery items & quantities (e.g. 2kg Rice, 1L Milk):', amount: '₹550', upi: 'mart@upi', offer: 'FREE DELIVERY > ₹499' }),
  tpl('ord_custom_cake', 'Bakery & Custom Cake Order Bot', 'order', 'free', 'order_flow',
    'Capture cake flavor, weight (0.5kg/1kg), message on cake, delivery date & advance UPI payment.',
    ['cake', 'bakery', 'order', 'pastry', 'birthday'],
    { itemPrompt: 'Share Cake Flavor, Weight (0.5kg/1kg/2kg) & message to write on cake:', amount: '₹650', upi: 'bakery@upi', offer: 'SWEET10 · 10% OFF' }),
  tpl('ord_electronics_store', 'Mobile & Electronics Store Order Bot', 'order', 'free', 'order_flow',
    'Share gadget prices, warranty details, take model order & send payment link.',
    ['mobile', 'phone', 'laptop', 'gadget', 'order'],
    { itemPrompt: 'Which brand/model & storage variant would you like to order?', amount: '₹2,499', upi: 'techstore@upi', offer: 'TECH5 · ₹500 OFF' }),
  tpl('ord_jewelry_store', 'Jewelry & Accessories Order Bot', 'order', 'free', 'order_flow',
    'Showcase collections, take custom ring/necklace orders & share insured delivery info.',
    ['jewelry', 'ring', 'necklace', 'gold', 'order'],
    { itemPrompt: 'Share the design code or jewelry item you wish to order:', amount: '₹1,999', upi: 'jewels@upi', offer: 'SHINE10 · 10% OFF' }),
  tpl('ord_cosmetics_skincare', 'Beauty & Skincare Order Bot', 'order', 'free', 'order_flow',
    'Menu for skincare kits, shade selection, doorstep order & coupon code.',
    ['skincare', 'beauty', 'serum', 'cream', 'order'],
    { itemPrompt: 'Which skincare/beauty products & shades would you like to order?', amount: '₹899', upi: 'glow@upi', offer: 'GLOW15 · 15% OFF' }),
  tpl('ord_pharmacy_meds', 'Pharmacy & Medicine Order Bot', 'order', 'free', 'order_flow',
    'Collect prescription photo or medicine list, delivery address & confirm dispatch.',
    ['medicine', 'pharmacy', 'tablet', 'rx', 'order'],
    { itemPrompt: 'Send your prescription photo or list of medicines needed:', amount: '₹350', upi: 'pharma@upi', offer: 'FLAT 15% OFF MEDS' }),
  tpl('ord_flower_bouquet', 'Flower & Gift Bouquet Order Bot', 'order', 'free', 'order_flow',
    'Same-day flower bouquet order with recipient address, gift note & UPI payment.',
    ['flowers', 'bouquet', 'gift', 'roses', 'order'],
    { itemPrompt: 'Choose bouquet (Roses / Lilies / Mixed) & share the gift card note:', amount: '₹599', upi: 'florist@upi', offer: 'BLOOM10 · 10% OFF' }),
  tpl('ord_water_can', 'Drinking Water Can Delivery Bot', 'order', 'free', 'order_flow',
    '1-tap repeat 20L water can ordering with flat/house number & instant confirmation.',
    ['water', 'can', 'jar', 'delivery', 'order'],
    { itemPrompt: 'How many 20L water cans do you need today?', amount: '₹80', upi: 'water@upi', offer: 'MONTHLY PACK SAVE 10%' }),
  tpl('ord_printing_merch', 'Custom T-Shirt & Print Order Bot', 'order', 'free', 'order_flow',
    'Take custom merch, visiting cards, or banner print specs & quantity.',
    ['print', 'tshirt', 'mug', 'banner', 'order'],
    { itemPrompt: 'Share print item (T-Shirt/Cards/Banner), quantity & design details:', amount: '₹999', upi: 'printshop@upi', offer: 'BULK20 · 20% OFF' }),
  tpl('ord_pet_supplies', 'Pet Food & Supplies Order Bot', 'order', 'free', 'order_flow',
    'Order dog/cat food, toys & grooming supplies with home delivery.',
    ['pet', 'dog', 'cat', 'food', 'order'],
    { itemPrompt: 'Share pet type (Dog/Cat), food brand & pack weight:', amount: '₹1,150', upi: 'petshop@upi', offer: 'PAWS10 · 10% OFF' }),
  tpl('ord_books_stationery', 'Bookstore & Stationery Order Bot', 'order', 'free', 'order_flow',
    'Take book titles or school stationery bundle orders via WhatsApp.',
    ['book', 'books', 'stationery', 'notes', 'order'],
    { itemPrompt: 'Reply with the book title(s) or stationery kit you want to order:', amount: '₹450', upi: 'books@upi', offer: 'READ10 · 10% OFF' }),
  tpl('ord_wholesale_b2b', 'Wholesale & Bulk B2B Order Bot', 'order', 'free', 'lead_flow',
    'Capture distributor/retailer business name, MOQ quantity & GST details for bulk pricing.',
    ['wholesale', 'bulk', 'dealer', 'b2b', 'distributor'],
    { q1: 'Share your Shop/Company Name & products you need in bulk:', q2: 'What is your monthly order quantity & city?', tag: 'Wholesale', reply: 'Bulk inquiry saved! Our wholesale desk will send a rate sheet shortly.' }),
  tpl('ord_tracking_lookup', 'Order Tracking & Shipping Status Bot', 'order', 'free', 'menu_branch',
    'Let buyers check shipping status, download invoice, request return, or talk to support.',
    ['track', 'tracking', 'shipping', 'where', 'status'],
    { header: 'Order Tracking & Help — Reply 1–4:', items: ['Track Live Shipment', 'Download GST Invoice', 'Return / Exchange Item', 'Talk to Order Desk'],
      replies: ['Track your parcel live at https://example.com/track', 'Download your invoice at https://example.com/invoice', 'Reply with your Order ID & reason to start a return.', 'Connecting you to our Order Support team!'] }),
  tpl('ord_flash_coupon', 'Store Coupon & Flash Sale Claim Bot', 'order', 'free', 'menu_branch',
    'Instant discount code delivery, new arrivals showcase, store timings & order menu.',
    ['offer', 'coupon', 'discount', 'sale', 'promo'],
    { header: 'Exclusive Offers Today! Pick 1–4:', items: ['Claim 15% OFF Coupon', 'See Bestsellers', 'Shop Timings & Map', 'Place Quick Order'],
      replies: ['Use code *SAVE15* at checkout for 15% OFF!', 'Check our top-rated bestsellers in our Catalog!', 'Open Mon–Sat, 10 AM – 8 PM. Visit us anytime!', 'Reply ORDER to start your quick WhatsApp checkout!'] }),

  // ---- 2. SUPPORT & TICKETS (10 FREE) ----
  tpl('sup_ticket_desk', 'Universal Support Ticket Desk Bot', 'support', 'free', 'ticket_flow',
    'Ask issue details, auto-generate #TKT ID, log to Google Sheet & notify support team.',
    ['support', 'ticket', 'issue', 'problem', 'help'],
    { q: 'Please describe your issue in one message so we can open a support ticket right away:', prefix: 'TKT', category: 'General Support', priority: 'Normal' }),
  tpl('sup_urgent_p1', 'Urgent P1 Escalation Ticket Bot', 'support', 'free', 'ticket_flow',
    'Capture critical outage or urgent issue, generate #URG ticket & alert lead engineer immediately.',
    ['urgent', 'down', 'emergency', 'outage', 'critical'],
    { q: 'Describe the urgent issue and affected account/order immediately:', prefix: 'URG', category: 'P1 Emergency', priority: 'Urgent' }),
  tpl('sup_bug_report', 'Software Bug Report Ticket Bot', 'support', 'free', 'ticket_flow',
    'Collect bug steps, device/OS & auto-create #BUG ticket logged to Sheets.',
    ['bug', 'error', 'crash', 'glitch', 'broken'],
    { q: 'Share what happened, steps to reproduce & your device/browser:', prefix: 'BUG', category: 'Engineering', priority: 'High' }),
  tpl('sup_refund_intake', 'Refund & Cancellation Request Bot', 'support', 'free', 'ticket_flow',
    'Collect Order ID + refund reason and create a tracked #REF ticket for finance.',
    ['refund', 'cancel', 'money back', 'return'],
    { q: 'Please share your Order ID and reason for refund/cancellation:', prefix: 'REF', category: 'Refunds', priority: 'Normal' }),
  tpl('sup_warranty_claim', 'Warranty & Repair Service Ticket Bot', 'support', 'free', 'ticket_flow',
    'Log serial number, defect description & generate a #WRN service ticket.',
    ['warranty', 'repair', 'service', 'replace', 'damaged'],
    { q: 'Share your Product Serial Number, purchase date & issue description:', prefix: 'WRN', category: 'Warranty Repair', priority: 'Normal' }),
  tpl('sup_billing_help', 'Billing & Invoice Helpdesk Bot', 'support', 'free', 'ticket_flow',
    'Route payment failures, GST invoices & subscription queries to billing desk.',
    ['billing', 'invoice', 'receipt', 'payment failed', 'gst'],
    { q: 'Share your registered email, transaction ID & billing question:', prefix: 'BIL', category: 'Billing', priority: 'Normal' }),
  tpl('sup_isp_telecom', 'Internet / Fiber Outage Support Bot', 'support', 'free', 'menu_branch',
    '1-2-3-4 helpdesk for Slow Speed, No Internet, Bill Pay, and Technician Visit.',
    ['internet', 'wifi', 'fiber', 'broadband', 'no net'],
    { header: 'Fiber Support Desk — Reply 1–4:', items: ['No Internet / Red Light', 'Slow Speed Issue', 'Pay Monthly Bill', 'Book Technician Visit'],
      replies: ['Restart your router for 30s. If red light stays, reply TICKET to dispatch a technician.', 'Running line health check! Reply with your Customer ID.', 'Pay your broadband bill online at https://example.com/pay', 'Technician visit slot requested! Share your Customer ID & address.'] }),
  tpl('sup_callback_req', 'Phone Callback Request Bot', 'support', 'free', 'lead_flow',
    'Ask topic & preferred call time, tag CRM & alert support rep on WhatsApp.',
    ['call', 'call me', 'callback', 'phone', 'talk'],
    { q1: 'What would you like to discuss on the call?', q2: 'What time today works best for our callback?', tag: 'Callback', reply: 'Callback confirmed! Our team will call you at your requested slot.' }),
  tpl('sup_human_handover', 'Instant Human Agent Handover Bot', 'support', 'free', 'menu_branch',
    'Filter simple FAQs first and hand over complex chats straight to live team.',
    ['agent', 'human', 'representative', 'manager'],
    { header: 'How can we help you right now?', items: ['Check FAQs', 'Raise a Ticket', 'Connect to Live Agent', 'Office Contact Info'],
      replies: ['View top FAQs at https://example.com/faq', 'Reply TICKET to log a tracked request.', 'Transferring you to a live human agent right now!', 'Call +91 98765 43210 · Mon–Sat 10 AM – 7 PM.'] }),
  tpl('sup_csat_feedback', 'Customer Satisfaction (1–5 ⭐) Bot', 'support', 'free', 'lead_flow',
    'Collect post-service star rating & improvement comment logged to Google Sheets.',
    ['feedback', 'review', 'rate', 'rating', 'survey'],
    { q1: 'How would you rate our service from 1 (Poor) to 5 (Excellent) ⭐?', q2: 'Any quick suggestion or comment you would like to share?', tag: 'Feedback', reply: 'Thank you so much for your feedback, {name}!' }),

  // ---- 3. BOOKINGS & APPOINTMENTS (10 FREE) ----
  tpl('bk_general_appt', 'General Appointment Booking Bot', 'bookings', 'free', 'booking_flow',
    'Ask service needed, offer available time slots, tag CRM & alert your staff.',
    ['book', 'appointment', 'slot', 'schedule'],
    { service: 'Consultation', q: 'Which service would you like to book?', slots: '10:00 AM, 12:00 PM, 3:00 PM, 5:30 PM' }),
  tpl('bk_consultation_call', 'Discovery / Demo Call Booking Bot', 'bookings', 'free', 'booking_flow',
    'Book 30-min product demo or discovery calls right inside WhatsApp.',
    ['demo', 'discovery', 'meet', 'book call'],
    { service: 'Product Demo', q: 'Share your company name & what you want to see on the demo:', slots: '11:00 AM, 2:00 PM, 4:30 PM, 6:00 PM' }),
  tpl('bk_legal_ca', 'CA / Tax / Legal Consultation Bot', 'bookings', 'free', 'booking_flow',
    'Book GST, ITR filing, or legal advice slots with fee info & confirmation.',
    ['ca', 'tax', 'itr', 'gst', 'lawyer', 'legal'],
    { service: 'Tax & Legal Consult', q: 'Briefly mention your query (ITR / GST / Company Reg / Legal):', slots: '10:30 AM, 1:00 PM, 4:00 PM, 6:00 PM' }),
  tpl('bk_tattoo_studio', 'Tattoo & Piercing Studio Booking Bot', 'bookings', 'free', 'booking_flow',
    'Capture tattoo idea/placement, size & preferred studio time slot.',
    ['tattoo', 'piercing', 'ink', 'studio'],
    { service: 'Tattoo Session', q: 'Share your tattoo design idea, approximate size & placement:', slots: '12:00 PM, 2:30 PM, 5:00 PM, 7:30 PM' }),
  tpl('bk_photo_shoot', 'Photography & Studio Shoot Bot', 'bookings', 'free', 'booking_flow',
    'Book wedding, portrait, or product shoots with package options.',
    ['photo', 'shoot', 'wedding', 'photographer', 'studio'],
    { service: 'Photo Shoot', q: 'Which shoot type do you need (Wedding / Portrait / Product / Event)?', slots: '9:00 AM, 1:00 PM, 4:00 PM' }),
  tpl('bk_home_cleaning', 'Home Cleaning & Handyman Booking Bot', 'bookings', 'free', 'booking_flow',
    'Schedule AC repair, plumbing, electrician, or deep home cleaning visits.',
    ['cleaning', 'plumber', 'electrician', 'ac repair', 'handyman'],
    { service: 'Home Service Visit', q: 'Share the service needed & your apartment/house address:', slots: '9:30 AM, 12:00 PM, 3:00 PM, 5:30 PM' }),
  tpl('bk_car_service', 'Car / Bike Wash & Service Booking Bot', 'bookings', 'free', 'booking_flow',
    'Book periodic vehicle servicing, detailing, or doorstep wash slots.',
    ['car wash', 'garage', 'service', 'bike', 'detailing'],
    { service: 'Vehicle Service', q: 'Share your Car/Bike model & service needed (Wash / Full Service):', slots: '9:00 AM, 11:30 AM, 2:30 PM, 5:00 PM' }),
  tpl('bk_turf_sports', 'Sports Turf & Court Booking Bot', 'bookings', 'free', 'booking_flow',
    'Reserve football turf, badminton, or pickleball court slots.',
    ['turf', 'court', 'badminton', 'cricket', 'football'],
    { service: 'Turf / Court Slot', q: 'Which sport & date are you booking (e.g. 5v5 Football, Tonight)?', slots: '6:00 AM, 5:00 PM, 7:00 PM, 9:00 PM' }),
  tpl('bk_coworking_desk', 'Coworking Space & Meeting Room Bot', 'bookings', 'free', 'booking_flow',
    'Reserve day passes, private cabins, or conference rooms.',
    ['desk', 'coworking', 'meeting room', 'office'],
    { service: 'Workspace Pass', q: 'Do you need a Day Pass, Dedicated Desk, or Meeting Room (how many seats)?', slots: '9:00 AM, 11:00 AM, 2:00 PM, 4:00 PM' }),
  tpl('bk_reschedule_cancel', 'Reschedule or Cancel Booking Bot', 'bookings', 'free', 'menu_branch',
    'Let booked customers confirm, reschedule, get directions, or cancel effortlessly.',
    ['reschedule', 'change slot', 'cancel booking'],
    { header: 'Manage Your Booking — Reply 1–4:', items: ['Confirm My Slot', 'Reschedule to New Time', 'Get Location & Map', 'Cancel Booking'],
      replies: ['Awesome! Your booking is confirmed. See you soon!', 'Reply with your new preferred Date & Time to reschedule.', 'Find us on Google Maps: https://maps.google.com', 'Your booking has been cancelled. Reply BOOK anytime!'] }),

  // ---- 4. FOOD & RESTAURANTS (9 FREE) ----
  tpl('fd_restaurant_order', 'Restaurant Direct Food Order Bot', 'food', 'free', 'order_flow',
    'Zero-commission direct WhatsApp food ordering: Menu, Items, Delivery Address & UPI.',
    ['food', 'menu', 'order food', 'dinner', 'lunch'],
    { itemPrompt: 'Share the dishes & quantity you want to order from our menu:', amount: '₹420', upi: 'kitchen@upi', offer: 'DIRECT15 · 15% OFF' }),
  tpl('fd_table_booking', 'Restaurant Table Reservation Bot', 'food', 'free', 'booking_flow',
    'Book lunch/dinner tables by party size & time slot with instant confirmation.',
    ['table', 'reserve', 'dining', 'dinner'],
    { service: 'Table Reservation', q: 'How many guests & any seating preference (Indoor / Rooftop)?', slots: '1:00 PM, 7:00 PM, 8:30 PM, 9:30 PM' }),
  tpl('fd_cloud_kitchen', 'Cloud Kitchen Combo & Meal Bot', 'food', 'free', 'order_flow',
    'Fast combo meal ordering for biryani, bowls, burgers, or rolls.',
    ['biryani', 'bowl', 'combo', 'burger', 'pizza'],
    { itemPrompt: 'Pick your combo (1. Veg Bowl ₹199 · 2. Chicken Biryani ₹249 · 3. Family Pack ₹699):', amount: '₹249', upi: 'cloudkitchen@upi', offer: 'FREE COKE ON ₹399+' }),
  tpl('fd_tiffin_mess', 'Daily Tiffin & Home Meal Subscription Bot', 'food', 'free', 'order_flow',
    'Take weekly/monthly Veg or Non-Veg lunch/dinner tiffin subscriptions.',
    ['tiffin', 'dabba', 'mess', 'thali', 'meal plan'],
    { itemPrompt: 'Choose Veg/Non-Veg & Plan (Trial / Weekly / Monthly) + Delivery Address:', amount: '₹1,499', upi: 'tiffin@upi', offer: 'TRIAL MEAL ₹99' }),
  tpl('fd_cafe_pickup', 'Coffee Shop & Skip-the-Line Pickup Bot', 'food', 'free', 'order_flow',
    'Order coffee & snacks ahead for quick counter pickup.',
    ['coffee', 'cafe', 'latte', 'pickup', 'tea'],
    { itemPrompt: 'Share your drink/snack order & pickup time (e.g. 2 Iced Latte, 10 mins):', amount: '₹320', upi: 'cafe@upi', offer: 'FREE COOKIE TODAY' }),
  tpl('fd_catering_quote', 'Event Catering & Party Order Quote Bot', 'food', 'free', 'lead_flow',
    'Collect event date, guest count & Veg/Non-Veg menu choice for catering quotes.',
    ['catering', 'party', 'bulk food', 'wedding food'],
    { q1: 'Share your event date, location & estimated number of guests:', q2: 'Veg, Non-Veg, or Mixed menu preference?', tag: 'Catering Lead', reply: 'Catering request saved! Our chef will send menu packages & per-plate rates.' }),
  tpl('fd_sweet_mithai', 'Sweet Shop & Festive Gift Box Bot', 'food', 'free', 'order_flow',
    'Take festive mithai box & corporate sweet hamper orders.',
    ['sweets', 'mithai', 'ladoo', 'hamper', 'diwali'],
    { itemPrompt: 'Share sweet box type (Kaju Katli / Assorted 1kg) & quantity:', amount: '₹850', upi: 'sweets@upi', offer: 'FESTIVE10 · 10% OFF' }),
  tpl('fd_icecream_dessert', 'Dessert & Ice Cream Late-Night Order Bot', 'food', 'free', 'order_flow',
    'Quick dessert tub, waffle & brownie ordering bot.',
    ['waffle', 'brownie', 'ice cream', 'dessert'],
    { itemPrompt: 'What desserts & flavors can we pack for you tonight?', amount: '₹290', upi: 'desserts@upi', offer: 'SWEET20 · ₹50 OFF' }),
  tpl('fd_menu_hours', 'Restaurant Menu, Location & Zomato/Swiggy Hub', 'food', 'free', 'menu_branch',
    '1-2-3-4 hub for Digital Menu, Direct Order, Table Booking & Directions.',
    ['hi', 'restaurant', 'eat', 'timings'],
    { header: 'Welcome! How can we serve you today?', items: ['View Digital Menu', 'Order Direct (15% Off)', 'Reserve a Table', 'Location & Hours'],
      replies: ['Browse our full menu here: https://example.com/menu', 'Reply ORDER FOOD to get 15% off direct delivery!', 'Reply TABLE to book your seats in seconds.', 'Open daily 11 AM – 11 PM · Map: https://maps.google.com'] }),

  // ---- 5. CLINIC & HEALTHCARE (8 FREE) ----
  tpl('hl_clinic_appt', 'Doctor & Clinic Appointment Bot', 'health', 'free', 'booking_flow',
    'Capture patient name, age & preferred consultation time slot.',
    ['doctor', 'clinic', 'appointment', 'checkup'],
    { service: 'Doctor Consultation', q: 'Share Patient Full Name, Age & brief concern:', slots: '10:00 AM, 11:30 AM, 5:00 PM, 7:00 PM' }),
  tpl('hl_dental_clinic', 'Dental Clinic Booking & Pricing Bot', 'health', 'free', 'menu_branch',
    'Menu for Cleaning/Scaling, Braces/Aligners, Root Canal, and Instant Slot Booking.',
    ['dental', 'dentist', 'tooth', 'braces', 'cleaning'],
    { header: 'Smile Dental Clinic — Reply 1–4:', items: ['Book Dental Checkup', 'Cleaning & Whitening Prices', 'Braces & Aligners Info', 'Emergency Tooth Pain'],
      replies: ['Reply BOOK to pick your dental appointment slot!', 'Scaling & Polishing starts at ₹999. Reply BOOK to reserve.', 'Clear Aligners & Braces EMI plans available! Free scan included.', 'For urgent tooth pain, call +91 98765 43210 right away!'] }),
  tpl('hl_diag_lab', 'Diagnostic Lab & Home Blood Test Bot', 'health', 'free', 'booking_flow',
    'Book home blood sample collection & share full-body health checkup packages.',
    ['lab', 'blood test', 'checkup', 'diagnostics', 'report'],
    { service: 'Home Sample Pickup', q: 'Which test/package do you need & your home address?', slots: '7:00 AM, 8:30 AM, 10:00 AM' }),
  tpl('hl_physio_rehab', 'Physiotherapy & Chiro Session Bot', 'health', 'free', 'booking_flow',
    'Schedule clinic or home physiotherapy sessions cleanly.',
    ['physio', 'back pain', 'rehab', 'therapy'],
    { service: 'Physio Session', q: 'Share pain area (Back/Knee/Shoulder) & Clinic or Home visit:', slots: '9:30 AM, 12:00 PM, 4:30 PM, 6:30 PM' }),
  tpl('hl_eye_optical', 'Eye Clinic & Optical Store Bot', 'health', 'free', 'menu_branch',
    'Book free eye test, browse frame styles, check lens readiness & store address.',
    ['eye', 'glasses', 'spectacles', 'lens', 'optical'],
    { header: 'Vision Care Optical — Pick 1–4:', items: ['Book Free Eye Test', 'Check Spectacles Status', 'Contact Lens Refill', 'Store Address & Timings'],
      replies: ['Reply BOOK to reserve your free computerized eye test!', 'Share your Bill Number to check if your glasses are ready.', 'Reply with your lens power & brand to reorder.', 'Open Mon–Sun 10 AM – 8:30 PM · Map: https://maps.google.com'] }),
  tpl('hl_vet_clinic', 'Pet Vet Clinic & Vaccination Bot', 'health', 'free', 'booking_flow',
    'Book vet consultations, pet vaccinations & grooming.',
    ['vet', 'pet doctor', 'vaccine', 'dog clinic'],
    { service: 'Vet Visit', q: 'Share Pet Type (Dog/Cat), Breed, Age & visit reason:', slots: '10:00 AM, 12:30 PM, 4:00 PM, 6:00 PM' }),
  tpl('hl_ayurveda_homeo', 'Ayurveda & Wellness Consultation Bot', 'health', 'free', 'booking_flow',
    'Book holistic consultations and herbal wellness packages.',
    ['ayurveda', 'wellness', 'homeopathy', 'panchakarma'],
    { service: 'Wellness Consult', q: 'Share your health goal & whether you prefer In-Clinic or Online call:', slots: '10:00 AM, 1:00 PM, 5:00 PM' }),
  tpl('hl_hospital_desk', 'Hospital Front Desk & Departments Bot', 'health', 'free', 'menu_branch',
    'Route patients to OPD Booking, Lab Reports, Emergency Number & Insurance Desk.',
    ['hospital', 'opd', 'emergency', 'insurance'],
    { header: 'Hospital Helpdesk — Reply 1–4:', items: ['OPD Appointment', 'Download Lab Reports', 'Cashless Insurance List', '24/7 Ambulance / Emergency'],
      replies: ['Reply BOOK with Department name (Cardiology, Ortho, General) to schedule.', 'Download your reports online at https://example.com/reports', 'We accept all major TPA & cashless health insurers. Share policy name to check.', '🚨 24/7 Emergency Helpline: +91 98765 43210'] }),

  // ---- 6. REAL ESTATE & PROPERTY (8 FREE) ----
  tpl('re_buyer_menu', 'Real Estate Property Finder Bot', 'realestate', 'free', 'menu_branch',
    '1-2-3-4 menu for Buy 2BHK/3BHK, Rent, Commercial Space, and Schedule Site Visit.',
    ['property', 'flat', 'apartment', '2bhk', '3bhk', 'home'],
    { header: 'Find Your Dream Property — Pick 1–4:', items: ['Buy 2BHK / 3BHK Flats', 'Rental Homes', 'Plots & Commercial', 'Book a Site Visit'],
      replies: ['2BHK starts at ₹55L · 3BHK starts at ₹85L. Reply VISIT for floor plans!', 'Verified 1BHK/2BHK rentals starting ₹15,000/mo. Share preferred area!', 'Prime highway plots & office spaces available. Share budget!', 'Reply VISIT to schedule your guided site tour this week!'] }),
  tpl('re_site_visit', 'Property Site Visit Scheduler Bot', 'realestate', 'free', 'booking_flow',
    'Qualify property buyer budget & book weekend/weekday site tour slots.',
    ['visit', 'site visit', 'tour', 'inspect'],
    { service: 'Property Site Visit', q: 'Which project/locality & configuration (2BHK/3BHK/Villa) are you interested in?', slots: '10:30 AM, 1:00 PM, 3:30 PM, 5:00 PM' }),
  tpl('re_rental_tenant', 'Rental Property Tenant Qualifier Bot', 'realestate', 'free', 'lead_flow',
    'Capture preferred locality, move-in date, family/bachelor & monthly rent budget.',
    ['rent', 'rental', 'pg', 'flatmate', 'lease'],
    { q1: 'Which area, BHK size & monthly rent budget are you looking for?', q2: 'When do you plan to move in (Family or Bachelors)?', tag: 'Rental Lead', reply: 'Got it! Sharing matching rental listings & photos shortly.' }),
  tpl('re_commercial_lease', 'Commercial Office & Shop Leasing Bot', 'realestate', 'free', 'lead_flow',
    'Qualify square footage, location & lease budget for commercial spaces.',
    ['office', 'shop', 'commercial', 'warehouse', 'showroom'],
    { q1: 'What space type & sq.ft area do you need (Shop / Office / Warehouse)?', q2: 'Preferred locality & monthly budget?', tag: 'Commercial Lead', reply: 'Commercial requirement saved! Our leasing advisor will share options.' }),
  tpl('re_brochure_floorplan', 'Project Brochure & Floor Plan Sender Bot', 'realestate', 'free', 'lead_flow',
    'Deliver instant project PDF brochure + RERA details after capturing buyer name.',
    ['brochure', 'floor plan', 'price sheet', 'rera'],
    { q1: 'Share your name to unlock the project brochure & price sheet:', q2: 'Are you buying for self-use or investment?', tag: 'Brochure Lead', reply: 'Thank you! Download the full Brochure & Floor Plans: https://example.com/brochure.pdf' }),
  tpl('re_interior_design', 'Home Interior Design Quote Bot', 'realestate', 'free', 'lead_flow',
    'Capture 2BHK/3BHK/Villa type, possession date & budget for interior designers.',
    ['interior', 'modular kitchen', 'wardrobe', 'renovation'],
    { q1: 'Is this for a 2BHK, 3BHK, Villa, or Office? Share possession status:', q2: 'What is your tentative interior budget?', tag: 'Interior Lead', reply: 'Saved! Our designer will share 3D portfolio ideas & a free estimate.' }),
  tpl('re_property_sell', 'Sell / List Your Property Intake Bot', 'realestate', 'free', 'lead_flow',
    'Collect owner property location, size & expected price for listings.',
    ['sell property', 'list flat', 'owner', 'sell house'],
    { q1: 'Share property type, locality & area (sq.ft):', q2: 'What is your expected selling/rental price?', tag: 'Seller Lead', reply: 'Listing details received! Our relationship manager will call to verify.' }),
  tpl('re_nri_desk', 'NRI Real Estate Investment Desk Bot', 'realestate', 'free', 'lead_flow',
    'Qualify NRI investors with preferred city, budget & WhatsApp video tour slot.',
    ['nri', 'invest', 'roi', 'villa'],
    { q1: 'Which city & budget range are you considering for investment?', q2: 'Which country/timezone are you in for a quick video walkthrough?', tag: 'NRI Investor', reply: 'Thank you! Our NRI Investment Desk will share curated high-ROI projects.' }),

  // ---- 7. EDUCATION & COACHING (8 FREE) ----
  tpl('ed_course_inquiry', 'Course & Coaching Admission Bot', 'education', 'free', 'menu_branch',
    '1-2-3-4 menu for Courses & Syllabus, Fee Structure, Free Demo Class, and Talk to Counselor.',
    ['course', 'admission', 'batch', 'classes', 'coaching'],
    { header: 'Admissions Helpdesk — Pick 1–4:', items: ['Courses & Syllabus PDF', 'Fees & Scholarship', 'Book Free Demo Class', 'Talk to Counselor'],
      replies: ['Download full syllabus here: https://example.com/syllabus.pdf', 'Flexible monthly EMI & merit scholarships available! Reply COUNSELOR for exact fee.', 'Reply DEMO to book your free live trial session!', 'Connecting you with our academic counselor right now.'] }),
  tpl('ed_demo_class', 'Free Trial / Demo Class Booking Bot', 'education', 'free', 'booking_flow',
    'Register students for a free demo class & log them to Google Sheets.',
    ['demo class', 'trial class', 'free class'],
    { service: 'Free Demo Class', q: 'Share Student Name & Course/Subject of interest:', slots: '10:00 AM, 4:00 PM, 6:30 PM' }),
  tpl('ed_school_admission', 'School / Preschool Admission Bot', 'education', 'free', 'lead_flow',
    'Capture child’s age, grade applying for & parent contact for school tours.',
    ['school', 'preschool', 'nursery', 'kg', 'admission'],
    { q1: 'Share Child’s Name, Age & Grade applying for:', q2: 'Would you like to schedule a campus visit this week?', tag: 'School Admission', reply: 'Thank you! Our Admissions Office will confirm your campus visit slot.' }),
  tpl('ed_study_abroad', 'Study Abroad & IELTS Counseling Bot', 'education', 'free', 'lead_flow',
    'Qualify target country (UK/Canada/Germany/Australia), degree & intake month.',
    ['ielts', 'abroad', 'canada', 'uk', 'masters', 'visa'],
    { q1: 'Which country & degree (Bachelors/Masters) are you targeting?', q2: 'Have you taken IELTS/PTE yet & which intake (Sep/Jan)?', tag: 'Study Abroad', reply: 'Profile noted! Our overseas counselor will share university shortlists.' }),
  tpl('ed_fee_receipt', 'Tuition Fee Payment & Receipt Bot', 'education', 'free', 'order_flow',
    'Send tuition UPI/payment link & capture student roll number for instant receipt.',
    ['fee', 'fees', 'tuition', 'pay fee'],
    { itemPrompt: 'Enter Student Name, Roll Number & Batch Name:', amount: '₹3,500', upi: 'academy@upi', offer: 'PAY QUARTERLY SAVE 10%' }),
  tpl('ed_bootcamp_enroll', 'Coding / Tech Bootcamp Enrollment Bot', 'education', 'free', 'lead_flow',
    'Qualify student/working professional background & share cohort brochure.',
    ['coding', 'bootcamp', 'python', 'fullstack', 'ai course'],
    { q1: 'Are you a college student or working professional? Which track interests you?', q2: 'Share your email to receive the placement report & syllabus:', tag: 'Bootcamp Lead', reply: 'Sent! Check our curriculum at https://example.com/bootcamp' }),
  tpl('ed_music_dance', 'Music, Dance & Hobby Academy Bot', 'education', 'free', 'booking_flow',
    'Book trial classes for guitar, piano, vocals, dance, or art.',
    ['guitar', 'piano', 'dance', 'art', 'music class'],
    { service: 'Hobby Trial Class', q: 'Which class (Guitar / Piano / Dance / Art) & Student Age?', slots: '11:00 AM, 4:30 PM, 6:00 PM' }),
  tpl('ed_exam_updates', 'Competitive Exam Notes & Mock Test Bot', 'education', 'free', 'menu_branch',
    'Deliver free study PDFs, mock test links, batch timings & doubt desk.',
    ['notes', 'mock test', 'upsc', 'jee', 'neet', 'ssc'],
    { header: 'Exam Prep Hub — Reply 1–4:', items: ['Free Notes PDF', 'Take Free Mock Test', 'New Batch Timings', 'Ask a Doubt'],
      replies: ['Download free chapter notes: https://example.com/notes', 'Start your timed mock test: https://example.com/mock', 'New morning & evening batches start Monday!', 'Type your doubt clearly and our faculty team will reply.'] }),

  // ---- 8. TRAVEL & HOTELS (7 FREE) ----
  tpl('tr_holiday_pkg', 'Travel Agency Holiday Package Bot', 'travel', 'free', 'lead_flow',
    'Capture destination (Goa, Kerala, Bali, Dubai), travel dates & travelers count.',
    ['travel', 'trip', 'holiday', 'package', 'tour'],
    { q1: 'Which destination & travel dates are you planning (e.g. Bali, 5 days)?', q2: 'How many adults/kids & approximate budget per person?', tag: 'Travel Lead', reply: 'Awesome! Our travel planner will send customized itineraries & flight+hotel quotes.' }),
  tpl('tr_hotel_booking', 'Hotel & Resort Room Booking Bot', 'travel', 'free', 'lead_flow',
    'Capture check-in/out dates, rooms & guest count with instant tariff sheet.',
    ['hotel', 'resort', 'room', 'stay', 'homestay'],
    { q1: 'Share Check-in Date, Check-out Date & Number of Guests:', q2: 'Room choice (Deluxe / Pool Villa / Family Suite)?', tag: 'Room Inquiry', reply: 'Checking best direct-booking rates for your dates!' }),
  tpl('tr_cab_taxi', 'Airport Cab & Outstation Taxi Bot', 'travel', 'free', 'booking_flow',
    'Book Sedan/SUV airport pickups & outstation cabs right on WhatsApp.',
    ['cab', 'taxi', 'airport', 'car rental', 'drop'],
    { service: 'Cab Booking', q: 'Share Pickup Location, Drop Location & Car Type (Sedan/Innova):', slots: '5:00 AM, 9:00 AM, 2:00 PM, 8:00 PM' }),
  tpl('tr_visa_assist', 'Tourist & Business Visa Assistance Bot', 'travel', 'free', 'lead_flow',
    'Collect destination country, travel month & passport readiness for visa desk.',
    ['visa', 'passport', 'schengen', 'dubai visa'],
    { q1: 'Which country visa do you need (Dubai / Schengen / US / UK / Singapore)?', q2: 'Planned travel month & number of applicants?', tag: 'Visa Lead', reply: 'Visa checklist & fees shared shortly by our visa specialist!' }),
  tpl('tr_homestay_checkin', 'Airbnb / Homestay Guest Concierge Bot', 'travel', 'free', 'menu_branch',
    'Instant Wi-Fi password, Check-in code, House Rules, Local Food & Checkout info.',
    ['wifi', 'checkin', 'house rules', 'checkout', 'guest'],
    { header: 'Guest Digital Concierge — Pick 1–4:', items: ['Wi-Fi Password', 'Self Check-In & Map', 'Local Food & Cab Tips', 'Call Host'],
      replies: ['Wi-Fi Network: *StayGuest* · Pass: *Welcome2026*', 'Check-in starts 2 PM. Map: https://maps.google.com', 'Top cafes & trusted cab driver: +91 98765 43210', 'Message your request here or call your host anytime!'] }),
  tpl('tr_trek_adventure', 'Trekking & Adventure Camp Booking Bot', 'travel', 'free', 'order_flow',
    'Book weekend treks, camping, or rafting passes with advance UPI payment.',
    ['trek', 'camp', 'camping', 'adventure', 'rafting'],
    { itemPrompt: 'Share Trek/Camp Name, Weekend Date & Number of Participants:', amount: '₹1,499', upi: 'treks@upi', offer: 'GROUP OF 4 SAVE 10%' }),
  tpl('tr_flight_quote', 'Group Flight & Corporate Travel Desk Bot', 'travel', 'free', 'lead_flow',
    'Take route, dates & passenger count for fast flight booking assistance.',
    ['flight', 'flights', 'air ticket', 'corporate travel'],
    { q1: 'Share Departure City, Destination & Travel Dates:', q2: 'Number of passengers & cabin class (Economy/Business)?', tag: 'Flight Inquiry', reply: 'Fetching lowest fare options for your route!' }),

  // ---- 9. SALON, SPA & FITNESS (7 FREE) ----
  tpl('lf_salon_booking', 'Hair Salon & Makeup Appointment Bot', 'lifestyle', 'free', 'booking_flow',
    'Book haircut, coloring, bridal makeup, or keratin slots effortlessly.',
    ['salon', 'haircut', 'makeup', 'bridal', 'hair'],
    { service: 'Salon Appointment', q: 'Which service (Haircut / Color / Styling / Bridal) & preferred stylist?', slots: '10:30 AM, 1:00 PM, 3:30 PM, 6:00 PM' }),
  tpl('lf_spa_massage', 'Spa & Massage Therapy Booking Bot', 'lifestyle', 'free', 'booking_flow',
    'Schedule relaxing spa packages with duration & therapist preference.',
    ['spa', 'massage', 'facial', 'relax'],
    { service: 'Spa Session', q: 'Choose therapy (Swedish / Deep Tissue / Aromatherapy · 60/90 mins):', slots: '11:00 AM, 2:00 PM, 4:30 PM, 7:00 PM' }),
  tpl('lf_gym_membership', 'Gym & CrossFit Membership Bot', 'lifestyle', 'free', 'menu_branch',
    '1-2-3-4 menu for Plans & Fees, Free 1-Day Pass, Personal Training & Gym Timings.',
    ['gym', 'fitness', 'workout', 'membership', 'crossfit'],
    { header: 'Iron Fitness Club — Reply 1–4:', items: ['Membership Plans', 'Claim Free 1-Day Trial', 'Personal Training', 'Timings & Location'],
      replies: ['Monthly ₹1,499 · Quarterly ₹3,999 · Annual ₹11,999!', 'Reply TRIAL with your name to unlock a free 1-day workout pass!', '1-on-1 Certified Trainers available! Reply PT for a free assessment.', 'Open 5:30 AM – 10:30 PM daily · Map: https://maps.google.com'] }),
  tpl('lf_yoga_pilates', 'Yoga & Pilates Studio Batch Bot', 'lifestyle', 'free', 'booking_flow',
    'Book morning/evening yoga or reformer pilates trial classes.',
    ['yoga', 'pilates', 'meditation', 'batch'],
    { service: 'Yoga Trial', q: 'Prefer In-Studio or Online Zoom batch (Beginner / Intermediate)?', slots: '6:30 AM, 8:00 AM, 5:30 PM, 7:00 PM' }),
  tpl('lf_nutrition_coach', 'Dietitian & Weight-Loss Coach Bot', 'lifestyle', 'free', 'lead_flow',
    'Capture fitness goal, age & lifestyle for custom diet plans.',
    ['diet', 'weight loss', 'nutrition', 'coach'],
    { q1: 'What is your primary goal (Fat Loss / Muscle Gain / PCOS / Wellness)?', q2: 'Share your age, veg/non-veg preference & city:', tag: 'Fitness Lead', reply: 'Thank you! Our nutritionist will share plan options & transformation stories.' }),
  tpl('lf_nail_lash', 'Nail Art & Lash Studio Booking Bot', 'lifestyle', 'free', 'booking_flow',
    'Book gel extensions, nail art & lash lift slots.',
    ['nails', 'nail art', 'manicure', 'lash'],
    { service: 'Nail / Lash Slot', q: 'Which service (Gel Polish / Extensions / Lash Lift)?', slots: '11:00 AM, 1:30 PM, 4:00 PM, 6:30 PM' }),
  tpl('lf_laundry_dryclean', 'Laundry & Dry-Cleaning Pickup Bot', 'lifestyle', 'free', 'booking_flow',
    'Schedule doorstep laundry/ironing/dry-clean pickup with rate card.',
    ['laundry', 'dry clean', 'ironing', 'wash'],
    { service: 'Laundry Pickup', q: 'Share your address & service (Wash & Fold / Dry Clean / Steam Iron):', slots: '9:00 AM, 12:00 PM, 4:00 PM, 7:00 PM' }),

  // ---- 10. SAAS, AGENCY & B2B (6 FREE) ----
  tpl('bs_agency_lead', 'Digital Marketing & Web Agency Lead Bot', 'business', 'free', 'lead_flow',
    'Qualify project type (Website / Ads / SEO / App), timeline & budget.',
    ['website', 'agency', 'seo', 'ads', 'app', 'marketing'],
    { q1: 'What service are you looking for (Website / Mobile App / Meta Ads / SEO)?', q2: 'What is your target launch timeline & budget range?', tag: 'Agency Lead', reply: 'Awesome! Sharing our portfolio & booking link shortly.' }),
  tpl('bs_saas_pricing', 'SaaS Product Pricing & Demo Hub', 'business', 'free', 'menu_branch',
    'Instant menu for Plans & Pricing, Live Demo, API Docs & Sales Team.',
    ['pricing', 'plans', 'saas', 'enterprise'],
    { header: 'Welcome! Explore our platform (1–4):', items: ['View Pricing Plans', 'Book a Live Demo', 'Read Documentation', 'Talk to Sales'],
      replies: ['Free Tier · Basic ₹99/mo · Pro ₹299/mo (Unlimited + AI).', 'Reply DEMO to schedule a 15-min walkthrough!', 'Read full docs & guides at https://example.com/docs', 'Connecting you to our sales team now!'] }),
  tpl('bs_hr_hiring', 'HR Recruitment & Job Application Bot', 'business', 'free', 'lead_flow',
    'Screen job applicants automatically by role, experience & resume link.',
    ['job', 'hiring', 'career', 'apply', 'vacancy'],
    { q1: 'Which role are you applying for & how many years of experience do you have?', q2: 'Paste your LinkedIn or Google Drive Resume link:', tag: 'Candidate', reply: 'Application received! Our HR team reviews every profile within 3 days.' }),
  tpl('bs_b2b_quote', 'Industrial / B2B Manufacturing Quote Bot', 'business', 'free', 'lead_flow',
    'Capture SKU/part specs, MOQ & delivery state for fast RFQ responses.',
    ['rfq', 'quote', 'quotation', 'manufacturer', 'factory'],
    { q1: 'Share required product specs, dimensions & quantity:', q2: 'Share your Company Name & delivery city/GST state:', tag: 'B2B RFQ', reply: 'RFQ logged! Our sales engineer will email/WhatsApp a formal quote.' }),
  tpl('bs_freelance_intake', 'Freelancer Client Project Brief Bot', 'business', 'free', 'lead_flow',
    'Collect client project brief, deadline & budget cleanly on autopilot.',
    ['hire', 'project', 'freelance', 'design', 'video edit'],
    { q1: 'Tell me about your project & deliverables needed:', q2: 'What is your ideal deadline & budget?', tag: 'Client Brief', reply: 'Thanks {name}! Reviewing your brief and will reply with a proposal today.' }),
  tpl('bs_hours_after', 'Smart Business Hours Auto-Responder', 'business', 'free', 'hours_flow',
    'Checks Open vs Closed hours automatically — replies instantly or captures offline message.',
    ['hi', 'hello', 'hey'],
    { openReply: 'Hi {name}! We are open right now. Reply with your question and our team will assist!',
      closedQ: 'Hi {name}! We are currently closed (9 AM – 8 PM). Drop your message & email and we will reply first thing tomorrow:' }),

  // ---- 11. MARKETING, EVENTS & LOCAL (6 FREE) ----
  tpl('lc_webinar_reg', 'Webinar & Workshop Registration Bot', 'local', 'free', 'lead_flow',
    'Register attendees, collect email & instantly send join link.',
    ['webinar', 'workshop', 'masterclass', 'register'],
    { q1: 'Enter your Full Name to reserve your free seat:', q2: 'Share your Email Address for the calendar invite:', tag: 'Webinar', reply: 'Seat confirmed! Join link: https://example.com/live' }),
  tpl('lc_event_rsvp', 'Wedding / Party Event RSVP & Directions Bot', 'local', 'free', 'menu_branch',
    'Share event schedule, collect RSVP headcount, send Google Maps & dress code.',
    ['rsvp', 'wedding', 'event', 'invite', 'venue'],
    { header: 'Event Guide & RSVP — Reply 1–4:', items: ['Confirm RSVP', 'Event Schedule', 'Venue Google Map', 'Contact Coordinator'],
      replies: ['Thank you! Reply with your Name & Guest Count (e.g. Arjun + 2).', '6:00 PM Welcome Drinks · 7:30 PM Main Ceremony · 8:30 PM Dinner.', 'Venue Map: https://maps.google.com', 'Event Desk Helpline: +91 98765 43210'] }),
  tpl('lc_lead_magnet', 'Free Ebook / Checklist Lead Magnet Bot', 'local', 'free', 'lead_flow',
    'Deliver free PDF guide after capturing lead name & email.',
    ['ebook', 'guide', 'pdf', 'freebie', 'checklist'],
    { q1: 'Awesome! Share your first name to unlock the free PDF:', q2: 'Drop your email to receive bonus templates too:', tag: 'Lead Magnet', reply: 'Here is your instant download link: https://example.com/guide.pdf' }),
  tpl('lc_ngo_donation', 'NGO Volunteer & Donation Info Bot', 'local', 'free', 'menu_branch',
    '1-2-3-4 menu for Donate UPI, Volunteer Signup, Ongoing Drives & 80G Receipt.',
    ['donate', 'volunteer', 'ngo', 'charity', 'help'],
    { header: 'Thank you for caring! Pick 1–4:', items: ['Donate via UPI', 'Join as Volunteer', 'Active Community Drives', 'Request 80G Receipt'],
      replies: ['Donate via UPI: *ngo@upi* — every contribution helps!', 'Share your Name, City & Availability to join our volunteer group.', 'Weekend Food Drive & Tree Plantation this Sunday 8 AM!', 'Share your payment screenshot & PAN for an 80G tax receipt.'] }),
  tpl('lc_church_community', 'Community / Club Announcements Hub', 'local', 'free', 'menu_branch',
    'Weekly timings, upcoming events, new member signup & group invite link.',
    ['community', 'club', 'join', 'schedule', 'meetup'],
    { header: 'Community Hub — Reply 1–4:', items: ['This Week’s Schedule', 'Join WhatsApp Group', 'Become a Member', 'Contact Organizers'],
      replies: ['Weekly meetup every Saturday at 6:00 PM!', 'Join our official group: https://chat.whatsapp.com/', 'Share your Name & Interest to register as a member.', 'Reach our coordinators at +91 98765 43210.'] }),
  tpl('lc_google_review', 'Local Business 5-Star Google Review Bot', 'local', 'free', 'menu_branch',
    'Politely ask happy customers for a Google Maps review & catch unhappy ones privately.',
    ['review', 'experience', 'visited'],
    { header: 'Thanks for visiting us, {name}! How was your experience?', items: ['Loved it! (5 Stars)', 'It was Good', 'Could be Better', 'Share a Suggestion'],
      replies: ['That makes our day! Please drop a 10-sec Google review: https://g.page/r/', 'Glad you liked it! Leave us a quick review: https://g.page/r/', 'Sorry to hear that! Tell us what went wrong so our manager can fix it.', 'We love feedback — type your suggestion right here!'] }),

  // ---- 12. META OFFICIAL INTERACTIVE BUTTONS (5 FREE) ----
  tpl('mt_buttons_store', 'Meta Clickable Buttons — Store Menu', 'meta', 'free', 'meta_buttons_flow',
    'Official Meta Verified clickable buttons for Browse Products, Track Order & Support.',
    ['hi', 'shop', 'start', 'menu'],
    { text: 'Hi {name}! Tap a button below to shop or track your order:', b1: 'Browse Catalog', b2: 'Track Order', b3: 'Talk to Team',
      ctaLabel: 'Open Store', ctaUrl: 'https://example.com/shop' }),
  tpl('mt_buttons_support', 'Meta Clickable Buttons — Ticket Desk', 'meta', 'free', 'meta_buttons_flow',
    'Official tap buttons for Raise Ticket, Billing Help & Live Human Agent.',
    ['support', 'help', 'ticket'],
    { text: 'Welcome to Verified Support! Tap what you need:', b1: 'Raise Ticket', b2: 'Billing Help', b3: 'Live Agent',
      ctaLabel: 'Help Center', ctaUrl: 'https://example.com/help' }),
  tpl('mt_buttons_booking', 'Meta Clickable Buttons — Book Slot', 'meta', 'free', 'meta_buttons_flow',
    'Tap buttons for Book Now, View Pricing & Reschedule.',
    ['book', 'appointment', 'demo'],
    { text: 'Ready to schedule? Tap an option below:', b1: 'Book Slot', b2: 'View Pricing', b3: 'Reschedule',
      ctaLabel: 'Open Calendar', ctaUrl: 'https://cal.com/' }),
  tpl('mt_buttons_lead', 'Meta Clickable Buttons — Ad Lead Capture', 'meta', 'free', 'meta_buttons_flow',
    'Ideal for Click-to-WhatsApp Meta Ads — instant tap buttons convert 3x faster.',
    ['offer', 'ad', 'interested', 'details'],
    { text: 'Thanks for tapping our ad, {name}! What would you like first?', b1: 'Get Price List', b2: 'Claim Offer', b3: 'Call Me Back',
      ctaLabel: 'Claim Deal', ctaUrl: 'https://example.com/offer' }),
  tpl('mt_buttons_confirm', 'Meta Clickable Buttons — Order Confirm', 'meta', 'free', 'meta_buttons_flow',
    'Send native Confirm / Change Address / Cancel tap buttons for orders.',
    ['confirm', 'cod', 'verify'],
    { text: 'Please confirm your order dispatch details below:', b1: 'Confirm Order', b2: 'Change Address', b3: 'Cancel',
      ctaLabel: 'View Order', ctaUrl: 'https://example.com/orders' })
];

// ============================================================================
// 50 PRO BOT TEMPLATES (AI Agents, Smart Shopping, CRM Sync, Auto-Checkout & Drip)
// ============================================================================
const PRO_TEMPLATES = [
  // ---- 1. AI E-COMMERCE & AUTO-ORDER (10 PRO) ----
  tpl('pro_ai_shopper', 'AI Personal Shopper & Catalog Checkout', 'order', 'pro', 'ai_pro_flow',
    'AI recommends exact products from your CRM Catalog, answers sizing/stock questions & shares checkout.',
    ['shop', 'buy', 'recommend', 'price', 'hi'],
    { aiType: 'ai_catalog_shopper', prompt: 'Act as our personal shopper. Recommend exact products & prices from our CRM catalog and guide the buyer to confirm their order.', tag: 'AI Shopper' }),
  tpl('pro_ai_order_parser', 'AI Free-Text Order Extractor & Confirm', 'order', 'pro', 'ai_pro_flow',
    'Customers type orders naturally ("2 blue M shirts and 1 cap") — AI parses items, totals & confirms.',
    ['order', 'want', 'send me', 'need'],
    { aiType: 'ai_order_assistant', prompt: 'Extract all item names, quantities, sizes, and colors from the customer message, summarize clearly, and ask for delivery address to confirm.', tag: 'AI Order' }),
  tpl('pro_abandoned_cart', 'AI Abandoned Cart Recovery & Discount', 'order', 'pro', 'ai_pro_flow',
    'Answers buyer doubts about abandoned carts and closes sales with smart objection handling.',
    ['cart', 'checkout', 'shipping cost', 'cod'],
    { aiType: 'ai_objection_handler', prompt: 'Help the customer complete their pending cart order. Reassure them on fast delivery, easy returns, and share code SAVE10 if price-sensitive.', tag: 'Cart Recovery' }),
  tpl('pro_full_catalog_checkout', 'Full Catalog + Instant Checkout Bot', 'order', 'pro', 'ai_pro_flow',
    'Sends your entire CRM Product Catalog as a 1-2-3-4 list and lets Wapp AI answer buyer questions.',
    ['catalog', 'order', 'shop', 'store'],
    { aiType: 'ai_catalog_shopper', prompt: 'Help the buyer pick from our CRM catalog, confirm quantity & delivery address, and share payment instructions.', tag: 'Catalog Order' }),
  tpl('pro_custom_store_webhook', 'Custom Store API & Order Sync Bot', 'order', 'pro', 'crm_webhook_pro',
    'Captures WhatsApp orders & posts structured JSON directly to your own store backend API.',
    ['order', 'product', 'buy', 'store'],
    { nodeType: 'webhook', q: 'Share the product name, quantity & delivery address you want to order:', hookUrl: 'https://your-api.com/orders', tag: 'Store Order' }),
  tpl('pro_cod_ai_verify', 'AI COD Fraud & Order Verification Bot', 'order', 'pro', 'ai_pro_flow',
    'AI verifies Cash-on-Delivery intent naturally and converts COD buyers to prepaid UPI with a bonus.',
    ['cod', 'cash on delivery', 'confirm'],
    { aiType: 'ai_reply', prompt: 'Confirm the customer’s Cash-on-Delivery address cleanly and mention they can save ₹50 instantly by paying via UPI instead.', tag: 'COD Verified' }),
  tpl('pro_ai_upsell', 'AI Smart Upsell & Bundle Closer', 'order', 'pro', 'ai_pro_flow',
    'Suggests complementary accessories and combo deals automatically after product questions.',
    ['price', 'details', 'combo', 'offer'],
    { aiType: 'ai_upsell_advisor', prompt: 'Answer the product question using our catalog and suggest one natural complementary item or combo discount.', tag: 'Upsell' }),
  tpl('pro_razorpay_checkout', 'Razorpay Instant Auto-Pay Checkout Flow', 'order', 'pro', 'crm_webhook_pro',
    'Collects order details, sends branded Razorpay link & auto-confirms paid orders into Google Sheets.',
    ['pay', 'razorpay', 'buy now', 'checkout'],
    { nodeType: 'pay_razorpay', q: 'Confirm the item/plan you are purchasing to generate your instant payment link:', hookUrl: '', tag: 'Razorpay' }),
  tpl('pro_upi_invoice_flow', 'UPI & Bank Invoice Capture Bot', 'order', 'pro', 'crm_webhook_pro',
    'Collects buyer billing info, shares UPI/bank details & logs confirmed orders to Google Sheets.',
    ['invoice', 'upi', 'pay', 'billing'],
    { nodeType: 'payment', q: 'Which plan or product would you like to purchase?', hookUrl: '', tag: 'Invoice' }),
  tpl('pro_loyalty_vip', 'VIP Loyalty & Repeat Buyer Concierge', 'order', 'pro', 'ai_pro_flow',
    'Greets repeat VIP buyers with tailored catalog picks and priority dispatch.',
    ['vip', 'reorder', 'points', 'repeat'],
    { aiType: 'ai_tone_brand', prompt: 'Treat this customer as a valued VIP repeat buyer in a warm luxury tone, help them reorder fast, and offer priority shipping.', tag: 'VIP' }),

  // ---- 2. AI SUPPORT & SMART TRIAGE (8 PRO) ----
  tpl('pro_ai_support_l1', 'AI Tier-1 Customer Support Agent', 'support', 'pro', 'ai_pro_flow',
    'Solves 80% of support questions instantly using your FAQs and escalates complex tickets to humans.',
    ['help', 'support', 'issue', 'how to'],
    { aiType: 'ai_ticket_triage', prompt: 'Resolve the customer’s support issue step-by-step using our FAQs. If account-specific or complex, apologize briefly and offer human handover.', tag: 'AI Support' }),
  tpl('pro_ai_sentiment_guard', 'AI Angry Customer Sentiment Guard', 'support', 'pro', 'ai_pro_flow',
    'Detects frustration or anger, de-escalates empathetically & flags priority manager handover.',
    ['worst', 'pathetic', 'scam', 'angry', 'complaint'],
    { aiType: 'ai_sentiment', prompt: 'Detect negative sentiment, apologize sincerely without being defensive, and assure immediate priority manager escalation.', tag: 'Escalated' }),
  tpl('pro_ai_ticket_summary', 'AI Auto-Ticket Triage & Summary Bot', 'support', 'pro', 'ai_pro_flow',
    'Extracts issue category, urgency & order ID from messy messages and confirms ticket creation.',
    ['ticket', 'broken', 'not working', 'damaged'],
    { aiType: 'ai_extract', prompt: 'Extract the customer’s issue category, urgency, and order/account reference, confirm we logged a support ticket, and share expected SLA.', tag: 'AI Ticket' }),
  tpl('pro_ai_faq_strict', 'AI Strict FAQ & Policy Knowledge Bot', 'support', 'pro', 'ai_pro_flow',
    'Hallucination-free support bot strictly grounded in your business FAQs and policies.',
    ['policy', 'rules', 'faq', 'question'],
    { aiType: 'ai_faq_rag', prompt: 'Answer strictly using our provided FAQs and policies. Never guess or invent policies — offer human assistance if not covered.', tag: 'FAQ' }),
  tpl('pro_helpdesk_sheet_sync', 'Auto-Ticket & Google Sheet Support Desk', 'support', 'pro', 'crm_webhook_pro',
    'Creates live #TKT support tickets from WhatsApp chats and logs them straight into Google Sheets.',
    ['support', 'ticket', 'helpdesk', 'issue'],
    { nodeType: 'save_sheet', q: 'Describe your support issue and registered phone/email to open a priority ticket:', hookUrl: '', tag: 'Helpdesk' }),
  tpl('pro_bug_report_webhook', 'Custom API Bug & Issue Tracker Bot', 'support', 'pro', 'crm_webhook_pro',
    'Logs customer bug reports directly into your Google Sheet or custom backend webhook.',
    ['bug', 'error', 'report', 'issue'],
    { nodeType: 'webhook', q: 'Share bug title, expected behavior & screenshot link:', hookUrl: 'https://your-api.com/issues', tag: 'Bug' }),
  tpl('pro_ai_spam_shield', 'AI Spam & Time-Waster Shield Bot', 'support', 'pro', 'ai_pro_flow',
    'Filters out spam/irrelevant messages cleanly while giving real customers instant replies.',
    ['hi', 'hello'],
    { aiType: 'ai_spam_filter', prompt: 'Politely screen incoming messages; assist genuine customers concisely and ignore/close promotional spam.', tag: 'Screened' }),
  tpl('pro_nps_escalation', 'Pro NPS (0–10) + Detractor Recovery Bot', 'support', 'pro', 'ai_pro_flow',
    'Measures Net Promoter Score and lets AI warmly follow up with dissatisfied users.',
    ['nps', 'survey', 'rate us'],
    { aiType: 'ai_sentiment', prompt: 'Thank the customer for their rating. If 9–10, invite a referral/review; if 0–6, sincerely ask how we can make it right immediately.', tag: 'NPS' }),

  // ---- 3. AI LEAD GEN & CRM SYNC (10 PRO) ----
  tpl('pro_ai_lead_qualifier', 'AI Sales Lead Qualifier & Scorer', 'crm_pro', 'pro', 'ai_pro_flow',
    'Conversational AI asks smart qualifying questions (need, budget, timeline) before handing hot leads to sales.',
    ['hi', 'interested', 'quote', 'pricing'],
    { aiType: 'ai_lead_qualifier', prompt: 'Greet the lead warmly and ask 1 crisp qualifying question about their requirement, budget, or timeline to match the right solution.', tag: 'Qualified Lead' }),
  tpl('pro_whape_sheet_crm', 'Google Sheets CRM Bi-Directional Lead Bot', 'crm_pro', 'pro', 'crm_webhook_pro',
    'Qualifies WhatsApp leads and logs contact + requirement rows directly into Google Sheets.',
    ['demo', 'sales', 'lead', 'enterprise'],
    { nodeType: 'save_sheet', q: 'Share your Work Email, Business Name & team size:', hookUrl: '', tag: 'Qualified Lead' }),
  tpl('pro_b2b_enterprise_api', 'Enterprise B2B Lead Webhook Sync Bot', 'crm_pro', 'pro', 'crm_webhook_pro',
    'Captures enterprise B2B inquiries and forwards structured lead records to your custom API.',
    ['enterprise', 'b2b', 'quote', 'bulk'],
    { nodeType: 'webhook', q: 'Share your Company Name, Work Email & monthly volume:', hookUrl: 'https://your-api.com/leads', tag: 'Enterprise' }),
  tpl('pro_deal_pipeline_sheet', 'Deal & Proposal Capture Sheet Bot', 'crm_pro', 'pro', 'crm_webhook_pro',
    'Turns WhatsApp inquiries into structured deal records inside your Whape CRM & Google Sheet.',
    ['deal', 'proposal', 'agency', 'quote'],
    { nodeType: 'save_sheet', q: 'Tell us your project scope & approximate budget:', hookUrl: '', tag: 'Proposal' }),
  tpl('pro_telegram_vip_alert', 'VIP Lead + Telegram Team Escalation Bot', 'crm_pro', 'pro', 'crm_webhook_pro',
    'Captures high-value inquiries and forwards instant alerts to your team on Telegram & WhatsApp.',
    ['vip', 'priority', 'manager', 'urgent'],
    { nodeType: 'sync_telegram_fwd', q: 'Share your Name & priority requirement so our team responds immediately:', hookUrl: '', tag: 'VIP' }),
  tpl('pro_ai_objection_closer', 'AI Sales Objection Closer Bot', 'crm_pro', 'pro', 'ai_pro_flow',
    'Handles "too expensive" or "need time" objections naturally and offers trial/EMI options.',
    ['expensive', 'costly', 'discount', 'compare'],
    { aiType: 'ai_objection_handler', prompt: 'Respond empathetically to price or comparison doubts, clearly show ROI and key benefits in 2 short lines, and invite them to start free.', tag: 'Sales Closer' }),
  tpl('pro_round_robin_sales', 'Pro Round-Robin Sales Routing Bot', 'crm_pro', 'pro', 'ai_pro_flow',
    'Qualifies incoming leads with AI and distributes them across active sales reps.',
    ['buy', 'sales', 'talk', 'demo'],
    { aiType: 'ai_lead_qualifier', prompt: 'Welcome the prospect, gather their top goal in 1 sentence, and let them know a dedicated account manager has been assigned.', tag: 'Hot Lead' }),
  tpl('pro_ai_followup_nurture', 'AI Personalized Lead Follow-Up Bot', 'crm_pro', 'pro', 'ai_pro_flow',
    'Writes human-like follow-up replies using prior chat context to revive warm leads.',
    ['update', 'following up', 'still available'],
    { aiType: 'ai_followup_writer', prompt: 'Write a friendly, non-pushy follow-up reply referencing what the customer previously asked and offering one easy next step.', tag: 'Follow-Up' }),

  // ---- 4. AI BOOKING & CONCIERGE (7 PRO) ----
  tpl('pro_ai_appt_concierge', 'AI 24/7 Appointment Concierge Bot', 'bookings', 'pro', 'ai_pro_flow',
    'Negotiates appointment dates/times in natural language and confirms bookings smoothly.',
    ['book', 'appointment', 'slot', 'tomorrow'],
    { aiType: 'ai_booking_helper', prompt: 'Help the customer pick a convenient date and time slot for their appointment in 1–2 crisp sentences and confirm their name.', tag: 'AI Booking' }),
  tpl('pro_ai_clinic_triage', 'AI Clinic Receptionist & Slot Bot', 'bookings', 'pro', 'ai_pro_flow',
    'Answers clinic timings, doctor availability & consultation fees and guides patients to book.',
    ['doctor', 'clinic', 'fees', 'timing', 'appointment'],
    { aiType: 'ai_booking_helper', prompt: 'Act as a warm clinic receptionist. Share timings/fees from FAQs, never give medical diagnoses, and help the patient pick an OPD slot.', tag: 'Clinic AI' }),
  tpl('pro_ai_hotel_concierge', 'AI Hotel & Resort 24/7 Concierge', 'bookings', 'pro', 'ai_pro_flow',
    'Answers room tariffs, amenities, check-in rules & local sightseeing in any language.',
    ['room', 'tariff', 'pool', 'breakfast', 'checkin'],
    { aiType: 'ai_tone_brand', prompt: 'Act as a 5-star hotel concierge. Answer questions about rooms, amenities, and rates warmly and guide guests to confirm dates.', tag: 'Hospitality AI' }),
  tpl('pro_ai_salon_stylist', 'AI Salon & Beauty Stylist Advisor', 'bookings', 'pro', 'ai_pro_flow',
    'Recommends hair/skin treatments, shares prices & books slots automatically.',
    ['hair', 'facial', 'bridal', 'salon', 'price'],
    { aiType: 'ai_booking_helper', prompt: 'Recommend the right salon/spa treatment based on the customer’s request, mention prices from FAQs/Catalog, and offer a slot.', tag: 'Salon AI' }),
  tpl('pro_ai_realestate_advisor', 'AI Real Estate Property Advisor Bot', 'bookings', 'pro', 'ai_pro_flow',
    'Answers carpet area, RERA, EMI & possession questions and books site visits.',
    ['bhk', 'price', 'location', 'possession', 'rera'],
    { aiType: 'ai_lead_qualifier', prompt: 'Act as a real estate advisor. Answer project questions using FAQs, qualify budget & timeline, and invite the buyer for a site visit.', tag: 'Property AI' }),
  tpl('pro_ai_counselor', 'AI Education & Career Counselor Bot', 'bookings', 'pro', 'ai_pro_flow',
    'Guides students to the right course/batch based on their goals & books demo classes.',
    ['course', 'syllabus', 'placement', 'fees', 'career'],
    { aiType: 'ai_lead_qualifier', prompt: 'Act as a helpful academic counselor. Recommend the best course from our catalog/FAQs based on the student’s goals and invite them to a free demo.', tag: 'EdTech AI' }),
  tpl('pro_ai_restaurant_host', 'AI Restaurant Host & Menu Recommender', 'bookings', 'pro', 'ai_pro_flow',
    'Recommends dishes (Veg/Spicy/Chef Specials), handles allergy questions & takes orders.',
    ['menu', 'veg', 'spicy', 'special', 'table'],
    { aiType: 'ai_catalog_shopper', prompt: 'Act as a friendly restaurant host. Suggest top dishes from our catalog based on dietary preferences and help place an order or reserve a table.', tag: 'Dining AI' }),

  // ---- 5. AI MULTILINGUAL & INDUSTRY CONCIERGE (8 PRO) ----
  tpl('pro_ai_multilingual', 'AI Malayalam / Hindi / Hinglish / English Bot', 'ai_pro', 'pro', 'ai_pro_flow',
    'Automatically detects English, Malayalam, Manglish, Hindi, Hinglish or Tamil and replies natively.',
    ['hi', 'hello', 'namaste', 'evide', 'kya'],
    { aiType: 'ai_translator', prompt: 'Automatically match the customer’s exact language and script (English, Malayalam, Manglish, Hindi, or Hinglish) in 1–2 friendly sentences.', tag: 'Multilingual AI' }),
  tpl('pro_ai_arabic_global', 'AI Global Multilingual Concierge (20+ Langs)', 'ai_pro', 'pro', 'ai_pro_flow',
    'Supports English, Arabic, Spanish, French & German buyers seamlessly.',
    ['hello', 'hola', 'bonjour', 'salam'],
    { aiType: 'ai_translator', prompt: 'Detect the customer’s language and reply fluently, politely, and concisely using our business FAQs and catalog.', tag: 'Global AI' }),
  tpl('pro_ai_saas_copilot', 'AI SaaS Technical Onboarding Assistant', 'ai_pro', 'pro', 'ai_pro_flow',
    'Answers API integration, pricing & setup questions for developers 24/7.',
    ['api', 'sdk', 'webhook', 'integrate', 'error'],
    { aiType: 'ai_faq_rag', prompt: 'Act as a sharp developer support engineer. Give concise, accurate integration help using our FAQs and point users to docs when helpful.', tag: 'Dev AI' }),
  tpl('pro_ai_travel_planner', 'AI Custom Holiday Itinerary Planner', 'ai_pro', 'pro', 'ai_pro_flow',
    'Suggests day-by-day trip ideas and captures dates & budget for travel quotes.',
    ['itinerary', 'trip', 'vacation', 'honeymoon'],
    { aiType: 'ai_lead_qualifier', prompt: 'Suggest an exciting 1-paragraph holiday idea for their destination and ask their travel dates & traveler count to prepare an exact quote.', tag: 'Travel AI' }),
  tpl('pro_ai_fitness_trainer', 'AI Fitness & Diet Intake Advisor', 'ai_pro', 'pro', 'ai_pro_flow',
    'Answers gym/coaching questions and qualifies members for personal training.',
    ['workout', 'weight', 'gym', 'protein', 'trainer'],
    { aiType: 'ai_lead_qualifier', prompt: 'Encourage the user’s fitness goal, answer plan questions from FAQs, and invite them to book a free fitness assessment.', tag: 'Fitness AI' }),
  tpl('pro_ai_legal_intake', 'AI Legal / CA Preliminary Intake Bot', 'ai_pro', 'pro', 'ai_pro_flow',
    'Organizes client compliance/tax questions cleanly before handing over to a CA/Advocate.',
    ['gst', 'company', 'trademark', 'tax', 'legal'],
    { aiType: 'ai_extract', prompt: 'Summarize the client’s tax/legal requirement clearly (without giving binding legal advice) and invite them to book a paid consultation.', tag: 'Advisory AI' }),
  tpl('pro_ai_luxury_brand', 'AI Luxury & D2C Brand Stylist Bot', 'ai_pro', 'pro', 'ai_pro_flow',
    'High-touch concierge voice for jewelry, fashion, skincare & bespoke brands.',
    ['collection', 'gift', 'bespoke', 'luxury'],
    { aiType: 'ai_tone_brand', prompt: 'Respond in a refined, warm luxury brand concierge tone in 1–2 sentences using our product catalog.', tag: 'Luxury AI' }),
  tpl('pro_ai_custom_247', 'AI Full Custom 24/7 Business Assistant', 'ai_pro', 'pro', 'ai_pro_flow',
    'Blank-slate Pro AI Agent ready for any custom business prompt you describe.',
    ['hi', 'hello', 'info'],
    { aiType: 'ai_custom_agent', prompt: 'You are our 24/7 WhatsApp assistant. Answer questions concisely in 1–2 sentences using our FAQs and product catalog.', tag: 'AI Agent' }),

  // ---- 6. PRO MARKETING, DRIP & PAYMENTS (7 PRO) ----
  tpl('pro_drip_onboarding', 'Pro 3-Step Drip Welcome Sequence', 'marketing_pro', 'pro', 'drip_pro_flow',
    'Sends welcome message, pauses, delivers value tip/link, and invites reply.',
    ['join', 'start', 'welcome', 'subscribe'],
    { m1: 'Welcome aboard, {name}! Glad to have you here.', m2: 'Here is our #1 quickstart resource to get results fast: https://example.com/start', tag: 'Drip Member' }),
  tpl('pro_ab_offer_test', 'Pro A/B Promo Message Optimizer', 'marketing_pro', 'pro', 'ai_pro_flow',
    'Tests smart offer angles and tracks responses with CRM tagging.',
    ['promo', 'deal', 'offer', 'vip'],
    { aiType: 'ai_upsell_advisor', prompt: 'Share our current limited-time offer enthusiastically and ask which product/plan they want to apply it to.', tag: 'Promo Test' }),
  tpl('pro_referral_engine', 'Pro Viral Referral & Reward Bot', 'marketing_pro', 'pro', 'drip_pro_flow',
    'Generates referral call-to-action, tracks shares & rewards loyal customers.',
    ['refer', 'referral', 'invite', 'earn'],
    { m1: 'Share your love & earn ₹200 credit for every friend who joins!', m2: 'Forward this link to your friends: https://example.com/refer', tag: 'Referrer' }),
  tpl('pro_vip_drop_launch', 'Pro VIP Early-Access Product Drop Bot', 'marketing_pro', 'pro', 'drip_pro_flow',
    'Exclusive launch access flow for VIP subscribers with instant checkout link.',
    ['drop', 'launch', 'early access', 'vip'],
    { m1: '🌟 VIP Early Access is unlocked just for you, {name}!', m2: 'Shop the limited collection before public release: https://example.com/drop', tag: 'VIP Drop' }),
  tpl('pro_winback_campaign', 'Pro Dormant Customer Win-Back Bot', 'marketing_pro', 'pro', 'ai_pro_flow',
    'Re-engages inactive leads with a friendly check-in and comeback coupon.',
    ['hi', 'back', 'offer', 'new'],
    { aiType: 'ai_followup_writer', prompt: 'Welcome back a returning customer warmly, highlight what is new, and offer comeback code COMEBACK15.', tag: 'Win-Back' }),
  tpl('pro_subscription_renew', 'Pro SaaS / Gym Subscription Renewal Bot', 'marketing_pro', 'pro', 'crm_webhook_pro',
    'Reminds renewing members, shares Razorpay renewal link & syncs status.',
    ['renew', 'renewal', 'expired', 'plan'],
    { nodeType: 'pay_razorpay', q: 'Confirm your registered phone/email to renew your active plan:', hookUrl: 'https://rzp.io/l/renew', tag: 'Renewal' }),
  tpl('pro_google_sheet_lookup', 'Pro Live Google Sheet Catalog & CRM Bot', 'marketing_pro', 'pro', 'ai_pro_flow',
    'Combines AI replies with automatic Google Sheet logging for zero-touch operations.',
    ['price', 'stock', 'check', 'available'],
    { aiType: 'ai_catalog_shopper', prompt: 'Check our product catalog/FAQs to answer availability & pricing accurately and guide the user to order.', tag: 'Sheet Synced' })
];

export const ALL_TEMPLATES = [...FREE_TEMPLATES, ...PRO_TEMPLATES];

// Compile ANY of the 150 templates into a full, non-overlapping, wired n8n workflow draft!
export function buildTemplateDraft(template) {
  const s = template.spec || {};
  const triggerPos = { x: 48, y: 176 };
  const steps = [];
  const edges = [];

  if (template.pattern === 'order_flow') {
    const menuId = makeStepId();
    const offerId = makeStepId();
    const askItemId = makeStepId();
    const askAddrId = makeStepId();
    const payId = makeStepId();
    const confirmId = makeStepId();
    const trackId = makeStepId();
    const teamId = makeStepId();

    steps.push(
      {
        id: menuId,
        type: 'list_menu',
        title: '1-2-3-4 Order Menu',
        pos: { x: 392, y: 120 },
        config: {
          header: `Welcome to ${template.name.replace(' Bot', '')}, {name}! Reply with a number:`,
          footer: 'Reply 1, 2, 3, or 4',
          invalidReply: 'Please reply with 1, 2, 3, or 4.',
          items: [
            { id: makeOptId(), label: 'Order Now', keywords: 'order, buy', reply: '' },
            { id: makeOptId(), label: 'Today’s Offers & Prices', keywords: 'price, offer', reply: '' },
            { id: makeOptId(), label: 'Track My Order', keywords: 'track, status', reply: '' },
            { id: makeOptId(), label: 'Talk to Team', keywords: 'human, help', reply: '' }
          ]
        }
      },
      {
        id: askItemId,
        type: 'question',
        title: '1 · Capture Item & Qty',
        pos: { x: 768, y: 16 },
        config: { question: s.itemPrompt || 'Which product & quantity would you like to order?', saveAs: 'Order Items', options: '', afterReply: '' }
      },
      {
        id: askAddrId,
        type: 'question',
        title: 'Ask Delivery Address',
        pos: { x: 1128, y: 16 },
        config: { question: 'Great! Please share your full delivery address & PIN code:', saveAs: 'Delivery Address', options: '', afterReply: '' }
      },
      {
        id: payId,
        type: 'payment',
        title: 'UPI / Payment Link',
        pos: { x: 1488, y: 16 },
        config: { amount: s.amount || '₹499', upiId: s.upi || 'yourstore@upi', note: 'Pay via UPI and share screenshot to confirm dispatch!' }
      },
      {
        id: confirmId,
        type: 'order_confirm',
        title: 'Order Confirm #ORD',
        pos: { x: 1848, y: 16 },
        config: { prefix: 'ORD', summaryText: 'Order *{order_id}* received! Thank you, {name}. We will share tracking shortly.' }
      },
      {
        id: offerId,
        type: 'coupon',
        title: '2 · Prices & Coupon',
        pos: { x: 768, y: 160 },
        config: { code: (s.offer || 'WELCOME10').split(' ')[0], discount: s.offer || '10% OFF', note: 'Reply ORDER anytime to redeem!' }
      },
      {
        id: trackId,
        type: 'link_card',
        title: '3 · Track Order',
        pos: { x: 768, y: 304 },
        config: { title: 'Live Order Tracking', body: 'Check your dispatch & courier status here:', url: 'https://example.com/track' }
      },
      {
        id: teamId,
        type: 'handover',
        title: '4 · Talk to Team',
        pos: { x: 768, y: 448 },
        config: { message: 'Connecting you with our order desk right now!' }
      }
    );

    edges.push(
      { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: menuId },
      { id: makeEdgeId(), source: menuId, sourceHandle: 'opt-0', target: askItemId },
      { id: makeEdgeId(), source: askItemId, sourceHandle: 'out', target: askAddrId },
      { id: makeEdgeId(), source: askAddrId, sourceHandle: 'out', target: payId },
      { id: makeEdgeId(), source: payId, sourceHandle: 'out', target: confirmId },
      { id: makeEdgeId(), source: menuId, sourceHandle: 'opt-1', target: offerId },
      { id: makeEdgeId(), source: menuId, sourceHandle: 'opt-2', target: trackId },
      { id: makeEdgeId(), source: menuId, sourceHandle: 'opt-3', target: teamId }
    );
  } else if (template.pattern === 'menu_branch') {
    const menuId = makeStepId();
    const items = s.items || ['Option 1', 'Option 2', 'Option 3', 'Option 4'];
    const replies = s.replies || items.map((lbl) => `Thanks for picking ${lbl}!`);
    steps.push({
      id: menuId,
      type: 'list_menu',
      title: '1-2-3-4 Menu',
      pos: { x: 392, y: 120 },
      config: {
        header: s.header || 'Hi {name}! Please reply with a number:',
        footer: `Reply 1–${items.length}`,
        invalidReply: `Please reply with a valid number (1–${items.length}).`,
        items: items.map((lbl) => ({ id: makeOptId(), label: lbl, keywords: '', reply: '' }))
      }
    });
    edges.push({ id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: menuId });
    items.forEach((lbl, idx) => {
      const rId = makeStepId();
      steps.push({
        id: rId,
        type: 'reply',
        title: `${idx + 1} · ${lbl}`,
        pos: { x: 768, y: 16 + idx * 144 },
        config: { text: replies[idx] || `Here are the details for ${lbl}.` }
      });
      edges.push({ id: makeEdgeId(), source: menuId, sourceHandle: `opt-${idx}`, target: rId });
    });
  } else if (template.pattern === 'ticket_flow') {
    const qId = makeStepId();
    const tktId = makeStepId();
    const sheetId = makeStepId();
    steps.push(
      {
        id: qId,
        type: 'question',
        title: 'Ask Issue Details',
        pos: { x: 400, y: 160 },
        config: { question: s.q || 'Please describe your issue:', saveAs: 'Ticket Details', options: '', afterReply: '' }
      },
      {
        id: tktId,
        type: 'create_ticket',
        title: `Create Ticket #${s.prefix || 'TKT'}`,
        pos: { x: 768, y: 160 },
        config: {
          prefix: s.prefix || 'TKT',
          category: s.category || 'Support',
          priority: s.priority || 'Normal',
          alertTeam: 'true',
          confirmText: 'Ticket *{ticket_id}* opened! Details logged: "{answer}". Our team will update you soon.'
        }
      },
      {
        id: sheetId,
        type: 'save_sheet',
        title: 'Log to Google Sheet',
        pos: { x: 1136, y: 160 },
        config: { field: s.category || 'Support Ticket', status: s.priority || 'Open' }
      }
    );
    edges.push(
      { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: qId },
      { id: makeEdgeId(), source: qId, sourceHandle: 'out', target: tktId },
      { id: makeEdgeId(), source: tktId, sourceHandle: 'out', target: sheetId }
    );
  } else if (template.pattern === 'booking_flow') {
    const qId = makeStepId();
    const bkId = makeStepId();
    const tagId = makeStepId();
    const alertId = makeStepId();
    steps.push(
      {
        id: qId,
        type: 'question',
        title: 'Ask Booking Details',
        pos: { x: 400, y: 160 },
        config: { question: s.q || 'Which service would you like to book?', saveAs: s.service || 'Booking Request', options: '', afterReply: '' }
      },
      {
        id: bkId,
        type: 'booking',
        title: `${s.service || 'Appointment'} Slots`,
        pos: { x: 768, y: 160 },
        config: {
          serviceName: s.service || 'Appointment',
          slots: s.slots || '10:00 AM, 12:30 PM, 4:00 PM, 6:00 PM',
          duration: '30 mins',
          confirmText: 'Reply with your preferred time slot to confirm.',
          bookedReply: `Confirmed! Your *${s.service || 'Appointment'}* slot ({answer}) is booked.`
        }
      },
      {
        id: tagId,
        type: 'tag',
        title: 'Tag Customer',
        pos: { x: 1136, y: 96 },
        config: { tag: 'Order' }
      },
      {
        id: alertId,
        type: 'notify_team',
        title: 'Alert Staff',
        pos: { x: 1136, y: 248 },
        config: { memberName: '', alertText: `New ${s.service || 'booking'} confirmed on WhatsApp!` }
      }
    );
    edges.push(
      { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: qId },
      { id: makeEdgeId(), source: qId, sourceHandle: 'out', target: bkId },
      { id: makeEdgeId(), source: bkId, sourceHandle: 'out', target: tagId },
      { id: makeEdgeId(), source: bkId, sourceHandle: 'out', target: alertId }
    );
  } else if (template.pattern === 'lead_flow') {
    const q1Id = makeStepId();
    const q2Id = makeStepId();
    const tagId = makeStepId();
    const sheetId = makeStepId();
    const repId = makeStepId();
    steps.push(
      {
        id: q1Id,
        type: 'question',
        title: 'Step 1 · Ask Details',
        pos: { x: 400, y: 160 },
        config: { question: s.q1 || 'Tell us what you are looking for:', saveAs: 'Requirement', options: '', afterReply: '' }
      },
      {
        id: q2Id,
        type: 'question',
        title: 'Step 2 · Qualify',
        pos: { x: 760, y: 160 },
        config: { question: s.q2 || 'Share your city or preferred timeline:', saveAs: 'Details', options: '', afterReply: '' }
      },
      {
        id: tagId,
        type: 'tag',
        title: `Tag · ${s.tag || 'Lead'}`,
        pos: { x: 1120, y: 64 },
        config: { tag: s.tag || 'Lead' }
      },
      {
        id: sheetId,
        type: 'save_sheet',
        title: 'Save to Google Sheet',
        pos: { x: 1120, y: 208 },
        config: { field: s.tag || 'Lead', status: 'New' }
      },
      {
        id: repId,
        type: 'reply',
        title: 'Send Confirmation',
        pos: { x: 1480, y: 144 },
        config: { text: s.reply || 'Thanks {name}! Our team will get back to you shortly.' }
      }
    );
    edges.push(
      { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: q1Id },
      { id: makeEdgeId(), source: q1Id, sourceHandle: 'out', target: q2Id },
      { id: makeEdgeId(), source: q2Id, sourceHandle: 'out', target: tagId },
      { id: makeEdgeId(), source: q2Id, sourceHandle: 'out', target: sheetId },
      { id: makeEdgeId(), source: tagId, sourceHandle: 'out', target: repId }
    );
  } else if (template.pattern === 'meta_buttons_flow') {
    const btnId = makeStepId();
    const ctaId = makeStepId();
    const qId = makeStepId();
    const hId = makeStepId();
    steps.push(
      {
        id: btnId,
        type: 'meta_buttons',
        title: 'Meta Reply Buttons',
        pos: { x: 392, y: 120 },
        config: {
          header: template.name.replace('Meta Clickable Buttons — ', ''),
          text: s.text || 'Tap a button below:',
          footer: 'Verified Business',
          items: [
            { id: makeOptId(), label: s.b1 || 'Option 1', keywords: '1', reply: '' },
            { id: makeOptId(), label: s.b2 || 'Option 2', keywords: '2', reply: '' },
            { id: makeOptId(), label: s.b3 || 'Talk to Team', keywords: '3', reply: '' }
          ]
        }
      },
      {
        id: ctaId,
        type: 'meta_cta',
        title: `1 · ${s.b1 || 'CTA Link'}`,
        pos: { x: 768, y: 24 },
        config: { header: s.b1 || 'Details', text: 'Tap below to continue:', buttonLabel: s.ctaLabel || 'Open Link', url: s.ctaUrl || 'https://example.com' }
      },
      {
        id: qId,
        type: 'question',
        title: `2 · ${s.b2 || 'Capture Input'}`,
        pos: { x: 768, y: 176 },
        config: { question: `Please share your details for ${s.b2 || 'your request'}:`, saveAs: s.b2 || 'Request', options: '', afterReply: 'Saved ({answer})! We will update you shortly.' }
      },
      {
        id: hId,
        type: 'handover',
        title: `3 · ${s.b3 || 'Human Handover'}`,
        pos: { x: 768, y: 328 },
        config: { message: 'Connecting you with our team right away!' }
      }
    );
    edges.push(
      { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: btnId },
      { id: makeEdgeId(), source: btnId, sourceHandle: 'opt-0', target: ctaId },
      { id: makeEdgeId(), source: btnId, sourceHandle: 'opt-1', target: qId },
      { id: makeEdgeId(), source: btnId, sourceHandle: 'opt-2', target: hId }
    );
  } else if (template.pattern === 'hours_flow') {
    const hrsId = makeStepId();
    const openId = makeStepId();
    const closedId = makeStepId();
    steps.push(
      { id: hrsId, type: 'hours_check', title: 'Business Hours Check', pos: { x: 400, y: 136 }, config: { openHour: 9, closeHour: 20 } },
      { id: openId, type: 'reply', title: 'Open Hours Reply', pos: { x: 768, y: 48 }, config: { text: s.openReply || 'Hi {name}! We are open right now.' } },
      { id: closedId, type: 'question', title: 'After-Hours Capture', pos: { x: 768, y: 224 }, config: { question: s.closedQ || 'We are currently closed. Leave a message:', saveAs: 'Offline Message', options: '', afterReply: 'Saved! We will reply when we open.' } }
    );
    edges.push(
      { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: hrsId },
      { id: makeEdgeId(), source: hrsId, sourceHandle: 'true', target: openId },
      { id: makeEdgeId(), source: hrsId, sourceHandle: 'false', target: closedId }
    );
  } else if (template.pattern === 'crm_webhook_pro') {
    const qId = makeStepId();
    const hookId = makeStepId();
    const tagId = makeStepId();
    const repId = makeStepId();
    steps.push(
      { id: qId, type: 'question', title: 'Capture Details', pos: { x: 400, y: 160 }, config: { question: s.q || 'Share your details:', saveAs: s.tag || 'Record', options: '', afterReply: '' } },
      { id: hookId, type: s.nodeType || 'webhook', title: template.name.replace(' Bot', ''), pos: { x: 768, y: 160 }, config: { url: s.hookUrl || 'https://' } },
      { id: tagId, type: 'tag', title: `Tag · ${s.tag || 'Synced'}`, pos: { x: 1136, y: 88 }, config: { tag: s.tag || 'Synced' } },
      { id: repId, type: 'reply', title: 'Confirm Customer', pos: { x: 1136, y: 232 }, config: { text: 'Done! Your details have been synced and our team has been notified.' } }
    );
    edges.push(
      { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: qId },
      { id: makeEdgeId(), source: qId, sourceHandle: 'out', target: hookId },
      { id: makeEdgeId(), source: hookId, sourceHandle: 'out', target: tagId },
      { id: makeEdgeId(), source: hookId, sourceHandle: 'out', target: repId }
    );
  } else if (template.pattern === 'drip_pro_flow') {
    const m1Id = makeStepId();
    const dId = makeStepId();
    const m2Id = makeStepId();
    const tagId = makeStepId();
    steps.push(
      { id: m1Id, type: 'reply', title: 'Step 1 · Instant Greeting', pos: { x: 400, y: 160 }, config: { text: s.m1 || 'Welcome, {name}!' } },
      { id: dId, type: 'delay', title: 'Wait 15 Seconds', pos: { x: 760, y: 160 }, config: { amount: 15, unit: 'seconds' } },
      { id: m2Id, type: 'mkt_drip_step', title: 'Step 2 · Drip Follow-Up', pos: { x: 1120, y: 160 }, config: { text: s.m2 || 'Here is your next exclusive resource!' } },
      { id: tagId, type: 'tag', title: `Tag · ${s.tag || 'Drip'}`, pos: { x: 1480, y: 160 }, config: { tag: s.tag || 'Drip' } }
    );
    edges.push(
      { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: m1Id },
      { id: makeEdgeId(), source: m1Id, sourceHandle: 'out', target: dId },
      { id: makeEdgeId(), source: dId, sourceHandle: 'out', target: m2Id },
      { id: makeEdgeId(), source: m2Id, sourceHandle: 'out', target: tagId }
    );
  } else {
    // ai_pro_flow
    const aiId = makeStepId();
    const tagId = makeStepId();
    const sheetId = makeStepId();
    steps.push(
      {
        id: aiId,
        type: s.aiType || 'ai_reply',
        title: template.name.replace(' Bot', ''),
        pos: { x: 400, y: 160 },
        config: { prompt: s.prompt || 'Reply helpfully in 1–2 short lines using our FAQs and catalog.' }
      },
      { id: tagId, type: 'tag', title: `Tag · ${s.tag || 'AI'}`, pos: { x: 784, y: 88 }, config: { tag: s.tag || 'AI' } },
      { id: sheetId, type: 'save_sheet', title: 'Log to Google Sheet', pos: { x: 784, y: 232 }, config: { field: s.tag || 'AI Chat', status: 'Handled' } }
    );
    edges.push(
      { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: aiId },
      { id: makeEdgeId(), source: aiId, sourceHandle: 'out', target: tagId },
      { id: makeEdgeId(), source: aiId, sourceHandle: 'out', target: sheetId }
    );
  }

  return {
    id: '',
    name: template.name,
    description: template.desc,
    triggerType: template.keywords?.length > 0 ? 'keyword' : 'any',
    keywords: template.keywords || [],
    matchMode: 'contains',
    triggerPos,
    steps,
    edges,
    enabled: true,
    hitCount: 0,
    createdAt: ''
  };
}
