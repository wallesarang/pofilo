export function AboutPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-[#1C2420]">About THAROO</h1>
      <p className="text-[#3C4942] leading-relaxed">
        <strong>THAROO</strong> (<em>tharoo.shop</em>) is built around a simple idea: <strong>one person&apos;s
        unwanted item can become another person&apos;s valuable resource.</strong>
      </p>
      <p className="text-[#3C4942] leading-relaxed">
        Whether you are a household clearing out usable furniture, a farmer with dry coconut branches or agricultural
        byproducts, a contractor with surplus construction materials, or a workshop with reusable scrap, THAROO
        provides a direct, transparent way to list, negotiate, and exchange safely.
      </p>
    </div>
  );
}

export function ContactPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      <h1 className="text-3xl font-bold text-[#1C2420]">Contact THAROO</h1>
      <p className="text-[#3C4942] leading-relaxed">
        For support with listings, payment verification, seller payouts, or reporting marketplace issues, please reach
        out through your account dashboard or contact the THAROO operations team configured in platform settings.
      </p>
      <div className="bg-white rounded-2xl border border-[#E3E8E5] p-6 text-sm space-y-2">
        <p><strong>Marketplace Support:</strong> Available via your THAROO account notifications &amp; order pages.</p>
        <p><strong>Disputes &amp; Moderation:</strong> Use the Report button inside any conversation or listing.</p>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-5">
      <h1 className="text-3xl font-bold text-[#1C2420]">Privacy Policy</h1>
      <p className="text-sm text-[#3C4942] leading-relaxed">
        THAROO collects only the information necessary to operate your account, publish listings, facilitate
        conversations, verify payments, and coordinate seller payouts. Private contact details (mobile number, email
        address, and street address) are never displayed on public listing pages.
      </p>
      <p className="text-sm text-[#3C4942] leading-relaxed">
        Passwords are stored using strong one-way cryptographic hashing. Session cookies are HTTP-only and can be
        revoked across all devices from your Settings page.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-5">
      <h1 className="text-3xl font-bold text-[#1C2420]">Terms of Service</h1>
      <p className="text-sm text-[#3C4942] leading-relaxed">
        Users are responsible for accurately describing the condition, quantity, and location of items listed on
        THAROO. Prohibited, illegal, or hazardous materials are strictly forbidden.
      </p>
      <p className="text-sm text-[#3C4942] leading-relaxed">
        Paid orders are confirmed only after manual administrator verification of the buyer&apos;s UPI payment proof.
        Seller payouts are processed and recorded by the administrator after payment confirmation.
      </p>
    </div>
  );
}
