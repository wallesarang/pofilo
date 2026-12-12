import React, { useState, useMemo } from 'react';
import { Copy, Check, Search, ShieldCheck, Code2 } from 'lucide-react';

const CATEGORIES = [
  { id: 'all', label: 'All (105)' },
  { id: 'auth', label: 'Login & Codes (21)' },
  { id: 'orders', label: 'Orders & Delivery (21)' },
  { id: 'payments', label: 'Receipts & Billing (21)' },
  { id: 'reminders', label: 'Reminders & Bookings (21)' },
  { id: 'support', label: 'Support & Welcome (21)' }
];

const TEMPLATES = [
  // 1. LOGIN & CODES (21) — avoids spammy "OTP" / "URGENT" trigger words, uses -code- format
  { id: 'a1', cat: 'auth', title: 'Simple Sign-In Code', text: 'Hi {{name}}, your sign-in code is -{{code}}-. It stays active for 5 minutes.' },
  { id: 'a2', cat: 'auth', title: 'Dash-Wrapped Passkey', text: 'Use -{{code}}- to finish signing in to {{app}}. Ignore this if it was not you.' },
  { id: 'a3', cat: 'auth', title: 'Friendly Login Check', text: 'Hey {{name}}, here is your access key for {{app}}: -{{code}}-' },
  { id: 'a4', cat: 'auth', title: 'Quick Account Entry', text: 'Enter -{{code}}- on {{app}} to open your account. Valid for 10 mins.' },
  { id: 'a5', cat: 'auth', title: 'New Device Confirmation', text: 'New sign-in spotted for {{app}}. Enter -{{code}}- to confirm it is you.' },
  { id: 'a6', cat: 'auth', title: 'Password Reset Key', text: 'Hi {{name}}, use -{{code}}- to choose a new password on {{app}}.' },
  { id: 'a7', cat: 'auth', title: 'Email Change Check', text: 'Confirm your updated email on {{app}} with this code: -{{code}}-' },
  { id: 'a8', cat: 'auth', title: 'Phone Number Check', text: 'Thanks for joining {{app}}! Enter -{{code}}- to confirm your number.' },
  { id: 'a9', cat: 'auth', title: 'Two-Step Check', text: 'Your 2-step check key for {{app}} is -{{code}}-. Please keep it private.' },
  { id: 'a10', cat: 'auth', title: 'Checkout Confirmation', text: 'Hi {{name}}, enter -{{code}}- to confirm your order on {{app}}.' },
  { id: 'a11', cat: 'auth', title: 'Workspace Invite Key', text: 'You were invited to {{app}}. Use -{{code}}- to join the workspace.' },
  { id: 'a12', cat: 'auth', title: 'Session Unlock', text: 'Unlock your {{app}} session with -{{code}}-. Expires in 5 minutes.' },
  { id: 'a13', cat: 'auth', title: 'Profile Edit Key', text: 'To save your profile changes on {{app}}, enter -{{code}}-.' },
  { id: 'a14', cat: 'auth', title: 'Withdrawal Check', text: 'Hi {{name}}, confirm your payout request on {{app}} using -{{code}}-.' },
  { id: 'a15', cat: 'auth', title: 'API Key Confirmation', text: 'Enter -{{code}}- to generate a new API key in your {{app}} dashboard.' },
  { id: 'a16', cat: 'auth', title: 'Account Recovery', text: 'Recover access to {{app}} by typing -{{code}}- in the app.' },
  { id: 'a17', cat: 'auth', title: 'Minimalist Code', text: '{{app}} access code: -{{code}}- (valid 5 min)' },
  { id: 'a18', cat: 'auth', title: 'Team Admin Check', text: 'Admin check for {{app}}: enter -{{code}}- to approve this action.' },
  { id: 'a19', cat: 'auth', title: 'Mobile App Sign-In', text: 'Welcome back to {{app}}, {{name}}! Your entry code is -{{code}}-.' },
  { id: 'a20', cat: 'auth', title: 'Portal Access Key', text: 'Hi {{name}}, use passkey -{{code}}- to view your {{app}} portal.' },
  { id: 'a21', cat: 'auth', title: 'Quick Verification', text: 'Almost done on {{app}}! Type -{{code}}- to wrap up.' },

  // 2. ORDERS & DELIVERY (21)
  { id: 'o1', cat: 'orders', title: 'Order Confirmed', text: 'Hi {{name}}, we got your order #{{orderId}}! We will message you once it is packed.' },
  { id: 'o2', cat: 'orders', title: 'Order Packed', text: 'Good news {{name}} — your order #{{orderId}} is packed and ready for pickup.' },
  { id: 'o3', cat: 'orders', title: 'Order Shipped', text: 'Hi {{name}}, order #{{orderId}} has shipped via {{courier}}. Expected by {{date}}.' },
  { id: 'o4', cat: 'orders', title: 'Out for Delivery', text: 'Heads up {{name}}! Order #{{orderId}} is out for delivery today.' },
  { id: 'o5', cat: 'orders', title: 'Order Delivered', text: 'Your order #{{orderId}} was delivered. Hope you love it, {{name}}!' },
  { id: 'o6', cat: 'orders', title: 'Store Pickup Ready', text: 'Hi {{name}}, your order #{{orderId}} is ready for pickup at {{store}}.' },
  { id: 'o7', cat: 'orders', title: 'Delivery Delay Note', text: 'Hi {{name}}, order #{{orderId}} is running slightly behind. New ETA: {{date}}.' },
  { id: 'o8', cat: 'orders', title: 'COD Confirmation', text: 'Hi {{name}}, please reply YES to confirm Cash on Delivery for order #{{orderId}}.' },
  { id: 'o9', cat: 'orders', title: 'Address Check', text: 'Hi {{name}}, could you confirm the delivery address for order #{{orderId}}?' },
  { id: 'o10', cat: 'orders', title: 'Return Approved', text: 'Your return request for order #{{orderId}} is approved. Pickup is set for {{date}}.' },
  { id: 'o11', cat: 'orders', title: 'Return Picked Up', text: 'Hi {{name}}, we picked up your return for #{{orderId}}. Refund starts soon.' },
  { id: 'o12', cat: 'orders', title: 'Exchange Shipped', text: 'Your replacement for order #{{orderId}} is on the way, {{name}}!' },
  { id: 'o13', cat: 'orders', title: 'Order Cancelled', text: 'Hi {{name}}, order #{{orderId}} has been cancelled as requested.' },
  { id: 'o14', cat: 'orders', title: 'Food Order Preparing', text: 'Hi {{name}}, the kitchen is preparing your order #{{orderId}}. Ready in ~{{mins}} mins.' },
  { id: 'o15', cat: 'orders', title: 'Rider Assigned', text: '{{rider}} is on the way with your order #{{orderId}}.' },
  { id: 'o16', cat: 'orders', title: 'Custom Item Ready', text: 'Hi {{name}}, your custom item (#{{orderId}}) is finished and heading out.' },
  { id: 'o17', cat: 'orders', title: 'Partial Shipment', text: 'Part 1 of your order #{{orderId}} has shipped. The rest follows on {{date}}.' },
  { id: 'o18', cat: 'orders', title: 'Delivery Attempt Missed', text: 'We tried delivering #{{orderId}} today, {{name}}. Reply with a good time tomorrow.' },
  { id: 'o19', cat: 'orders', title: 'Digital Download Ready', text: 'Hi {{name}}, your purchase #{{orderId}} is ready in your account.' },
  { id: 'o20', cat: 'orders', title: 'Back in Stock', text: 'Hi {{name}}, {{item}} is back in stock at {{app}} if you still need it.' },
  { id: 'o21', cat: 'orders', title: 'Post-Delivery Check', text: 'Hi {{name}}, did everything arrive safely with order #{{orderId}}?' },

  // 3. PAYMENTS & RECEIPTS (21)
  { id: 'p1', cat: 'payments', title: 'UPI Payment Receipt', text: 'Hi {{name}}, we received ₹{{amount}} via UPI (Ref: {{ref}}). Thank you!' },
  { id: 'p2', cat: 'payments', title: 'Invoice Paid', text: 'Payment of ₹{{amount}} for invoice #{{inv}} is confirmed. Thanks, {{name}}!' },
  { id: 'p3', cat: 'payments', title: 'Subscription Renewed', text: 'Hi {{name}}, your {{plan}} plan on {{app}} renewed for ₹{{amount}}.' },
  { id: 'p4', cat: 'payments', title: 'Refund Processed', text: 'Good news {{name}} — your refund of ₹{{amount}} has been sent to your account.' },
  { id: 'p5', cat: 'payments', title: 'Invoice Ready', text: 'Hi {{name}}, your monthly invoice #{{inv}} for ₹{{amount}} is ready in your dashboard.' },
  { id: 'p6', cat: 'payments', title: 'Gentle Due Reminder', text: 'Friendly reminder {{name}}: invoice #{{inv}} (₹{{amount}}) is due on {{date}}.' },
  { id: 'p7', cat: 'payments', title: 'AutoPay Activated', text: 'Hi {{name}}, your monthly AutoPay for {{app}} (₹{{amount}}/mo) is now active.' },
  { id: 'p8', cat: 'payments', title: 'Plan Upgraded', text: 'Welcome to {{plan}}, {{name}}! Your new daily limits are active right now.' },
  { id: 'p9', cat: 'payments', title: 'Plan Cancelled', text: 'Hi {{name}}, your {{plan}} subscription has been cancelled. No further charges.' },
  { id: 'p10', cat: 'payments', title: 'Payment Failed Retry', text: 'Hi {{name}}, your ₹{{amount}} payment for {{app}} did not go through. Please retry in billing.' },
  { id: 'p11', cat: 'payments', title: 'Wallet Top-Up', text: 'Added ₹{{amount}} to your {{app}} wallet. Current balance: ₹{{balance}}.' },
  { id: 'p12', cat: 'payments', title: 'Payout Sent', text: 'Hi {{name}}, your payout of ₹{{amount}} has been transferred (Ref: {{ref}}).' },
  { id: 'p13', cat: 'payments', title: 'Deposit Received', text: 'Thanks {{name}}! We received your booking deposit of ₹{{amount}}.' },
  { id: 'p14', cat: 'payments', title: 'EMI Receipt', text: 'Installment #{{num}} of ₹{{amount}} received on {{date}}. Thank you, {{name}}.' },
  { id: 'p15', cat: 'payments', title: 'Trial Ending Soon', text: 'Hi {{name}}, your {{app}} trial wraps up on {{date}}. Let us know if you have questions.' },
  { id: 'p16', cat: 'payments', title: 'GST Receipt Ready', text: 'Your GST receipt for ₹{{amount}} (#{{inv}}) is ready to download in {{app}}.' },
  { id: 'p17', cat: 'payments', title: 'Card Expiring Note', text: 'Quick heads up {{name}}: the card on file for {{app}} expires next month.' },
  { id: 'p18', cat: 'payments', title: 'Fee Confirmation', text: 'Hi {{name}}, fee payment of ₹{{amount}} for {{course}} is confirmed.' },
  { id: 'p19', cat: 'payments', title: 'Rent Receipt', text: 'Rent of ₹{{amount}} for {{month}} received. Receipt #{{inv}}.' },
  { id: 'p20', cat: 'payments', title: 'Split Payment Done', text: 'Part payment of ₹{{amount}} received. Remaining balance: ₹{{balance}}.' },
  { id: 'p21', cat: 'payments', title: 'Annual Plan Receipt', text: 'Thanks for going annual on {{app}}, {{name}}! Receipt #{{inv}} for ₹{{amount}}.' },

  // 4. REMINDERS & BOOKINGS (21)
  { id: 'r1', cat: 'reminders', title: 'Booking Confirmed', text: 'Hi {{name}}, your booking on {{date}} at {{time}} is confirmed. See you then!' },
  { id: 'r2', cat: 'reminders', title: '1-Hour Reminder', text: 'Quick reminder {{name}}: your session starts in 1 hour at {{time}}.' },
  { id: 'r3', cat: 'reminders', title: 'Tomorrow Reminder', text: 'Hi {{name}}, looking forward to seeing you tomorrow at {{time}}.' },
  { id: 'r4', cat: 'reminders', title: 'Doctor Appointment', text: 'Hi {{name}}, your visit with Dr. {{doctor}} is set for {{date}} at {{time}}.' },
  { id: 'r5', cat: 'reminders', title: 'Salon / Spa Slot', text: 'Your {{service}} slot is booked for {{date}} at {{time}}, {{name}}.' },
  { id: 'r6', cat: 'reminders', title: 'Demo Call Reminder', text: 'Hi {{name}}, our {{app}} walkthrough is today at {{time}}. Reply if you need to move it.' },
  { id: 'r7', cat: 'reminders', title: 'Class Starting Soon', text: 'Hi {{name}}, {{className}} begins at {{time}} today.' },
  { id: 'r8', cat: 'reminders', title: 'Rescheduled Slot', text: 'Updated! Your appointment has been moved to {{date}} at {{time}}, {{name}}.' },
  { id: 'r9', cat: 'reminders', title: 'Hotel Check-In', text: 'Welcome {{name}}! Check-in for booking #{{ref}} opens at {{time}} on {{date}}.' },
  { id: 'r10', cat: 'reminders', title: 'Table Reservation', text: 'Your table for {{guests}} is reserved at {{place}} on {{date}} at {{time}}.' },
  { id: 'r11', cat: 'reminders', title: 'Service Visit', text: 'Hi {{name}}, our technician will arrive between {{slot}} on {{date}}.' },
  { id: 'r12', cat: 'reminders', title: 'Webinar Starting', text: 'Hi {{name}}, the live session on {{topic}} starts in 15 minutes.' },
  { id: 'r13', cat: 'reminders', title: 'Interview Slot', text: 'Hi {{name}}, confirming your interview with {{company}} on {{date}} at {{time}}.' },
  { id: 'r14', cat: 'reminders', title: 'Gym Session', text: 'Ready for your session at {{time}}, {{name}}? See you at the studio!' },
  { id: 'r15', cat: 'reminders', title: 'Car Service Ready', text: 'Hi {{name}}, your vehicle service is complete and ready for pickup.' },
  { id: 'r16', cat: 'reminders', title: 'Lab Report Ready', text: 'Hi {{name}}, your lab report (#{{ref}}) is ready in your patient portal.' },
  { id: 'r17', cat: 'reminders', title: 'Renewal Heads-Up', text: 'Hi {{name}}, your membership renews on {{date}}. Reply if you need any changes.' },
  { id: 'r18', cat: 'reminders', title: 'Event Pass Confirmed', text: 'You are in, {{name}}! Your pass for {{event}} on {{date}} is confirmed.' },
  { id: 'r19', cat: 'reminders', title: 'No-Show Check-In', text: 'Hi {{name}}, we missed you at {{time}}. Would you like to pick another slot?' },
  { id: 'r20', cat: 'reminders', title: 'Follow-Up Visit', text: 'Hi {{name}}, it is time for your follow-up check. Reply with a convenient day.' },
  { id: 'r21', cat: 'reminders', title: 'Document Reminder', text: 'Hi {{name}}, please bring your ID for tomorrow’s appointment at {{time}}.' },

  // 5. SUPPORT & WELCOME (21)
  { id: 's1', cat: 'support', title: 'Warm Welcome', text: 'Welcome to {{app}}, {{name}}! Reply here anytime if you need help getting started.' },
  { id: 's2', cat: 'support', title: 'Ticket Received', text: 'Hi {{name}}, we received your request (#{{ticket}}). Our team will reply shortly.' },
  { id: 's3', cat: 'support', title: 'Ticket Resolved', text: 'Hi {{name}}, your ticket #{{ticket}} has been resolved. Let us know if anything else comes up!' },
  { id: 's4', cat: 'support', title: 'Quick Feedback', text: 'Hi {{name}}, how was your experience with {{app}} today? Reply 1–5.' },
  { id: 's5', cat: 'support', title: 'Onboarding Step 1', text: 'Hi {{name}}, ready to send your first message on {{app}}? Your workspace is live.' },
  { id: 's6', cat: 'support', title: 'Account Approved', text: 'Good news {{name}} — your {{app}} account is approved and ready to use.' },
  { id: 's7', cat: 'support', title: 'Agent Joined', text: 'Hi {{name}}, {{agent}} from {{app}} support is looking into your question now.' },
  { id: 's8', cat: 'support', title: 'Maintenance Notice', text: 'Heads up {{name}}: {{app}} has brief maintenance on {{date}} at {{time}} (~10 mins).' },
  { id: 's9', cat: 'support', title: 'Feature Update', text: 'Hi {{name}}, we just added {{feature}} to your {{app}} workspace.' },
  { id: 's10', cat: 'support', title: 'Callback Scheduled', text: 'Hi {{name}}, our team will call you around {{time}} as requested.' },
  { id: 's11', cat: 'support', title: 'Waitlist Invite', text: 'Hi {{name}}, your spot on {{app}} is open! Sign in anytime to claim it.' },
  { id: 's12', cat: 'support', title: 'Quota Alert', text: 'Heads up {{name}}: you have used 80% of today’s {{app}} quota.' },
  { id: 's13', cat: 'support', title: 'Connection Restored', text: 'Hi {{name}}, your WhatsApp session on {{app}} is back online.' },
  { id: 's14', cat: 'support', title: 'Reconnect Needed', text: 'Hi {{name}}, your WhatsApp session on {{app}} logged out. Scan the QR in your dashboard to reconnect.' },
  { id: 's15', cat: 'support', title: 'KYC Verified', text: 'Hi {{name}}, your documents have been verified on {{app}}.' },
  { id: 's16', cat: 'support', title: 'Form Received', text: 'Thanks {{name}}! We got your submission and will follow up within 24 hours.' },
  { id: 's17', cat: 'support', title: 'Referral Reward', text: 'Nice! Your friend joined {{app}} — we added your referral bonus, {{name}}.' },
  { id: 's18', cat: 'support', title: 'Birthday Note', text: 'Happy Birthday, {{name}}! Wishing you a great year ahead from the {{app}} team.' },
  { id: 's19', cat: 'support', title: 'Weekly Summary', text: 'Hi {{name}}, your {{app}} summary for this week: {{count}} messages delivered.' },
  { id: 's20', cat: 'support', title: 'Bug Fixed Update', text: 'Hi {{name}}, the issue you reported (#{{ticket}}) is now fixed. Thanks for flagging it!' },
  { id: 's21', cat: 'support', title: 'Friendly Check-In', text: 'Hi {{name}}, just checking in — is everything running smoothly on {{app}}?' }
];

