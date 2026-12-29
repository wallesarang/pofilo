import {
  Send,
  ListOrdered,
  Bot,
  GitBranch,
  HelpCircle,
  Package,
  CreditCard,
  Clock,
  Tag,
  Bell,
  Image,
  Link2,
  MapPin,
  Contact,
  Ticket,
  UserCheck,
  Receipt,
  Percent,
  Clock4,
  FileSpreadsheet,
  Webhook,
  Star,
  CornerUpLeft,
  Sparkles,
  MousePointerClick,
  Users,
  Calendar,
  Megaphone,
  Building2,
  Database,
  Globe,
  ShieldCheck,
  FileText,
  ShoppingBag,
  Layers
} from 'lucide-react';

export const makeStepId = () => `nd_${Math.random().toString(36).slice(2, 8)}`;
export const makeEdgeId = () => `ed_${Math.random().toString(36).slice(2, 8)}`;
export const makeOptId = () => `op_${Math.random().toString(36).slice(2, 7)}`;

export const NODE_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'messages', label: 'Messages & Media' },
  { id: 'meta', label: 'Meta Interactive' },
  { id: 'menus', label: 'Menus & Input' },
  { id: 'crm', label: 'CRM & Leads' },
  { id: 'tickets', label: 'Support & Tickets' },
  { id: 'store', label: 'E-Commerce & Store' },
  { id: 'bookings', label: 'Bookings & Events' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'logic', label: 'Logic & Flow' },
  { id: 'payments', label: 'Payments & Billing' },
  { id: 'google', label: 'Google Workspace' },
  { id: 'integrations', label: 'Apps & Webhooks' },
  { id: 'industry', label: 'Industry Playbooks' },
  { id: 'ai', label: 'AI Agents (Pro)' }
];

const GROUP_STYLE = {
  messages: { icon: Send, accent: 'text-[#128C4A] bg-[#EDF9F2] border-[#CBEFD9]', category: 'Message' },
  meta: { icon: MousePointerClick, accent: 'text-emerald-800 bg-emerald-50 border-emerald-200', category: 'Meta API' },
  menus: { icon: ListOrdered, accent: 'text-[#128C4A] bg-[#EDF9F2] border-[#CBEFD9]', category: 'Menu' },
  crm: { icon: Users, accent: 'text-indigo-700 bg-indigo-50 border-indigo-200', category: 'CRM' },
  tickets: { icon: Ticket, accent: 'text-blue-700 bg-blue-50 border-blue-200', category: 'Support' },
  store: { icon: ShoppingBag, accent: 'text-[#171614] bg-[#FAF9F6] border-[#E3E0D7]', category: 'Store' },
  bookings: { icon: Calendar, accent: 'text-teal-700 bg-teal-50 border-teal-200', category: 'Booking' },
  marketing: { icon: Megaphone, accent: 'text-pink-700 bg-pink-50 border-pink-200', category: 'Marketing' },
  logic: { icon: GitBranch, accent: 'text-[#171614] bg-[#FAF9F6] border-[#E3E0D7]', category: 'Logic' },
  payments: { icon: CreditCard, accent: 'text-emerald-700 bg-emerald-50 border-emerald-200', category: 'Payment' },
  google: { icon: FileSpreadsheet, accent: 'text-[#128C4A] bg-[#EDF9F2] border-[#CBEFD9]', category: 'Google' },
  integrations: { icon: Webhook, accent: 'text-purple-700 bg-purple-50 border-purple-200', category: 'Integration' },
  industry: { icon: Building2, accent: 'text-slate-700 bg-slate-50 border-slate-200', category: 'Industry' },
  ai: { icon: Bot, accent: 'text-amber-700 bg-amber-50 border-amber-200', category: 'AI Agent' }
};

// Compact factory to define rich, authentic nodes with tailored defaults & dynamic inspector schemas
function defNode(type, label, group, shortDesc, plan = 'free', extra = {}) {
  const gs = GROUP_STYLE[group] || GROUP_STYLE.messages;
  return {
    type,
    label,
    group,
    category: extra.category || gs.category,
    shortDesc,
    plan, // 'free' | 'pro'
    channel: extra.channel || (group === 'meta' ? 'meta' : 'all'),
    icon: extra.icon || gs.icon,
    accent: extra.accent || gs.accent,
    defaultConfig: extra.defaultConfig || { text: `${label}: Hi {name}!` },
    fields: extra.fields || null
  };
}

// ============================================================================
// CORE FEATURED NODES WITH SPECIALIZED INSPECTORS + FULL 200+ CATALOG
// ============================================================================
const CORE_NODES = [
  // ---- 1. MESSAGES & MEDIA (16) ----
  defNode('reply', 'Send Text Reply', 'messages', 'Instant WhatsApp text message with variables', 'free', {
    icon: Send,
    defaultConfig: { text: 'Hi {name}! Thanks for messaging us. How can we help you today?' }
  }),
  defNode('media', 'Send Image / Video / PDF', 'messages', 'Share brochure, menu, ticket pass, or photo URL', 'free', {
    icon: Image,
    defaultConfig: { mediaType: 'image', mediaUrl: '', caption: 'Here is the file you requested!' }
  }),
  defNode('link_card', 'Send Link / CTA', 'messages', 'Send website, form, tracking, or portal link', 'free', {
    icon: Link2,
    defaultConfig: { title: 'Visit our page', body: 'Click below to view details:', url: 'https://' }
  }),
  defNode('location', 'Send Location / Address', 'messages', 'Share office/store address & Google Maps link', 'free', {
    icon: MapPin,
    defaultConfig: { placeName: 'Our Location', address: '123 Main Road, City', mapsUrl: 'https://maps.google.com/?q=' }
  }),
  defNode('contact_card', 'Send Contact Info', 'messages', 'Share support phone, email, website & hours', 'free', {
    icon: Contact,
    defaultConfig: { contactName: 'Customer Support', contactPhone: '+91 98765 43210', contactEmail: 'support@example.com', website: '', hours: 'Mon–Sat, 10 AM – 7 PM' }
  }),
  defNode('send_pdf_brochure', 'Send PDF Brochure', 'messages', 'Deliver company profile, catalog, or price PDF', 'free', {
    icon: FileText,
    defaultConfig: { text: 'Here is our latest brochure PDF:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('send_voice_note', 'Send Audio / Voice Message', 'messages', 'Share a pre-recorded greeting or audio guide URL', 'free', {
    defaultConfig: { text: 'Listen to this quick voice note:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('send_video_demo', 'Send Product Video Demo', 'messages', 'Send short explainer or demo video link', 'free', {
    defaultConfig: { text: 'Watch our 60-second demo video:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('send_image_gallery', 'Send Multi-Image Showcase', 'messages', 'Share product/property photo links in one reply', 'free', {
    defaultConfig: { text: 'Check out our latest gallery photos:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('send_whatsapp_poll', 'Send Quick Poll', 'messages', 'Ask customers to vote A / B / C or 1 / 2 / 3', 'free', {
    defaultConfig: { question: 'Quick Poll: Which option do you prefer? Reply A, B, or C.', saveAs: 'Poll Vote', afterReply: 'Thanks for voting ({answer})!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('send_faq_answer', 'Send FAQ Answer', 'messages', 'Deliver pre-written FAQ response with follow-up prompt', 'free', {
    defaultConfig: { text: 'Here is the answer to your question. Reply MENU to go back.' },
    fields: ['text']
  }),
  defNode('send_terms_policy', 'Send Terms & Refund Policy', 'messages', 'Share privacy, return, or terms link automatically', 'free', {
    defaultConfig: { text: 'You can review our full terms & refund policy here:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('send_social_links', 'Send Social Media Links', 'messages', 'Share YouTube, Website, LinkedIn & Telegram links', 'free', {
    defaultConfig: { text: 'Follow us for updates & offers:\nWebsite: https://\nYouTube: https://' },
    fields: ['text']
  }),
  defNode('send_qr_pass', 'Send QR Code / Pass Link', 'messages', 'Send personalized entry pass or QR check-in URL', 'free', {
    defaultConfig: { text: 'Hi {name}! Here is your entry QR pass link:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('send_rich_carousel', 'Send Multi-Card Carousel', 'messages', 'Send formatted multi-card showcase with links', 'pro', {
    defaultConfig: { text: '1. Starter Plan — ₹99\n2. Pro Plan — ₹299\nReply 1 or 2 to pick!' },
    fields: ['text']
  }),
  defNode('send_sticker_greeting', 'Send Branded Welcome Card', 'messages', 'Rich branded welcome header + intro message', 'free', {
    defaultConfig: { text: 'Welcome to our community, {name}! Reply MENU anytime to explore.' },
    fields: ['text']
  }),

  // ---- 2. META OFFICIAL INTERACTIVE (12) ----
  defNode('meta_buttons', 'Meta Reply Buttons (1–3)', 'meta', 'Native clickable WhatsApp tap buttons (Meta Verified API)', 'free', {
    icon: MousePointerClick,
    defaultConfig: {
      header: 'Choose an Option',
      text: 'Hi {name}! Tap a button below to continue:',
      footer: 'Official Meta Interactive Buttons',
      items: [
        { id: 'mb_1', label: 'Pricing', keywords: 'price', reply: '' },
        { id: 'mb_2', label: 'Book Demo', keywords: 'demo', reply: '' },
        { id: 'mb_3', label: 'Talk to Human', keywords: 'human', reply: '' }
      ]
    }
  }),
  defNode('meta_cta', 'Meta CTA URL Button', 'meta', 'Official clickable website / checkout button in WhatsApp', 'free', {
    icon: Link2,
    defaultConfig: {
      header: 'Action Required',
      text: 'Tap the button below to open our page:',
      footer: '',
      buttonLabel: 'Open Link',
      url: 'https://'
    }
  }),
  defNode('meta_template', 'Meta Approved Template', 'meta', 'Send pre-approved WhatsApp Business Template (24h+ window)', 'free', {
    icon: ShieldCheck,
    defaultConfig: { templateName: 'hello_world', templateLang: 'en_US' }
  }),
  defNode('meta_list_drawer', 'Meta Native List Drawer', 'meta', 'Official Meta clickable slide-up list (up to 10 options)', 'free', {
    icon: ListOrdered,
    defaultConfig: { text: 'Tap "View Options" to choose:', buttonLabel: 'View Options', footer: 'Official Meta List' },
    fields: ['text', 'buttonLabel', 'footer']
  }),
  defNode('meta_wa_flow', 'Meta WhatsApp Flow Form', 'meta', 'Launch native in-chat WhatsApp form (Lead / Booking)', 'pro', {
    defaultConfig: { text: 'Tap below to fill out our quick in-chat form:', buttonLabel: 'Open Form', url: 'https://' },
    fields: ['text', 'buttonLabel', 'url']
  }),
  defNode('meta_single_product', 'Meta Single Product Card', 'meta', 'Send native Meta Commerce Catalog product card', 'pro', {
    defaultConfig: { text: 'Check out this featured product from our WhatsApp Catalog!' },
    fields: ['text']
  }),
  defNode('meta_multi_product', 'Meta Multi-Product Catalog', 'meta', 'Showcase up to 30 products in native WhatsApp Cart', 'pro', {
    defaultConfig: { text: 'Browse our collection and add items directly to your WhatsApp cart!' },
    fields: ['text']
  }),
  defNode('meta_request_location', 'Meta Request Location', 'meta', 'Ask customer to tap "Send Location" pin natively', 'free', {
    defaultConfig: { question: 'Please tap the attachment icon and share your delivery location pin.', saveAs: 'Customer Location', afterReply: 'Location received! Thanks.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('meta_call_cta', 'Meta Call-Us Button', 'meta', 'Send click-to-call support button for instant phone help', 'free', {
    defaultConfig: { text: 'Need urgent help? Call our verified desk directly:', url: 'tel:+919876543210' },
    fields: ['text', 'url']
  }),
  defNode('meta_otp_auth', 'Meta Auth OTP Template', 'meta', 'Send official One-Time Passcode authentication template', 'pro', {
    defaultConfig: { templateName: 'otp_verification', templateLang: 'en_US', text: 'Your verification code is valid for 10 minutes.' },
    fields: ['templateName', 'templateLang', 'text']
  }),
  defNode('meta_mark_read', 'Meta Mark as Read (Blue Tick)', 'meta', 'Instantly send blue read receipt to customer', 'free', {
    defaultConfig: { text: '' },
    fields: ['text']
  }),
  defNode('meta_order_details', 'Meta Native Order Details', 'meta', 'Send official WhatsApp Pay / Order checkout summary', 'pro', {
    defaultConfig: { text: 'Your official order summary is ready for payment!' },
    fields: ['text']
  }),

  // ---- 3. MENUS & INPUT CAPTURE (16) ----
  defNode('list_menu', '1-2-3-4 List Menu', 'menus', 'Numbered list — picks up 1, 2, 3, 4 reply & branches', 'free', {
    icon: ListOrdered,
    defaultConfig: {
      header: 'Hi {name}! Please reply with a number:',
      footer: 'Reply 1, 2, 3, or 4 to continue.',
      invalidReply: 'Please reply with a valid number from the list above (1, 2, 3, or 4).',
      items: [
        { id: 'opt_1', label: 'Option 1', keywords: '', reply: '' },
        { id: 'opt_2', label: 'Option 2', keywords: '', reply: '' },
        { id: 'opt_3', label: 'Option 3', keywords: '', reply: '' },
        { id: 'opt_4', label: 'Option 4', keywords: '', reply: '' }
      ]
    }
  }),
  defNode('question', 'Ask & Save Input', 'menus', 'Ask customer anything & save answer to CRM', 'free', {
    icon: HelpCircle,
    defaultConfig: { question: 'Please share your name and how we can help:', saveAs: 'Customer Details', options: '', afterReply: 'Thanks! We saved your response ({answer}).' }
  }),
  defNode('feedback', 'Rating / Feedback (1–5)', 'menus', 'Collect a 1–5 star rating & save to CRM', 'free', {
    icon: Star,
    defaultConfig: { question: 'How would you rate our service? Reply with 1 (Poor) to 5 (Excellent) ⭐', afterReply: 'Thank you for rating us {answer}/5! We appreciate your feedback.' }
  }),
  defNode('ask_name', 'Ask Customer Name', 'menus', 'Capture full name and save to CRM profile', 'free', {
    defaultConfig: { question: 'May I know your full name please?', saveAs: 'Full Name', afterReply: 'Nice to meet you, {answer}!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_email', 'Ask Email Address', 'menus', 'Collect email for invoices, tickets, or updates', 'free', {
    defaultConfig: { question: 'Please share your email address so we can send confirmation:', saveAs: 'Email', afterReply: 'Saved your email ({answer})!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_phone', 'Ask Alternate Phone', 'menus', 'Capture callback or delivery phone number', 'free', {
    defaultConfig: { question: 'Please share an alternate contact number for delivery/callback:', saveAs: 'Phone', afterReply: 'Got it, saved {answer}.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_city_address', 'Ask Delivery Address', 'menus', 'Collect street address, city & PIN code', 'free', {
    defaultConfig: { question: 'Please share your full delivery address with PIN code:', saveAs: 'Address', afterReply: 'Address saved!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_date', 'Ask Preferred Date', 'menus', 'Capture appointment, booking, or event date', 'free', {
    defaultConfig: { question: 'Which date works best for you? (e.g. Tomorrow or 15 Jan)', saveAs: 'Preferred Date', afterReply: 'Date noted: {answer}.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_time', 'Ask Preferred Time', 'menus', 'Capture morning/afternoon/evening or exact time', 'free', {
    defaultConfig: { question: 'What time slot do you prefer? (e.g. 11:00 AM or Evening)', saveAs: 'Preferred Time', afterReply: 'Time slot noted: {answer}.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_quantity', 'Ask Quantity / Count', 'menus', 'Collect item quantity, guests, or seat count', 'free', {
    defaultConfig: { question: 'How many units / seats would you like?', saveAs: 'Quantity', afterReply: 'Quantity recorded: {answer}.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_budget', 'Ask Budget Range', 'menus', 'Qualify leads by asking their budget tier', 'free', {
    defaultConfig: { question: 'What is your approximate budget? (e.g. Under ₹10k / ₹10k–₹50k / ₹50k+)', saveAs: 'Budget', afterReply: 'Thanks! Budget noted: {answer}.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_order_id', 'Ask Order / Ticket ID', 'menus', 'Ask customer for existing #ORD or #TKT number', 'free', {
    defaultConfig: { question: 'Please reply with your Order ID or Ticket ID so we can look it up:', saveAs: 'Reference ID', afterReply: 'Checking {answer} for you now!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_photo_screenshot', 'Ask Payment Screenshot / Photo', 'menus', 'Request payment receipt, ID proof, or issue photo', 'free', {
    defaultConfig: { question: 'Please send a screenshot or photo right here so our team can verify it:', saveAs: 'Attachment Note', afterReply: 'Received! Our team is verifying now.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_yes_no', 'Ask Yes / No Confirmation', 'menus', 'Simple binary confirmation before proceeding', 'free', {
    defaultConfig: { question: 'Would you like to confirm and proceed? Reply YES or NO.', saveAs: 'Confirmation', afterReply: 'Response recorded: {answer}.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_nps_score', 'Ask NPS Score (0–10)', 'menus', 'Net Promoter Score customer loyalty survey', 'pro', {
    defaultConfig: { question: 'On a scale of 0 to 10, how likely are you to recommend us to a friend?', saveAs: 'NPS Score', afterReply: 'Thank you for your {answer}/10 rating!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ask_opt_in', 'WhatsApp Opt-In Consent', 'menus', 'Collect explicit broadcast opt-in permission', 'free', {
    defaultConfig: { question: 'Reply YES to receive exclusive updates & offers on WhatsApp (reply STOP anytime).', saveAs: 'Opt-In', afterReply: 'You are subscribed! Welcome aboard.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),

  // ---- 4. CRM & LEAD PIPELINE (20) ----
  defNode('tag', 'Tag Customer (CRM)', 'crm', 'Apply Lead, Order, Support, VIP, or custom tag', 'free', {
    icon: Tag,
    defaultConfig: { tag: 'Lead' }
  }),
  defNode('crm_create_lead', 'Create / Update CRM Lead', 'crm', 'Save contact as a structured Lead in CRM pipeline', 'free', {
    defaultConfig: { tag: 'Lead', text: '' },
    fields: ['tag', 'text']
  }),
  defNode('crm_stage_new', 'Move Stage → New Lead', 'crm', 'Set CRM pipeline stage to New Lead', 'free', {
    defaultConfig: { tag: 'New Lead' },
    fields: ['tag']
  }),
  defNode('crm_stage_qualified', 'Move Stage → Qualified', 'crm', 'Mark lead as sales-qualified in CRM', 'free', {
    defaultConfig: { tag: 'Qualified' },
    fields: ['tag']
  }),
  defNode('crm_stage_proposal', 'Move Stage → Proposal Sent', 'crm', 'Track contacts who received quotes or proposals', 'free', {
    defaultConfig: { tag: 'Proposal' },
    fields: ['tag']
  }),
  defNode('crm_stage_won', 'Move Stage → Closed Won', 'crm', 'Mark deal as won and notify sales channel', 'free', {
    defaultConfig: { tag: 'Won', text: 'Congratulations! Your account/order is confirmed.' },
    fields: ['tag', 'text']
  }),
  defNode('crm_stage_lost', 'Move Stage → Closed Lost', 'crm', 'Mark lead as lost for future re-engagement', 'free', {
    defaultConfig: { tag: 'Lost' },
    fields: ['tag']
  }),
  defNode('crm_mark_vip', 'Mark Customer as VIP', 'crm', 'Promote high-value customer to VIP segment', 'free', {
    defaultConfig: { tag: 'VIP' },
    fields: ['tag']
  }),
  defNode('crm_lead_score_up', 'Lead Score +10', 'crm', 'Increase engagement score when customer shows interest', 'pro', {
    defaultConfig: { tag: 'Hot Lead' },
    fields: ['tag']
  }),
  defNode('crm_lead_score_hot', 'Flag Hot Lead Alert', 'crm', 'Tag Hot Lead & instantly alert sales owner', 'pro', {
    defaultConfig: { tag: 'Hot Lead', text: 'A senior specialist will reach out to you shortly!' },
    fields: ['tag', 'text']
  }),
  defNode('crm_assign_owner', 'Assign Sales Rep', 'crm', 'Assign this contact to a specific team member', 'free', {
    defaultConfig: { memberName: '', alertText: 'New lead assigned to you from automation.' },
    fields: ['memberName', 'alertText']
  }),
  defNode('crm_round_robin', 'Round-Robin Lead Assign', 'crm', 'Distribute incoming leads evenly across your team', 'pro', {
    defaultConfig: { alertText: 'Round-robin lead assigned — check CRM Chats.' },
    fields: ['alertText']
  }),
  defNode('crm_add_note', 'Add CRM Timeline Note', 'crm', 'Attach timestamped note to the customer profile', 'free', {
    defaultConfig: { tag: 'Note', text: '' },
    fields: ['tag', 'text']
  }),
  defNode('crm_custom_field', 'Update Custom Field', 'crm', 'Store custom attribute (Company, Plan, City, Source)', 'free', {
    defaultConfig: { field: 'Source', status: 'WhatsApp Bot' },
    fields: ['field', 'status']
  }),
  defNode('crm_deal_value', 'Record Deal Value', 'crm', 'Log estimated deal revenue for CRM forecasting', 'pro', {
    defaultConfig: { amount: '₹5,000', tag: 'Deal' },
    fields: ['amount', 'tag']
  }),
  defNode('crm_followup_task', 'Schedule Follow-Up Task', 'crm', 'Create a reminder note for team follow-up', 'pro', {
    defaultConfig: { tag: 'Follow-Up', alertText: 'Follow-up task scheduled for this customer.' },
    fields: ['tag', 'alertText']
  }),
  defNode('crm_unsubscribe', 'Unsubscribe / Opt-Out', 'crm', 'Mark contact unsubscribed from future broadcasts', 'free', {
    defaultConfig: { tag: 'Unsubscribed', text: 'You have been unsubscribed from promotional updates.' },
    fields: ['tag', 'text']
  }),
  defNode('crm_dnd_mode', 'Enable Do-Not-Disturb', 'crm', 'Flag customer as DND in CRM', 'free', {
    defaultConfig: { tag: 'DND' },
    fields: ['tag']
  }),
  defNode('crm_lookup_contact', 'Lookup Existing Contact', 'crm', 'Check CRM profile & greet returning customer by name', 'free', {
    defaultConfig: { text: 'Welcome back, {name}! Glad to see you again.' },
    fields: ['text']
  }),
  defNode('crm_source_tag', 'Tag Ad / UTM Source', 'crm', 'Tag lead source (Meta Ad, Website, QR, Referral)', 'free', {
    defaultConfig: { tag: 'Meta Ad Lead' },
    fields: ['tag']
  }),

  // ---- 5. SUPPORT & TICKETING (16) ----
  defNode('create_ticket', 'Create Support Ticket', 'tickets', 'Auto-generates #TKT ID, logs to CRM/Sheet & alerts team', 'free', {
    icon: Ticket,
    defaultConfig: { prefix: 'TKT', category: 'General Support', priority: 'Normal', alertTeam: 'true', confirmText: 'Ticket *{ticket_id}* has been created for your request. Our support team will get back to you shortly!' }
  }),
  defNode('handover', 'Transfer to Human Agent', 'tickets', 'Pause bot for this chat & hand over to live agent', 'free', {
    icon: UserCheck,
    defaultConfig: { message: 'Connecting you to a live team member now. Someone will reply here shortly!' }
  }),
  defNode('notify_team', 'Notify Team / Staff', 'tickets', 'Send WhatsApp alert to staff with collected details', 'free', {
    icon: Bell,
    defaultConfig: { memberName: '', alertText: 'New customer inquiry received — please check CRM Chats.' }
  }),
  defNode('ticket_urgent', 'Create Urgent P1 Ticket', 'tickets', 'High-priority ticket with immediate escalation alert', 'free', {
    defaultConfig: { prefix: 'URG', category: 'Urgent Escalation', priority: 'Urgent', alertTeam: 'true', confirmText: 'Urgent Ticket *{ticket_id}* opened! Our lead engineer has been alerted.' },
    fields: ['prefix', 'category', 'confirmText']
  }),
  defNode('ticket_bug_report', 'Log Bug / Technical Issue', 'tickets', 'Capture bug details & generate #BUG reference ID', 'free', {
    defaultConfig: { question: 'Please describe the bug and your device/browser so we can fix it fast:', saveAs: 'Bug Report', afterReply: 'Bug logged! Our tech team is on it.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ticket_billing_help', 'Billing & Invoice Ticket', 'tickets', 'Route billing/payment questions to finance desk', 'free', {
    defaultConfig: { question: 'Please share your invoice number or registered email:', saveAs: 'Billing Query', afterReply: 'Forwarded to our billing desk!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ticket_refund_req', 'Refund Request Intake', 'tickets', 'Collect order ID & reason for refund review', 'free', {
    defaultConfig: { question: 'Please share your Order ID and reason for refund:', saveAs: 'Refund Request', afterReply: 'Refund request logged. We will review within 24 hours.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ticket_return_rma', 'Return / Exchange RMA', 'tickets', 'Start product return or size exchange ticket', 'free', {
    defaultConfig: { question: 'Share your Order ID and item to return/exchange:', saveAs: 'RMA Request', afterReply: 'Return request registered! Pickup details coming soon.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ticket_callback', 'Request Phone Callback', 'tickets', 'Capture best callback time & alert support rep', 'free', {
    defaultConfig: { question: 'What is the best time for our team to call you?', saveAs: 'Callback Time', afterReply: 'Callback scheduled for {answer}!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ticket_status_update', 'Send Ticket Status Update', 'tickets', 'Notify customer their ticket is In Progress / Resolved', 'free', {
    defaultConfig: { text: 'Update on your support ticket: Our team is actively working on it and will update you shortly.' },
    fields: ['text']
  }),
  defNode('ticket_close', 'Close & Resolve Ticket', 'tickets', 'Mark issue resolved & invite customer rating', 'free', {
    defaultConfig: { tag: 'Resolved', text: 'Your ticket is now marked as Resolved. Reply anytime if you need more help!' },
    fields: ['tag', 'text']
  }),
  defNode('ticket_reopen', 'Reopen Closed Ticket', 'tickets', 'Tag ticket reopened & notify support manager', 'free', {
    defaultConfig: { tag: 'Reopened', text: 'We have reopened your ticket and notified a senior agent.' },
    fields: ['tag', 'text']
  }),
  defNode('ticket_csat', 'Post-Ticket CSAT Survey', 'tickets', 'Ask customer if their issue was resolved (1–5)', 'pro', {
    defaultConfig: { question: 'Was your issue resolved satisfactorily? Reply 1 (No) to 5 (Completely)!', saveAs: 'CSAT', afterReply: 'Thank you for rating our support ({answer}/5)!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ticket_sla_notice', 'Send SLA Response Time', 'tickets', 'Set clear response-time expectations automatically', 'free', {
    defaultConfig: { text: 'Thanks for contacting Support! Our typical reply time is under 15 minutes during working hours.' },
    fields: ['text']
  }),
  defNode('ticket_escalate_mgr', 'Escalate to Manager', 'tickets', 'Flag angry/VIP customer for manager intervention', 'pro', {
    defaultConfig: { tag: 'Escalated', text: 'I am escalating your chat directly to our Support Manager right now.' },
    fields: ['tag', 'text']
  }),
  defNode('ticket_resume_bot', 'Resume Automated Bot', 'tickets', 'Clear human handover flag & return to bot menu', 'free', {
    defaultConfig: { text: 'Automated assistant is back online! Reply MENU to view options.' },
    fields: ['text']
  }),

  // ---- 6. E-COMMERCE & STORE (21) ----
  defNode('send_catalog', 'Send Full Catalog (All Products)', 'store', 'Send all in-stock products as a numbered 1-2-3-4 catalog list', 'free', {
    icon: Package,
    defaultConfig: {
      header: '*Our Product Catalog*',
      footer: 'Reply with a product number (1, 2, 3...) to view full details & photo!',
      inStockOnly: 'true',
      includeImages: 'false',
      interactiveSelect: 'true'
    }
  }),
  defNode('product', 'Catalog Product', 'store', 'Send one or all products (photo, price & description) from CRM', 'free', {
    icon: Package,
    defaultConfig: { productId: '' }
  }),
  defNode('order_confirm', 'Order / Booking Summary', 'store', 'Generate #ORD reference ID with collected details', 'free', {
    icon: Receipt,
    defaultConfig: { prefix: 'ORD', summaryText: 'Confirmed! Your reference ID is *{order_id}*. Thank you, {name}!' }
  }),
  defNode('coupon', 'Send Coupon / Offer', 'store', 'Send discount code, % off & expiry instructions', 'free', {
    icon: Percent,
    defaultConfig: { code: 'WELCOME10', discount: '10% OFF', note: 'Valid on your next order. Reply ORDER to redeem!' }
  }),
  defNode('store_cart_recovery', 'Abandoned Cart Recovery', 'store', 'Remind shopper to complete checkout with quick link', 'pro', {
    defaultConfig: { text: 'Hi {name}! You left items in your cart. Complete your order now and enjoy fast dispatch:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('store_order_status', 'Order Status Lookup', 'store', 'Ask order number & share tracking portal link', 'free', {
    defaultConfig: { text: 'Track your live order status anytime here:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('store_shipping_awb', 'Shipping & AWB Tracking', 'store', 'Send courier partner & live AWB tracking URL', 'free', {
    defaultConfig: { text: 'Great news {name}! Your order has shipped. Track delivery here:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('store_cod_verify', 'COD Order Verification', 'store', 'Confirm Cash-on-Delivery orders before shipping', 'pro', {
    defaultConfig: { question: 'Please reply CONFIRM to verify your Cash-on-Delivery order, or CANCEL to cancel.', saveAs: 'COD Status', afterReply: 'Thank you! COD status updated: {answer}.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('store_size_guide', 'Send Size / Fit Guide', 'store', 'Share size chart image or sizing instructions', 'free', {
    defaultConfig: { text: 'Size Guide: S (36), M (38), L (40), XL (42), XXL (44). Reply with your size to check stock!' },
    fields: ['text']
  }),
  defNode('store_back_in_stock', 'Back-in-Stock Waitlist', 'store', 'Capture customer request for out-of-stock item', 'free', {
    defaultConfig: { question: 'Which item & size should we notify you about when restocked?', saveAs: 'Restock Alert', afterReply: 'Noted! We will message you first when {answer} is back.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('store_flash_sale', 'Flash Sale Announcement', 'store', 'Send limited-time flash sale offer & link', 'free', {
    defaultConfig: { text: '⚡ Flash Sale is LIVE for the next 4 hours! Flat 25% OFF sitewide:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('store_upsell', 'Post-Order Upsell Offer', 'store', 'Recommend matching add-on product after order', 'pro', {
    defaultConfig: { text: 'Add our bestseller accessory to your order for 20% off — reply ADD to include it!' },
    fields: ['text']
  }),
  defNode('store_cross_sell', 'Bundle & Save Cross-Sell', 'store', 'Offer combo bundle pricing to increase AOV', 'pro', {
    defaultConfig: { text: 'Save ₹300 when you buy any 2 items together! Reply BUNDLE for details.' },
    fields: ['text']
  }),
  defNode('store_review_req', 'Product Review Request', 'store', 'Ask happy buyers for a review or photo testimonial', 'free', {
    defaultConfig: { text: 'Hope you love your order, {name}! Share a quick review here:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('store_loyalty_points', 'Loyalty Points Balance', 'store', 'Inform repeat buyers about rewards & referral perks', 'pro', {
    defaultConfig: { text: 'You earn reward points on every order! Reply REDEEM to unlock your member discount.' },
    fields: ['text']
  }),
  defNode('store_wholesale', 'Bulk / Wholesale Inquiry', 'store', 'Capture B2B bulk quantity & business name', 'free', {
    defaultConfig: { question: 'For wholesale pricing, share your business name & required quantity:', saveAs: 'Wholesale Inquiry', afterReply: 'Wholesale request saved! Our B2B team will quote shortly.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('store_warranty', 'Warranty Registration', 'store', 'Register product serial number & purchase date', 'free', {
    defaultConfig: { question: 'Reply with your Product Serial Number & Order ID to activate warranty:', saveAs: 'Warranty Reg', afterReply: 'Warranty registered for {answer}!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('store_gift_wrap', 'Gift Note & Wrapping', 'store', 'Ask customer for personalized gift card message', 'free', {
    defaultConfig: { question: 'Sending a gift? Reply with the personal note you want printed on the card:', saveAs: 'Gift Note', afterReply: 'Gift note saved: "{answer}"!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('store_delivery_slot', 'Pick Delivery Time Slot', 'store', 'Let local customers pick Morning / Afternoon / Evening', 'free', {
    defaultConfig: { question: 'Choose your preferred delivery window: Morning (9–12), Afternoon (12–4), or Evening (4–8):', saveAs: 'Delivery Slot', afterReply: 'Delivery slot confirmed: {answer}.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('store_invoice_pdf', 'Send GST Invoice Link', 'store', 'Share downloadable PDF invoice or bill link', 'free', {
    defaultConfig: { text: 'Here is your tax invoice / bill download link:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('store_custom_order', 'Custom Order Specs', 'store', 'Collect custom measurements, colors, or engraving text', 'free', {
    defaultConfig: { question: 'Share your custom design / size / color specifications:', saveAs: 'Custom Specs', afterReply: 'Custom specs saved! We will confirm pricing shortly.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),

  // ---- 7. BOOKINGS & EVENTS (16) ----
  defNode('booking', 'Appointment Slot Picker', 'bookings', 'Offer time slots, wait for reply & confirm booking', 'free', {
    icon: Calendar,
    defaultConfig: { serviceName: 'Appointment', slots: '10:00 AM, 12:30 PM, 4:00 PM, 6:30 PM', duration: '30 mins', confirmText: 'Reply with your preferred time slot to confirm.', bookedReply: 'Booked! Your slot ({answer}) is confirmed.' },
    fields: ['serviceName', 'slots', 'confirmText']
  }),
  defNode('book_reschedule', 'Reschedule Appointment', 'bookings', 'Collect new preferred date/time to move a booking', 'free', {
    defaultConfig: { question: 'No problem! Reply with your new preferred date & time:', saveAs: 'Reschedule Request', afterReply: 'Reschedule noted for {answer}. We will confirm shortly!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('book_cancel', 'Cancel Booking', 'bookings', 'Process cancellation cleanly & tag CRM', 'free', {
    defaultConfig: { tag: 'Cancelled', text: 'Your booking has been cancelled. Reply BOOK anytime when you want to reschedule.' },
    fields: ['tag', 'text']
  }),
  defNode('book_reminder_24h', '24-Hour Reminder', 'bookings', 'Friendly reminder sent a day before appointment', 'pro', {
    defaultConfig: { text: 'Reminder: Your appointment is tomorrow! Reply CONFIRM or RESCHEDULE.' },
    fields: ['text']
  }),
  defNode('book_reminder_1h', '1-Hour Starting Soon', 'bookings', 'Send meeting link / location 1 hour before slot', 'pro', {
    defaultConfig: { text: 'Starting in 1 hour! Join or navigate here:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('book_waitlist', 'Join Slot Waitlist', 'bookings', 'Add customer to priority cancellation waitlist', 'free', {
    defaultConfig: { tag: 'Waitlist', text: 'You are on our priority waitlist! We will ping you first if a slot opens.' },
    fields: ['tag', 'text']
  }),
  defNode('book_staff_picker', 'Choose Specialist / Doctor', 'bookings', 'Ask customer which staff member they prefer', 'free', {
    defaultConfig: { question: 'Which specialist or team member would you like to book with?', saveAs: 'Preferred Staff', afterReply: 'Noted! Checking availability for {answer}.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('book_table_reserve', 'Restaurant Table Reserve', 'bookings', 'Capture party size, date & time for dining', 'free', {
    defaultConfig: { question: 'For table reservation, reply with Number of Guests, Date & Time (e.g. 4 guests, Tonight 8 PM):', saveAs: 'Table Reservation', afterReply: 'Table request received ({answer})! Confirmation coming shortly.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('book_room_stay', 'Hotel / Room Inquiry', 'bookings', 'Collect check-in, check-out dates & guests', 'free', {
    defaultConfig: { question: 'Share your Check-in date, Check-out date, and number of guests:', saveAs: 'Room Booking', afterReply: 'Checking room availability for {answer}!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('book_event_rsvp', 'Event RSVP Confirmation', 'bookings', 'Confirm attendance & headcount for events', 'free', {
    defaultConfig: { question: 'Are you attending? Reply YES + number of guests (e.g. YES 2):', saveAs: 'Event RSVP', afterReply: 'RSVP confirmed ({answer})! See you there!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('book_event_ticket', 'Send Event Pass / Ticket', 'bookings', 'Deliver digital event ticket & venue map', 'free', {
    defaultConfig: { text: '🎟️ Here is your Event Pass & Venue details:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('book_checkin', 'Self Check-In Confirm', 'bookings', 'Let guests check in via WhatsApp on arrival', 'free', {
    defaultConfig: { tag: 'Checked-In', text: 'Welcome {name}! You are checked in. Please proceed to reception.' },
    fields: ['tag', 'text']
  }),
  defNode('book_noshow_followup', 'No-Show Rebook Prompt', 'bookings', 'Politely offer to rebook missed appointments', 'pro', {
    defaultConfig: { text: 'We missed you today, {name}! Reply REBOOK to pick a fresh slot anytime.' },
    fields: ['text']
  }),
  defNode('book_calendly_link', 'Send Calendly / Cal.com Link', 'bookings', 'Share live calendar booking URL', 'free', {
    defaultConfig: { text: 'Pick any open slot directly on our live calendar:', url: 'https://cal.com/' },
    fields: ['text', 'url']
  }),
  defNode('book_zoom_meet', 'Send Zoom / Google Meet Link', 'bookings', 'Deliver video call link & agenda', 'free', {
    defaultConfig: { text: 'Here is your video consultation link:', url: 'https://meet.google.com/' },
    fields: ['text', 'url']
  }),
  defNode('book_deposit_prompt', 'Booking Advance Deposit', 'bookings', 'Collect small booking advance to confirm slot', 'pro', {
    defaultConfig: { amount: '₹199', upiId: 'yourbusiness@upi', note: 'Pay advance deposit to lock your booking slot.' },
    fields: ['amount', 'upiId', 'note']
  }),

  // ---- 8. MARKETING & CAMPAIGNS (14) ----
  defNode('mkt_drip_step', 'Drip Campaign Message', 'marketing', 'Send scheduled educational or nurture message', 'pro', {
    defaultConfig: { text: 'Tip #1 from our team: Here is how to get the best results...' },
    fields: ['text']
  }),
  defNode('mkt_welcome_series', 'Welcome Onboarding Series', 'marketing', 'Introduce your brand & top links to new leads', 'free', {
    defaultConfig: { text: 'Welcome aboard, {name}! Here is everything you need to get started:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('mkt_lead_magnet', 'Deliver Lead Magnet PDF', 'marketing', 'Send free ebook, checklist, or template link', 'free', {
    defaultConfig: { text: '🎁 Here is your free guide download link:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('mkt_referral', 'Referral Program Invite', 'marketing', 'Share refer-a-friend reward offer', 'pro', {
    defaultConfig: { text: 'Invite a friend and both of you get ₹200 OFF! Share this link:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('mkt_contest_entry', 'Giveaway / Contest Entry', 'marketing', 'Capture entry details & tag contest participants', 'free', {
    defaultConfig: { tag: 'Contest', text: 'You are entered into our giveaway! Winners announced Friday.' },
    fields: ['tag', 'text']
  }),
  defNode('mkt_webinar_invite', 'Webinar / Live Event Invite', 'marketing', 'Register attendees & share live session link', 'free', {
    defaultConfig: { tag: 'Webinar', text: 'You are registered for our live workshop! Join link:', url: 'https://' },
    fields: ['tag', 'text', 'url']
  }),
  defNode('mkt_newsletter', 'Newsletter Signup', 'marketing', 'Collect email for weekly newsletter updates', 'free', {
    defaultConfig: { question: 'Reply with your email to join our weekly tips newsletter:', saveAs: 'Newsletter Email', afterReply: 'Subscribed {answer}!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('mkt_reengage', 'Win-Back / Re-Engagement', 'marketing', 'Bring inactive customers back with a special offer', 'pro', {
    defaultConfig: { text: 'Long time no see, {name}! Come back with 15% OFF using code COMEBACK15.' },
    fields: ['text']
  }),
  defNode('mkt_seasonal', 'Festival / Seasonal Greeting', 'marketing', 'Send festive wishes + seasonal sale banner', 'free', {
    defaultConfig: { text: 'Warm festive wishes to you and your family, {name}! Enjoy our festive offer:' },
    fields: ['text']
  }),
  defNode('mkt_vip_early', 'VIP Early Access Drop', 'marketing', 'Give VIP list early access to new launches', 'pro', {
    defaultConfig: { text: '🌟 VIP Early Access is open! Shop the new drop before everyone else:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('mkt_launch_waitlist', 'Product Launch Waitlist', 'marketing', 'Collect interest before a new product drops', 'free', {
    defaultConfig: { tag: 'Launch Waitlist', text: 'You are on the VIP Launch Waitlist! We will notify you first.' },
    fields: ['tag', 'text']
  }),
  defNode('mkt_countdown', 'Offer Expiry Reminder', 'marketing', 'Urgency reminder before promo code expires', 'pro', {
    defaultConfig: { text: '⏰ Last 3 hours to claim your discount before midnight!' },
    fields: ['text']
  }),
  defNode('mkt_demo_video', 'Case Study / Proof Card', 'marketing', 'Share customer success story & results link', 'free', {
    defaultConfig: { text: 'See how teams like yours grew 3x with us:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('mkt_affiliate_join', 'Affiliate / Partner Signup', 'marketing', 'Onboard creators & affiliates via WhatsApp', 'pro', {
    defaultConfig: { question: 'Want to partner with us? Share your website or social handle:', saveAs: 'Partner Profile', afterReply: 'Partner application received ({answer})!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),

  // ---- 9. LOGIC, FLOW & DATA (18) ----
  defNode('condition', 'Keyword Switch (True/False)', 'logic', 'Branch True / False based on words in message', 'free', {
    icon: GitBranch,
    defaultConfig: { rule: 'contains', value: 'yes' }
  }),
  defNode('hours_check', 'Business Hours Check', 'logic', 'Branch Open vs Closed automatically by time of day', 'free', {
    icon: Clock4,
    defaultConfig: { openHour: 9, closeHour: 20 }
  }),
  defNode('delay', 'Wait / Delay', 'logic', 'Pause seconds or minutes before next node', 'free', {
    icon: Clock,
    defaultConfig: { amount: 5, unit: 'seconds' }
  }),
  defNode('jump_menu', 'Loop Back to Menu', 'logic', 'Return customer back to start or another node', 'free', {
    icon: CornerUpLeft,
    defaultConfig: { targetNodeId: '' }
  }),
  defNode('logic_day_check', 'Weekday vs Weekend Check', 'logic', 'Route messages differently on weekends', 'free', {
    defaultConfig: { text: 'Weekend hours note: We reply Mon–Sat 10 AM – 7 PM.' },
    fields: ['text']
  }),
  defNode('logic_tag_filter', 'Check CRM Tag Filter', 'logic', 'Only run step for contacts with a specific tag', 'pro', {
    defaultConfig: { tag: 'VIP' },
    fields: ['tag']
  }),
  defNode('logic_new_vs_return', 'New vs Returning Check', 'logic', 'Greet first-time visitors differently from repeat clients', 'free', {
    defaultConfig: { text: 'Welcome! Looks like it is your first time messaging us.' },
    fields: ['text']
  }),
  defNode('logic_ab_split', 'A/B Split Test (50/50)', 'logic', 'Test two different messages to optimize replies', 'pro', {
    defaultConfig: { text: 'Variant A message...' },
    fields: ['text']
  }),
  defNode('logic_set_var', 'Set Flow Variable', 'logic', 'Store a reusable value for downstream nodes', 'free', {
    defaultConfig: { field: 'plan_type', status: 'Standard' },
    fields: ['field', 'status']
  }),
  defNode('logic_cooldown', 'Anti-Spam Cooldown Guard', 'logic', 'Prevent duplicate triggers for the same user', 'free', {
    defaultConfig: { amount: 30, unit: 'seconds' },
    fields: ['amount', 'unit']
  }),
  defNode('logic_regex_match', 'Regex Pattern Match', 'logic', 'Match order IDs, emails, or custom patterns', 'pro', {
    defaultConfig: { rule: 'contains', value: '#' },
    fields: ['value']
  }),
  defNode('logic_wait_until', 'Wait Until Working Hours', 'logic', 'Hold non-urgent replies until morning open time', 'pro', {
    defaultConfig: { amount: 60, unit: 'seconds' },
    fields: ['amount', 'unit']
  }),
  defNode('logic_subflow', 'Trigger Another Flow', 'logic', 'Chain into a reusable modular sub-workflow', 'pro', {
    defaultConfig: { text: '' },
    fields: ['text']
  }),
  defNode('logic_math_calc', 'Price / Estimate Calculator', 'logic', 'Calculate quick quote totals or discounts', 'pro', {
    defaultConfig: { text: 'Estimated total calculated based on your selection.' },
    fields: ['text']
  }),
  defNode('logic_text_format', 'Format & Clean Text', 'logic', 'Normalize customer input (trim, uppercase, phone)', 'free', {
    defaultConfig: { field: 'Formatted Input', status: 'Clean' },
    fields: ['field', 'status']
  }),
  defNode('logic_lang_detect', 'Language Router', 'logic', 'Detect English, Hindi, Malayalam & route replies', 'pro', {
    defaultConfig: { text: 'Choose language: 1. English · 2. Hindi · 3. Malayalam' },
    fields: ['text']
  }),
  defNode('logic_multi_router', 'Multi-Keyword Router', 'logic', 'Match multiple intent words in one step', 'free', {
    defaultConfig: { rule: 'contains', value: 'price' },
    fields: ['value']
  }),
  defNode('logic_stop_flow', 'End / Stop Workflow', 'logic', 'Cleanly end the active session & clear state', 'free', {
    defaultConfig: { text: '' },
    fields: ['text']
  }),

  // ---- 10. PAYMENTS & BILLING (12) ----
  defNode('payment', 'Payment / UPI / Link', 'payments', 'Send amount, UPI ID or checkout payment link', 'free', {
    icon: CreditCard,
    defaultConfig: { amount: '₹499', upiId: '', note: 'Share a payment screenshot once done to confirm immediately.' }
  }),
  defNode('pay_razorpay', 'Razorpay Auto-Pay Link', 'payments', 'Auto-create Razorpay payment link + instant WhatsApp order confirm (no screenshot needed)', 'free', {
    defaultConfig: {
      amount: '499',
      description: 'Order Payment',
      text: 'Complete your payment securely using the link below:',
      confirmMessage: 'Payment Received! ✅\n\n*Order ID:* {{order_id}}\n*Amount Paid:* ₹{{amount}}\n*Business:* {{business_name}}\n*Payment ID:* {{payment_id}}\n\nThank you! Your order is confirmed — no screenshot needed.',
      sheetTab: ''
    },
    fields: ['amount', 'description', 'text', 'confirmMessage', 'sheetTab']
  }),
  defNode('pay_stripe', 'Stripe Checkout Link', 'payments', 'Send international Stripe payment link', 'pro', {
    defaultConfig: { text: 'Pay securely with Card / Apple Pay via Stripe:', url: 'https://buy.stripe.com/' },
    fields: ['text', 'url']
  }),
  defNode('pay_cashfree', 'Cashfree Payment Link', 'payments', 'Send Cashfree UPI/NetBanking checkout link', 'pro', {
    defaultConfig: { text: 'Complete your payment via Cashfree:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('pay_paypal', 'PayPal.me Invoice Link', 'payments', 'Collect international USD/EUR payments via PayPal', 'free', {
    defaultConfig: { text: 'Pay via PayPal here:', url: 'https://paypal.me/' },
    fields: ['text', 'url']
  }),
  defNode('pay_receipt', 'Send Payment Receipt', 'payments', 'Confirm payment received with receipt summary', 'free', {
    defaultConfig: { tag: 'Paid', text: '✅ Payment received! Thank you, {name}. Your order/plan is now active.' },
    fields: ['tag', 'text']
  }),
  defNode('pay_reminder', 'Payment Due Reminder', 'payments', 'Polite reminder for pending invoice or fee', 'free', {
    defaultConfig: { text: 'Friendly reminder: Your invoice payment is due soon. Pay quickly here:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('pay_overdue', 'Overdue Invoice Notice', 'payments', 'Automated follow-up for overdue balance', 'pro', {
    defaultConfig: { tag: 'Overdue', text: 'Notice: Your invoice is past due. Please settle to avoid service interruption:', url: 'https://' },
    fields: ['tag', 'text', 'url']
  }),
  defNode('pay_quote', 'Send Price Quote / Estimate', 'payments', 'Share itemized service estimate & validity', 'free', {
    defaultConfig: { text: 'Here is your custom price estimate:\n• Service: ₹2,999\n• Validity: 7 days\nReply APPROVE to proceed!' },
    fields: ['text']
  }),
  defNode('pay_subscription', 'Subscription Renewal Alert', 'payments', 'Remind members before monthly plan renewal', 'pro', {
    defaultConfig: { text: 'Your subscription renews in 3 days. Reply MANAGE to update or upgrade.' },
    fields: ['text']
  }),
  defNode('pay_emi_info', 'EMI / Installment Info', 'payments', 'Share monthly EMI plan options for high-ticket items', 'free', {
    defaultConfig: { text: 'Easy 3 & 6 month no-cost EMI available! Reply EMI to check eligibility.' },
    fields: ['text']
  }),
  defNode('pay_bank_transfer', 'Send Bank / NEFT Details', 'payments', 'Share account number, IFSC & UPI for B2B transfers', 'free', {
    defaultConfig: { text: 'Bank Transfer Details:\nAccount Name: Your Business\nIFSC: XXXX0000\nShare UTR once paid!' },
    fields: ['text']
  }),

  // ---- 11. GOOGLE WORKSPACE (8) ----
  defNode('save_sheet', 'Log to Google Sheet', 'google', 'Append a row to your connected Google Sheet', 'free', {
    icon: FileSpreadsheet,
    defaultConfig: { field: 'Customer Inquiry', status: 'Logged' }
  }),
  defNode('google_sheet_lookup', 'Lookup Google Sheet Row', 'google', 'Read pricing, stock, or order status from Sheet', 'pro', {
    defaultConfig: { field: 'Lookup Key', status: 'Active' },
    fields: ['field', 'status']
  }),
  defNode('google_sheet_update', 'Update Google Sheet Row', 'google', 'Update status column in your synced Google Sheet', 'pro', {
    defaultConfig: { field: 'Row Status', status: 'Updated' },
    fields: ['field', 'status']
  }),
  defNode('google_calendar_link', 'Send Google Calendar Event', 'google', 'Share calendar booking or Add-to-Calendar link', 'free', {
    defaultConfig: { text: 'Add our session to your Google Calendar:', url: 'https://calendar.google.com/' },
    fields: ['text', 'url']
  }),
  defNode('google_drive_file', 'Send Google Drive Document', 'google', 'Deliver catalog, contract, or deck from Google Drive', 'free', {
    defaultConfig: { text: 'Open or download the document here:', url: 'https://drive.google.com/' },
    fields: ['text', 'url']
  }),
  defNode('google_form_link', 'Send Google Form', 'google', 'Send detailed intake or survey Google Form link', 'free', {
    defaultConfig: { text: 'Please fill out this quick 1-minute form:', url: 'https://docs.google.com/forms/' },
    fields: ['text', 'url']
  }),
  defNode('google_review_link', 'Request Google Maps Review', 'google', 'Boost local SEO by asking happy clients for a 5-star review', 'free', {
    defaultConfig: { text: 'Loved our service? Leave us a quick Google review — it means a lot! ⭐⭐⭐⭐⭐', url: 'https://g.page/r/' },
    fields: ['text', 'url']
  }),
  defNode('google_gmail_alert', 'Send Gmail Team Alert', 'google', 'Forward lead/ticket details to your Gmail inbox', 'pro', {
    defaultConfig: { alertText: 'Email alert triggered for new WhatsApp lead.' },
    fields: ['alertText']
  }),

  // ---- 12. APPS, CRMs & WEBHOOKS (18) ----
  defNode('webhook', 'HTTP POST Webhook', 'integrations', 'POST customer message & data to any URL / API', 'free', {
    icon: Webhook,
    defaultConfig: { url: 'https://' }
  }),
  defNode('http_get_fetch', 'HTTP GET API Request', 'integrations', 'Fetch live data from your backend endpoint', 'pro', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),
  defNode('sync_shopify', 'Shopify Order & Customer Sync', 'integrations', 'Push WhatsApp leads & orders to Shopify webhook', 'pro', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),
  defNode('sync_woocommerce', 'WooCommerce Webhook Sync', 'integrations', 'Sync WhatsApp store inquiries to WooCommerce', 'pro', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),
  defNode('sync_hubspot', 'HubSpot CRM Contact Sync', 'integrations', 'Create/update HubSpot contact & timeline via webhook', 'pro', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),
  defNode('sync_salesforce', 'Salesforce Lead Sync', 'integrations', 'Push qualified WhatsApp leads to Salesforce', 'pro', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),
  defNode('sync_zoho', 'Zoho CRM Lead Sync', 'integrations', 'Send leads & tickets straight into Zoho CRM', 'pro', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),
  defNode('sync_pipedrive', 'Pipedrive Deal Sync', 'integrations', 'Create new Pipedrive deals from WhatsApp chats', 'pro', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),
  defNode('sync_notion', 'Notion Database Row', 'integrations', 'Log tickets, leads, or notes into Notion via hook', 'pro', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),
  defNode('sync_airtable', 'Airtable Record Sync', 'integrations', 'Push structured bot answers to Airtable base', 'pro', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),
  defNode('sync_slack', 'Slack Channel Alert', 'integrations', 'Post instant notification into a Slack channel', 'free', {
    defaultConfig: { url: 'https://hooks.slack.com/services/' },
    fields: ['url']
  }),
  defNode('sync_discord', 'Discord Webhook Alert', 'integrations', 'Send new lead/ticket embed to Discord server', 'free', {
    defaultConfig: { url: 'https://discord.com/api/webhooks/' },
    fields: ['url']
  }),
  defNode('sync_zapier', 'Trigger Zapier Zap', 'integrations', 'Send payload to Zapier Catch Hook (7,000+ apps)', 'free', {
    defaultConfig: { url: 'https://hooks.zapier.com/hooks/catch/' },
    fields: ['url']
  }),
  defNode('sync_make', 'Trigger Make.com Scenario', 'integrations', 'Send payload to Make (Integromat) custom webhook', 'free', {
    defaultConfig: { url: 'https://hook.eu1.make.com/' },
    fields: ['url']
  }),
  defNode('sync_n8n_external', 'Trigger External n8n Flow', 'integrations', 'Bridge Whape directly into your self-hosted n8n webhook', 'free', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),
  defNode('sync_telegram_fwd', 'Forward Alert to Telegram', 'integrations', 'Forward WhatsApp VIP lead to your Telegram Bot', 'free', {
    defaultConfig: { alertText: 'Forwarded WhatsApp inquiry to Telegram team.' },
    fields: ['alertText']
  }),
  defNode('sync_freshdesk', 'Freshdesk / Zendesk Ticket Hook', 'integrations', 'Push WhatsApp support tickets to Freshdesk/Zendesk', 'pro', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),
  defNode('sync_jira_linear', 'Jira / Linear Issue Hook', 'integrations', 'Create engineering bug ticket from WhatsApp chat', 'pro', {
    defaultConfig: { url: 'https://' },
    fields: ['url']
  }),

  // ---- 13. INDUSTRY PLAYBOOKS (14) ----
  defNode('ind_real_estate_card', 'Real Estate Property Card', 'industry', 'Share BHK, price, floor plan PDF & site visit CTA', 'free', {
    defaultConfig: { text: '🏡 Featured 3BHK Apartment — ₹85L\nLocation: Prime City Center\nReply VISIT to schedule a tour!' },
    fields: ['text']
  }),
  defNode('ind_site_visit', 'Property Site Visit Intake', 'industry', 'Collect preferred visit date & budget for brokers', 'free', {
    defaultConfig: { question: 'When would you like to visit the property? Share date & time:', saveAs: 'Site Visit', afterReply: 'Site visit requested for {answer}!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ind_clinic_appt', 'Clinic / Doctor Appointment', 'industry', 'Collect patient name, symptoms & preferred doctor', 'free', {
    defaultConfig: { question: 'Please share Patient Name, Age, and preferred slot:', saveAs: 'Clinic Appointment', afterReply: 'Appointment request noted ({answer}). Clinic will confirm shortly.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ind_lab_report', 'Lab Report Ready Alert', 'industry', 'Notify patient their test report PDF is ready', 'free', {
    defaultConfig: { text: 'Your diagnostic lab report is ready! Download securely here:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('ind_school_fee', 'School / Coaching Fee Alert', 'industry', 'Send tuition fee due date & payment portal link', 'free', {
    defaultConfig: { text: 'Fee Reminder: Term fee is due this week. Pay online here:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('ind_course_enroll', 'Course / Batch Enrollment', 'industry', 'Capture student interest & share syllabus PDF', 'free', {
    defaultConfig: { question: 'Which course or batch are you interested in? Reply with the course name:', saveAs: 'Course Interest', afterReply: 'Great choice ({answer})! Our counselor will send the syllabus.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ind_restaurant_menu', 'Restaurant Digital Menu', 'industry', 'Send digital menu PDF/link & today’s specials', 'free', {
    defaultConfig: { text: '🍽️ Today’s Specials & Full Menu:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('ind_food_delivery', 'Food Order & Delivery ETA', 'industry', 'Send kitchen prep status & delivery ETA update', 'free', {
    defaultConfig: { text: '🛵 Your food order is freshly packed and out for delivery! ETA: 20 mins.' },
    fields: ['text']
  }),
  defNode('ind_gym_renewal', 'Gym Membership Renewal', 'industry', 'Remind gym members before plan expiry with offer', 'free', {
    defaultConfig: { text: '💪 Your gym membership expires soon! Renew this week and get 15 days FREE.' },
    fields: ['text']
  }),
  defNode('ind_salon_service', 'Salon / Spa Service Picker', 'industry', 'Ask service choice (Haircut, Facial, Spa) & stylist', 'free', {
    defaultConfig: { question: 'Which salon service would you like to book today?', saveAs: 'Salon Service', afterReply: 'Noted ({answer})! Let us pick a time slot next.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ind_auto_service', 'Car / Bike Service Reminder', 'industry', 'Schedule periodic vehicle servicing & pickup', 'free', {
    defaultConfig: { question: 'Your vehicle service is due! Reply with your car/bike model & preferred date:', saveAs: 'Vehicle Service', afterReply: 'Service booking noted for {answer}!' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ind_travel_itinerary', 'Travel Package & Itinerary', 'industry', 'Share holiday package brochure, price & dates', 'free', {
    defaultConfig: { text: '✈️ Explore our curated travel itinerary & package rates:', url: 'https://' },
    fields: ['text', 'url']
  }),
  defNode('ind_recruitment_hr', 'HR Job Application Intake', 'industry', 'Collect candidate role, experience & resume link', 'free', {
    defaultConfig: { question: 'Applying for a role? Reply with Position, Years of Experience & Resume link:', saveAs: 'Candidate Profile', afterReply: 'Application received! Our HR team will review.' },
    fields: ['question', 'saveAs', 'afterReply']
  }),
  defNode('ind_saas_onboarding', 'SaaS Trial Onboarding', 'industry', 'Guide new SaaS signups with quickstart & docs link', 'free', {
    defaultConfig: { text: 'Welcome to your free trial, {name}! Start in 2 minutes:', url: 'https://' },
    fields: ['text', 'url']
  }),

  // ---- 14. AI AGENTS & INTELLIGENCE (16 — PRO PLAN) ----
  defNode('ai_reply', 'AI Smart Reply', 'ai', 'Describe what AI should reply using FAQs & Catalog', 'pro', {
    icon: Bot,
    defaultConfig: { prompt: 'Understand the customer message and reply politely in 1–2 short lines using our business FAQs and catalog.' }
  }),
  defNode('ai_extract', 'AI Ticket / Lead Summary', 'ai', 'AI extracts customer intent & replies smartly', 'pro', {
    icon: Sparkles,
    defaultConfig: { fields: 'intent, topic, urgency', prompt: 'Read the customer message, identify their request, and send a concise helpful reply.' }
  }),
  defNode('ai_lead_qualifier', 'AI Lead Qualifier', 'ai', 'AI asks smart qualifying questions & scores lead intent', 'pro', {
    defaultConfig: { prompt: 'Qualify this lead politely by understanding their requirement, timeline, and budget in 1 short question.' },
    fields: ['prompt']
  }),
  defNode('ai_ticket_triage', 'AI Support Triage Agent', 'ai', 'Classify support issue, suggest instant fix or escalate', 'pro', {
    defaultConfig: { prompt: 'Identify the support problem, give a clear step-by-step fix if known, or promise human escalation.' },
    fields: ['prompt']
  }),
  defNode('ai_catalog_shopper', 'AI Personal Shopper', 'ai', 'Recommend the best product from your CRM Catalog', 'pro', {
    defaultConfig: { prompt: 'Recommend the best matching item from our CRM product catalog with exact price and a friendly CTA.' },
    fields: ['prompt']
  }),
  defNode('ai_translator', 'AI Multilingual Translator', 'ai', 'Reply natively in Malayalam, Hindi, Hinglish, Tamil, Arabic, etc.', 'pro', {
    defaultConfig: { prompt: 'Detect the customer’s exact language (including Manglish/Hinglish) and reply naturally in that same language.' },
    fields: ['prompt']
  }),
  defNode('ai_sentiment', 'AI Sentiment & Mood Guard', 'ai', 'Detect frustrated/angry messages & calm customer down', 'pro', {
    defaultConfig: { prompt: 'Detect customer sentiment. If frustrated, apologize sincerely and assure priority human follow-up.' },
    fields: ['prompt']
  }),
  defNode('ai_objection_handler', 'AI Sales Objection Handler', 'ai', 'Handle price/trust questions politely to close deals', 'pro', {
    defaultConfig: { prompt: 'Address the customer’s price or feature concern empathetically and highlight key value without being pushy.' },
    fields: ['prompt']
  }),
  defNode('ai_faq_rag', 'AI Knowledge Base Q&A', 'ai', 'Strict FAQ-grounded answers (never invents policies)', 'pro', {
    defaultConfig: { prompt: 'Answer strictly using our business FAQs and policies. If unknown, politely offer to connect a human.' },
    fields: ['prompt']
  }),
  defNode('ai_booking_helper', 'AI Appointment Concierge', 'ai', 'Negotiate dates/times naturally and confirm slots', 'pro', {
    defaultConfig: { prompt: 'Help the customer choose a convenient appointment day and time in 1-2 friendly sentences.' },
    fields: ['prompt']
  }),
  defNode('ai_order_assistant', 'AI Order Parser & Confirm', 'ai', 'Extract item names, sizes & quantities from free text', 'pro', {
    defaultConfig: { prompt: 'Extract the items, sizes, and quantities mentioned by the customer and confirm the summary clearly.' },
    fields: ['prompt']
  }),
  defNode('ai_followup_writer', 'AI Personalized Follow-Up', 'ai', 'Craft a tailored follow-up based on past chat history', 'pro', {
    defaultConfig: { prompt: 'Write a warm, concise follow-up referencing the customer’s previous question.' },
    fields: ['prompt']
  }),
  defNode('ai_spam_filter', 'AI Spam & Abuse Filter', 'ai', 'Ignore spam/bot messages cleanly without wasting replies', 'pro', {
    defaultConfig: { prompt: 'If message looks like spam, reply politely that this is a business support line; otherwise assist normally.' },
    fields: ['prompt']
  }),
  defNode('ai_tone_brand', 'AI Brand Voice Stylist', 'ai', 'Match luxury, playful, or formal corporate tone', 'pro', {
    defaultConfig: { prompt: 'Reply in a warm, premium concierge brand voice in under 2 sentences.' },
    fields: ['prompt']
  }),
  defNode('ai_upsell_advisor', 'AI Smart Upsell Advisor', 'ai', 'Suggest relevant add-ons based on what user asked', 'pro', {
    defaultConfig: { prompt: 'Answer their question and gently suggest one complementary product or upgrade.' },
    fields: ['prompt']
  }),
  defNode('ai_custom_agent', 'AI Custom Persona Agent', 'ai', 'Fully custom AI persona with your own rules & prompt', 'pro', {
    defaultConfig: { prompt: 'Describe your custom AI agent role and exact behavior here...' },
    fields: ['prompt']
  })
];

export const BLOCK_LIBRARY = CORE_NODES;
export const BLOCK_MAP = Object.fromEntries(BLOCK_LIBRARY.map((b) => [b.type, b]));

export function cloneConfig(cfg) {
  return JSON.parse(JSON.stringify(cfg || {}));
}

export function createStepFromType(type, pos = { x: 420, y: 120 }) {
  const def = BLOCK_MAP[type] || BLOCK_MAP.reply;
  const config = cloneConfig(def.defaultConfig);
  if ((type === 'list_menu' || type === 'meta_buttons') && Array.isArray(config.items)) {
    config.items = config.items.map((it) => ({ ...it, id: makeOptId() }));
  }
  return {
    id: makeStepId(),
    type: def.type,
    title: def.label,
    pos,
    config
  };
}

export function findFreeNodePos(desiredX, desiredY, existingSteps, triggerPos) {
  let x = Math.round(desiredX / 8) * 8;
  let y = Math.max(16, Math.round(desiredY / 8) * 8);
  const occupied = [
    ...(triggerPos ? [triggerPos] : []),
    ...(existingSteps || []).map((s) => s.pos).filter(Boolean)
  ];
  for (let tries = 0; tries < 18; tries++) {
    const collides = occupied.some(
      (p) => Math.abs(p.x - x) < 220 && Math.abs(p.y - y) < 120
    );
    if (!collides) break;
    y += 148;
  }
  return { x, y };
}

export function summarizeStep(step, products) {
  const c = step.config || {};
  switch (step.type) {
    case 'list_menu': {
      const count = (c.items || []).length;
      return `${count} numbered options (1–${count || 1}) · Picks up reply`;
    }
    case 'meta_buttons': {
      const count = (c.items || []).length;
      return `${count} clickable Meta buttons · Tap to branch`;
    }
    case 'meta_cta':
      return `${c.buttonLabel || 'Open Link'} · ${c.url || 'Set URL'}`;
    case 'meta_template':
      return `Template: ${c.templateName || 'hello_world'} (${c.templateLang || 'en_US'})`;
    case 'ai_reply':
    case 'ai_extract':
      return c.prompt || 'Describe what AI should reply here...';
    case 'media':
      return c.mediaUrl ? `${(c.mediaType || 'Media').toUpperCase()} · ${c.caption || c.mediaUrl}` : 'Set image / video / PDF URL';
    case 'link_card':
      return c.url && c.url !== 'https://' ? `${c.title || 'Link'} · ${c.url}` : 'Set link title & URL';
    case 'location':
      return c.placeName || c.address || 'Set address & Maps link';
    case 'contact_card':
      return `${c.contactName || 'Contact'} · ${c.contactPhone || c.contactEmail || 'Details'}`;
    case 'create_ticket':
      return `Ticket #${(c.prefix || 'TKT').toUpperCase()}-xxxx · ${c.category || 'Support'} (${c.priority || 'Normal'})`;
    case 'handover':
      return c.message || 'Pause bot & hand over to human agent';
    case 'order_confirm':
      return `Summary #${(c.prefix || 'ORD').toUpperCase()}-xxxx`;
    case 'coupon':
      return `${c.code || 'CODE'} · ${c.discount || 'Offer'}`;
    case 'hours_check':
      return `Open ${c.openHour ?? 9}:00 – ${c.closeHour ?? 20}:00`;
    case 'save_sheet':
      return `Append "${c.field || 'Entry'}" to Google Sheet`;
    case 'webhook':
      return c.url && c.url !== 'https://' ? `POST ${c.url}` : 'Set webhook URL';
    case 'feedback':
      return c.question || 'Ask 1–5 star rating';
    case 'jump_menu':
      return c.targetNodeId ? 'Jump back to selected node' : 'Loop back to start menu';
    case 'question':
      return c.question || 'Ask customer a question';
    case 'reply':
      return c.text || 'Write WhatsApp reply...';
    case 'payment':
      return `${c.amount || 'Amount'} ${c.upiId ? `· ${c.upiId}` : '· UPI / Link'}`;
    case 'send_catalog': {
      const list = (products || []).filter((p) => c.inStockOnly === 'false' || p.inStock !== false);
      return list.length > 0 ? `All ${list.length} catalog product${list.length === 1 ? '' : 's'} (1-2-3-4 list)` : 'Sends all CRM catalog products';
    }
    case 'product': {
      if (c.productId === '__ALL__') {
        const list = (products || []).filter((p) => p.inStock !== false);
        return `All ${list.length} in-stock catalog products`;
      }
      const prod = (products || []).find((p) => p.id === c.productId);
      return prod ? `${prod.name} (${prod.price})` : 'Pick a catalog product';
    }
    case 'delay':
      return `Wait ${c.amount || 5} ${c.unit || 'seconds'}`;
    case 'condition':
      return `If message ${c.rule || 'contains'} "${c.value || '...'}"`;
    case 'tag':
      return `Apply CRM tag: ${c.tag || 'Lead'}`;
    case 'notify_team':
      return c.memberName ? `Alert ${c.memberName}` : 'Alert active team on WhatsApp';
    default:
      return c.prompt || c.question || c.text || c.message || c.confirmText || (c.tag ? `Tag: ${c.tag}` : '') || (c.url && c.url !== 'https://' ? c.url : '') || BLOCK_MAP[step.type]?.shortDesc || step.title;
  }
}

export const STARTER_BLUEPRINTS = [
  {
    id: 'general_menu',
    title: '1-2-3-4 Universal Menu Bot',
    badge: 'FREE',
    desc: 'Works for any business or platform — numbered menu with visual branches.',
    plan: 'free'
  },
  {
    id: 'meta_buttons_bot',
    title: 'Meta Interactive Buttons Bot',
    badge: 'META API',
    desc: 'Uses official clickable WhatsApp Reply Buttons (1–3) + CTA URL.',
    plan: 'free'
  },
  {
    id: 'ticket_desk',
    title: 'Support Ticket Desk Bot',
    badge: 'FREE',
    desc: 'Asks issue details, creates a #TKT ticket, logs to Sheet & alerts support.',
    plan: 'free'
  },
  {
    id: 'store_order',
    title: 'Store & Catalog Order Bot',
    badge: 'FREE',
    desc: 'Menu for Prices, Catalog Product, Order Summary & UPI Payment link.',
    plan: 'free'
  },
  {
    id: 'hours_router',
    title: 'Business Hours + Handover Bot',
    badge: 'FREE',
    desc: 'Checks open/closed hours automatically — connects live or takes a message.',
    plan: 'free'
  },
  {
    id: 'ai_bot',
    title: 'AI Smart Assistant Bot',
    badge: 'PRO',
    desc: 'Describe what your AI bot should do and reply automatically 24/7.',
    plan: 'pro'
  }
];

export function buildStarterDraft(templateId = 'blank') {
  if (templateId === 'meta_buttons_bot') {
    const btnId = makeStepId();
    const r1 = makeStepId();
    const r2 = makeStepId();
    const r3 = makeStepId();
    return {
      id: '',
      name: 'Meta Interactive Buttons Bot',
      description: 'Official Meta Verified Cloud API flow with clickable Reply Buttons & CTA URL.',
      triggerType: 'keyword',
      keywords: ['hi', 'hello', 'start', 'menu'],
      matchMode: 'contains',
      triggerPos: { x: 48, y: 160 },
      steps: [
        {
          id: btnId,
          type: 'meta_buttons',
          title: 'Meta Reply Buttons',
          pos: { x: 400, y: 112 },
          config: {
            header: 'Welcome!',
            text: 'Hi {name}! Tap a button below:',
            footer: 'Verified Business',
            items: [
              { id: makeOptId(), label: 'View Pricing', keywords: 'price', reply: '' },
              { id: makeOptId(), label: 'Raise Ticket', keywords: 'ticket', reply: '' },
              { id: makeOptId(), label: 'Talk to Team', keywords: 'human', reply: '' }
            ]
          }
        },
        {
          id: r1,
          type: 'meta_cta',
          title: '1 · Pricing CTA Link',
          pos: { x: 776, y: 24 },
          config: { header: 'Plans', text: 'Explore our transparent plans online:', buttonLabel: 'View Plans', url: 'https://whape.5araang.in/#pricing' }
        },
        {
          id: r2,
          type: 'create_ticket',
          title: '2 · Create Ticket',
          pos: { x: 776, y: 168 },
          config: { prefix: 'TKT', category: 'Support', priority: 'Normal', alertTeam: 'true', confirmText: 'Ticket *{ticket_id}* created! Our team will assist shortly.' }
        },
        {
          id: r3,
          type: 'handover',
          title: '3 · Live Human',
          pos: { x: 776, y: 312 },
          config: { message: 'Connecting you to a live team member right now!' }
        }
      ],
      edges: [
        { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: btnId },
        { id: makeEdgeId(), source: btnId, sourceHandle: 'opt-0', target: r1 },
        { id: makeEdgeId(), source: btnId, sourceHandle: 'opt-1', target: r2 },
        { id: makeEdgeId(), source: btnId, sourceHandle: 'opt-2', target: r3 }
      ],
      enabled: true,
      hitCount: 0,
      createdAt: ''
    };
  }

  if (templateId === 'ticket_desk') {
    const menuId = makeStepId();
    const askBug = makeStepId();
    const tktNode = makeStepId();
    const billingReply = makeStepId();
    const humanNode = makeStepId();
    return {
      id: '',
      name: 'Support Ticket Desk Bot',
      description: 'Lets customers open a support ticket (#TKT), ask billing questions, or talk to a human agent.',
      triggerType: 'keyword',
      keywords: ['support', 'help', 'ticket', 'issue', 'hi'],
      matchMode: 'contains',
      triggerPos: { x: 48, y: 176 },
      steps: [
        {
          id: menuId,
          type: 'list_menu',
          title: 'Support Menu',
          pos: { x: 392, y: 120 },
          config: {
            header: 'Hi {name}! How can our support team help?',
            footer: 'Reply 1, 2, or 3',
            invalidReply: 'Please reply 1, 2, or 3.',
            items: [
              { id: makeOptId(), label: 'Raise a Support Ticket', keywords: 'ticket, bug, issue', reply: '' },
              { id: makeOptId(), label: 'Check Status / Billing', keywords: 'status, bill, invoice', reply: '' },
              { id: makeOptId(), label: 'Talk to Live Agent', keywords: 'human, agent', reply: '' }
            ]
          }
        },
        {
          id: askBug,
          type: 'question',
          title: 'Ask Issue Details',
          pos: { x: 760, y: 24 },
          config: { question: 'Please describe your issue in one message so we can open a ticket right away.', saveAs: 'Ticket Issue', options: '', afterReply: '' }
        },
        {
          id: tktNode,
          type: 'create_ticket',
          title: 'Create Ticket #TKT',
          pos: { x: 1120, y: 24 },
          config: { prefix: 'TKT', category: 'Customer Support', priority: 'High', alertTeam: 'true', confirmText: 'Ticket *{ticket_id}* is open! We logged: "{answer}". Our team will update you soon.' }
        },
        {
          id: billingReply,
          type: 'link_card',
          title: 'Billing Portal Link',
          pos: { x: 760, y: 192 },
          config: { title: 'Billing & Ticket Portal', body: 'Check your invoices or ticket status anytime here:', url: 'https://example.com/support' }
        },
        {
          id: humanNode,
          type: 'handover',
          title: 'Transfer to Human',
          pos: { x: 760, y: 344 },
          config: { message: 'Connecting you to a live support agent now. Please stay on this chat!' }
        }
      ],
      edges: [
        { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: menuId },
        { id: makeEdgeId(), source: menuId, sourceHandle: 'opt-0', target: askBug },
        { id: makeEdgeId(), source: askBug, sourceHandle: 'out', target: tktNode },
        { id: makeEdgeId(), source: menuId, sourceHandle: 'opt-1', target: billingReply },
        { id: makeEdgeId(), source: menuId, sourceHandle: 'opt-2', target: humanNode }
      ],
      enabled: true,
      hitCount: 0,
      createdAt: ''
    };
  }

  if (templateId === 'store_order') {
    const menuId = makeStepId();
    const r1 = makeStepId();
    const r2 = makeStepId();
    const r3 = makeStepId();
    const r4 = makeStepId();
    return {
      id: '',
      name: 'Store & Catalog Bot',
      description: 'Shares prices, product details, takes orders, and sends UPI payment links.',
      triggerType: 'keyword',
      keywords: ['hi', 'menu', 'shop', 'price', 'order'],
      matchMode: 'contains',
      triggerPos: { x: 48, y: 176 },
      steps: [
        {
          id: menuId,
          type: 'list_menu',
          title: 'Store Menu (1-2-3-4)',
          pos: { x: 392, y: 112 },
          config: {
            header: 'Welcome to our store, {name}! Reply with a number:',
            footer: 'Reply 1, 2, 3, or 4',
            invalidReply: 'Please reply 1, 2, 3, or 4.',
            items: [
              { id: makeOptId(), label: 'Prices & Offers', keywords: 'price, offer', reply: '' },
              { id: makeOptId(), label: 'Product Catalog', keywords: 'catalog, product', reply: '' },
              { id: makeOptId(), label: 'Order & Payment', keywords: 'order, pay', reply: '' },
              { id: makeOptId(), label: 'Store Address & Contact', keywords: 'address, location', reply: '' }
            ]
          }
        },
        { id: r1, type: 'coupon', title: '1 · Prices & Offer', pos: { x: 768, y: 16 }, config: { code: 'WELCOME10', discount: '10% OFF First Order', note: 'Reply ORDER anytime to claim!' } },
        { id: r2, type: 'product', title: '2 · Catalog Product', pos: { x: 768, y: 152 }, config: { productId: '' } },
        { id: r3, type: 'payment', title: '3 · UPI Checkout', pos: { x: 768, y: 288 }, config: { amount: '₹499', upiId: 'yourstore@upi', note: 'Send screenshot after payment to confirm.' } },
        { id: r4, type: 'location', title: '4 · Store Location', pos: { x: 768, y: 424 }, config: { placeName: 'Main Store', address: 'Open Mon–Sat, 10 AM – 8 PM', mapsUrl: 'https://maps.google.com' } }
      ],
      edges: [
        { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: menuId },
        { id: makeEdgeId(), source: menuId, sourceHandle: 'opt-0', target: r1 },
        { id: makeEdgeId(), source: menuId, sourceHandle: 'opt-1', target: r2 },
        { id: makeEdgeId(), source: menuId, sourceHandle: 'opt-2', target: r3 },
        { id: makeEdgeId(), source: menuId, sourceHandle: 'opt-3', target: r4 }
      ],
      enabled: true,
      hitCount: 0,
      createdAt: ''
    };
  }

  if (templateId === 'hours_router') {
    const hrs = makeStepId();
    const openNode = makeStepId();
    const closedNode = makeStepId();
    return {
      id: '',
      name: 'Business Hours Router',
      description: 'Checks if you are open right now and routes customers automatically.',
      triggerType: 'any',
      keywords: [],
      matchMode: 'contains',
      triggerPos: { x: 56, y: 144 },
      steps: [
        { id: hrs, type: 'hours_check', title: 'Check Open Hours', pos: { x: 400, y: 120 }, config: { openHour: 9, closeHour: 20 } },
        { id: openNode, type: 'reply', title: 'Open Hours Reply', pos: { x: 768, y: 48 }, config: { text: 'Hi {name}! We are open right now. How can we help you?' } },
        { id: closedNode, type: 'question', title: 'After-Hours Capture', pos: { x: 768, y: 216 }, config: { question: 'Thanks for messaging! We are currently closed (9 AM – 8 PM). Leave your message and we will reply first thing tomorrow.', saveAs: 'After Hours Message', options: '', afterReply: 'Got it! We saved your message and will reach out when we open.' } }
      ],
      edges: [
        { id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: hrs },
        { id: makeEdgeId(), source: hrs, sourceHandle: 'true', target: openNode },
        { id: makeEdgeId(), source: hrs, sourceHandle: 'false', target: closedNode }
      ],
      enabled: true,
      hitCount: 0,
      createdAt: ''
    };
  }

  if (templateId === 'ai_bot') {
    const aiId = makeStepId();
    return {
      id: '',
      name: 'AI Smart Bot',
      description: 'Uses AI to understand any customer question and reply naturally.',
      triggerType: 'any',
      keywords: [],
      matchMode: 'contains',
      triggerPos: { x: 64, y: 140 },
      steps: [
        { id: aiId, type: 'ai_reply', title: 'AI Smart Reply', pos: { x: 432, y: 140 }, config: { prompt: 'Reply helpfully in 1-2 short sentences using our business FAQs and product catalog.' } }
      ],
      edges: [{ id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: aiId }],
      enabled: true,
      hitCount: 0,
      createdAt: ''
    };
  }

  const firstId = makeStepId();
  return {
    id: '',
    name: 'New WhatsApp Bot',
    description: 'Universal 1-2-3-4 menu bot — click + on any option to choose from 200+ CRM, ticket, store, Meta button, and AI actions.',
    triggerType: 'keyword',
    keywords: ['hi', 'hello', 'menu'],
    matchMode: 'contains',
    triggerPos: { x: 64, y: 144 },
    steps: [
      {
        id: firstId,
        type: 'list_menu',
        title: '1-2-3-4 List Menu',
        pos: { x: 424, y: 104 },
        config: {
          header: 'Hi {name}! Please reply with a number:',
          footer: 'Reply 1, 2, 3, or 4 to continue.',
          invalidReply: 'Please reply with 1, 2, 3, or 4.',
          items: [
            { id: makeOptId(), label: 'Information & Pricing', keywords: 'info, price, plan', reply: '' },
            { id: makeOptId(), label: 'Products / Services', keywords: 'product, service, catalog', reply: '' },
            { id: makeOptId(), label: 'Raise a Ticket / Request', keywords: 'ticket, order, request', reply: '' },
            { id: makeOptId(), label: 'Talk to Our Team', keywords: 'human, support, agent', reply: '' }
          ]
        }
      }
    ],
    edges: [{ id: makeEdgeId(), source: 'trigger', sourceHandle: 'out', target: firstId }],
    enabled: true,
    hitCount: 0,
    createdAt: ''
  };
}