export default function AntiBanTemplates() {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TEMPLATES.filter((t) => {
      const catOk = category === 'all' || t.cat === category;
      if (!catOk) return false;
      if (!q) return true;
      return t.title.toLowerCase().includes(q) || t.text.toLowerCase().includes(q);
    });
  }, [category, query]);

  const copyText = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(`txt_${id}`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const copyForIde = (t) => {
    const snippet = `// Whape Anti-Ban Template: ${t.title}
// Paste into your IDE or AI coding assistant
await fetch("https://wapi.5araang.in/api/v1/send", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.WHAPE_API_KEY
  },
  body: JSON.stringify({
    phone: "+919876543210",
    message: \`${t.text}\`
  })
});`;
    navigator.clipboard.writeText(snippet);
    setCopiedId(`ide_${t.id}`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-12 space-y-8 font-sans">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E5E5E5] pb-8">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F9B4B] bg-[#ECFBF3] border border-[#25D366]/30 px-2.5 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>105 Anti-Ban Safe Templates</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1A1916]">
            Anti-Ban WhatsApp Templates
          </h1>
          <p className="text-sm text-[#6B6860] leading-relaxed">
            Natural, human-written templates that avoid spam trigger words (like using <code className="font-mono text-xs bg-[#F5F5F5] px-1.5 py-0.5 rounded border border-[#E5E5E5]">-482910-</code> instead of "OTP"). Copy the text or paste straight into your IDE / AI.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#8E8B82] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAFAFA] focus:bg-white border border-[#E5E5E5] focus:border-[#1A1916] text-sm text-[#1A1916] outline-none transition-colors"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer ${
              category === c.id
                ? 'bg-[#1A1916] text-white shadow-xs'
                : 'bg-[#F5F5F5] text-[#6B6860] hover:text-[#1A1916] border border-[#E5E5E5]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Templates Grid */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#8E8B82] border border-dashed border-[#E5E5E5] rounded-2xl">
          No templates matched "{query}".
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((t) => {
            const txtCopied = copiedId === `txt_${t.id}`;
            const ideCopied = copiedId === `ide_${t.id}`;
            return (
              <div
                key={t.id}
                className="p-5 rounded-2xl border border-[#E5E5E5] hover:border-[#CFCFCF] bg-white flex flex-col justify-between space-y-4 transition-all"
              >
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#1A1916]">{t.title}</div>
                  <p className="text-[13px] text-[#6B6860] leading-relaxed bg-[#FAFAFA] p-3 rounded-xl border border-[#F0F0F0] font-mono">
                    {t.text}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copyText(t.id, t.text)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      txtCopied
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-[#F5F5F5] hover:bg-[#EBEBEB] text-[#1A1916] border border-[#E5E5E5]'
                    }`}
                  >
                    {txtCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{txtCopied ? 'Copied' : 'Copy Text'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => copyForIde(t)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      ideCopied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#1A1916] hover:bg-[#2C2B27] text-white'
                    }`}
                  >
                    {ideCopied ? <Check className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                    <span>{ideCopied ? 'Copied!' : 'Copy for IDE/AI'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
