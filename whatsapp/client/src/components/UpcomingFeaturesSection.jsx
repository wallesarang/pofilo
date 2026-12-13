import { useEffect, useRef } from 'react';
import './UpcomingFeaturesSection.css';

const UPCOMING_HTML = `<section class="wu" id="upcoming">
  <svg class="wu-doodle" style="top:40px;right:14%;width:130px" viewBox="0 0 130 24" fill="none" stroke="#bfeed3" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M3 14c8-12 16-12 24 0s16 12 24 0 16-12 24 0 16 12 24 0 16-12 24 0"/></svg>
  <svg class="wu-doodle drift" style="top:150px;left:47%;width:28px" viewBox="0 0 24 24" fill="none" stroke="#bfeed3" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M2 12h20"/></svg>
  <svg class="wu-doodle drift d2" style="top:250px;right:6%;width:120px" viewBox="0 0 150 80" fill="none" stroke="#bfeed3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 74c20-4 30-30 56-34" stroke-dasharray="5 7"/><path d="M148 6 70 30l22 8 6 22 14-18zM92 38l56-32"/></svg>

  <div class="wu-wrap">
    <p class="wu-eyebrow">On the roadmap · 12 tools</p>
    <h2 class="wu-title">More than messages. <em>Coming soon to Whape.</em></h2>
    <p class="wu-sub">Twelve easy tools for your WhatsApp &amp; Telegram workflow. Pricing is per message. Amounts are announced at launch.</p>

    <nav class="wu-strip" aria-label="Upcoming features">
      <a href="#wu-calling"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>WhatsApp calling</a>
      <a href="#wu-ai"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>AI replies</a>
      <a href="#wu-key"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 21 2M16 7l3 3M14 9l2 2"/></svg>Your API key</a>
      <a href="#wu-aicall"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>AI calling</a>
      <a href="#wu-voice"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>Voice notes</a>
      <a href="#wu-crm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>CRM chats</a>
      <a href="#wu-team"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>Team</a>
      <a href="#wu-broadcast"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>Broadcast</a>
      <a href="#wu-community"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="M10.4 7.6 6.6 16.4M13.6 7.6l3.8 8.8M8 19h8"/></svg>Community</a>
      <a href="#wu-telegram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>Telegram bot</a>
      <a href="#wu-tg-miniapp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 16h6"/></svg>Telegram Mini Apps</a>
      <a href="#wu-tg-channels"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>Telegram channels</a>
    </nav>

    <!-- 1 · WHATSAPP CALLING -->
    <div id="wu-calling" class="wu-row">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>WhatsApp calling, <em>through the same API.</em></h3>
        <p>Make and receive calls right through the same easy API. No extra phone setup.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Make and receive calls from one API</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Call status sent straight to your webhook</li>
        </ul>
      </div>
      <div class="wu-visual calls" aria-hidden="true">
        <div class="wu-stage">
          <div class="wu-ph p1"><div class="wu-scr rc">
            <div class="wu-stat"><span>9:41</span><span></span></div>
            <div class="rc-top"><span class="sp"></span><div class="rc-enc"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>End-to-end encrypted</div><span class="sp"></span></div>
            <div class="rc-name">Whape <span class="wu-vbadge"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg></span></div>
            <div class="rc-sub">WhatsApp voice call</div>
            <div class="rc-mid"><div class="rc-av">W</div></div>
            <div class="rc-chips"><span>Remind me</span><span>Message</span></div>
            <div class="wu-cbtns">
              <div class="wu-cb no"><em><svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></em>Decline</div>
              <div class="wu-cb ok"><em><svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></em>Accept</div>
            </div>
          </div></div>

          <div class="wu-ph p2"><div class="wu-scr wu-cc">
            <div class="wu-stat"><span>9:41</span><span></span></div>
            <div class="wu-ch">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
              <div class="wu-chav">W</div>
              <div class="wu-chn"><b>Whape <span class="wu-vbadge" style="width:13px;height:13px"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg></span></b><small>business account</small></div>
              <div class="wu-chi"><span class="wu-callbtn"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></span></div>
            </div>
            <div class="wu-body">
              <div class="wu-day">TODAY</div>
              <div class="wu-m">Order #4821 is out for delivery.<time>9:38</time></div>
              <div class="wu-log"><span class="ic"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></span><div><b>Voice call</b><small>Incoming · 0:48</small></div><time>9:39</time></div>
              <div class="wu-m out">Thanks, I'm home.<time>9:40</time></div>
              <div class="wu-log"><span class="ic red"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></span><div><b>Missed call</b><small>Tap to call back</small></div><time>9:41</time></div>
            </div>
            <div class="wu-in"><div>Message</div><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span></div>
          </div></div>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>

    <!-- 2 · AI REPLIES -->
    <div id="wu-ai" class="wu-row flip">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>AI replies, <em>in your tone.</em></h3>
        <p>Replies from your own prompt, FAQs, and order data — and passes to a human when needed.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Uses owner's prompt, FAQs, and order data</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Easy human handover anytime</li>
        </ul>
      </div>
      <div class="wu-visual" aria-hidden="true">
        <div class="wu-shape a"></div><div class="wu-shape b"></div>
        <div class="wu-float wu-chat">
          <div class="wu-bubble in">Where is my order #4821?</div>
          <span class="wu-tag"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>AI reply · from order data</span>
          <div class="wu-bubble out">It shipped today and arrives Thursday. Want to talk to a person?</div>
          <span class="wu-handover-pill">Handed over to Priya (Human)</span>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>

    <!-- 3 · YOUR API KEY -->
    <div id="wu-key" class="wu-row">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 21 2M16 7l3 3M14 9l2 2"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>Your API key, <em>your model.</em></h3>
        <p>Add your own AI key and pick the model you want. Simple setup, encrypted storage.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Paste your own OpenAI, Anthropic, or Gemini key</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Choose or switch models anytime</li>
        </ul>
      </div>
      <div class="wu-visual dark" aria-hidden="true">
        <div class="wu-shape a" style="background:#1d3a29"></div>
        <div>
          <div class="wu-klabel">// your AI API key</div>
          <div class="wu-kin">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
            <span class="mask">sk-••••••••••••••a91f</span><span class="caret"></span>
          </div>
          <div class="wu-krow">
            <span class="on">OpenAI</span>
            <span>Anthropic</span>
            <span>Gemini</span>
          </div>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>

    <!-- 4 · AI CALLING -->
    <div id="wu-aicall" class="wu-row flip">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" transform="translate(-1 1) scale(.9)"/><path d="M17.5 2l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>AI calling, <em>incoming and outgoing.</em></h3>
        <p>AI picks up incoming calls and makes outgoing calls for reminders, then sends a short summary.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Answers incoming calls 24/7</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Makes outgoing reminder and confirmation calls</li>
        </ul>
      </div>
      <div class="wu-visual aic" aria-hidden="true">
        <div class="wu-stage">
          <div class="wu-ph p1"><div class="wu-scr rc">
            <div class="wu-stat"><span>9:41</span><span></span></div>
            <div class="rc-top"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg><div class="rc-enc"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>Encrypted</div><span class="sp"></span></div>
            <div class="rc-name">Whape <span class="wu-vbadge"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg></span></div>
            <div class="rc-sub">01:12</div>
            <div class="rc-ai"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>Answered by AI</div>
            <div class="rc-mid"><div class="rc-av">W<span class="aib"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg></span></div></div>
            <div class="wu-caps">
              <div class="wu-cap"><small>Whape AI</small>Hi, how can I help today?</div>
              <div class="wu-cap me"><small>Customer</small>Where is order #4821?</div>
            </div>
            <div class="rc-panel">
              <div class="hd"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg></div>
              <div class="rc-row"><em><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="13" height="12" rx="2"/><path d="M15 10l7-4v12l-7-4z"/></svg></em><em><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7"/></svg></em><em><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></em><em class="end"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></em></div>
            </div>
          </div></div>

          <div class="wu-ph p2"><div class="wu-scr wu-cc">
            <div class="wu-stat"><span>9:43</span><span></span></div>
            <div class="wu-ch">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
              <div class="wu-chav">W</div>
              <div class="wu-chn"><b>Whape <span class="wu-vbadge" style="width:13px;height:13px"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg></span></b><small>business account</small></div>
            </div>
            <div class="wu-body">
              <div class="wu-day">TODAY</div>
              <div class="wu-log"><span class="ic"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></span><div><b>Voice call</b><small>AI · 1:12</small></div><time>9:42</time></div>
              <div class="wu-sum"><span class="tg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>AI call summary</span><br>Order #4821 confirmed. Arrives by 6 PM.<time>9:43</time></div>
              <div class="wu-m out">Great, thanks!<time>9:43</time></div>
            </div>
            <div class="wu-in"><div>Message</div><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span></div>
          </div></div>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>

    <!-- 5 · VOICE NOTES -->
    <div id="wu-voice" class="wu-row">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>Voice notes, <em>sent and received.</em></h3>
        <p>Send voice notes easily and turn customer voice notes into clear text.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Send voice notes from the API</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Receive voice notes with text transcript</li>
        </ul>
      </div>
      <div class="wu-visual vnv" aria-hidden="true">
        <div class="wu-stage">
          <div class="wu-ph solo"><div class="wu-scr wu-cc">
            <div class="wu-stat"><span>9:41</span><span></span></div>
            <div class="wu-ch">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
              <div class="wu-chav">W</div>
              <div class="wu-chn"><b>Whape <span class="wu-vbadge" style="width:13px;height:13px"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg></span></b><small>business account</small></div>
            </div>
            <div class="wu-body">
              <div class="wu-day">TODAY</div>
              <div class="wu-m vnm">
                <div class="vn"><div class="vn-av">W<em><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></em></div><svg class="vn-play" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5z"/></svg><div class="vn-col"><div class="vn-wave"><div class="b"><span style="height:6px"></span><span style="height:10px"></span><span style="height:16px"></span><span style="height:8px"></span><span style="height:20px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:14px"></span><span style="height:22px"></span><span style="height:10px"></span><span style="height:8px"></span><span style="height:18px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:16px"></span><span style="height:20px"></span><span style="height:10px"></span><span style="height:7px"></span></div><div class="fill" style="animation-delay:0s"><div class="b"><span style="height:6px"></span><span style="height:10px"></span><span style="height:16px"></span><span style="height:8px"></span><span style="height:20px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:14px"></span><span style="height:22px"></span><span style="height:10px"></span><span style="height:8px"></span><span style="height:18px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:16px"></span><span style="height:20px"></span><span style="height:10px"></span><span style="height:7px"></span></div></div></div><span class="vn-d">0:14</span></div></div>
                <time>9:40</time>
              </div>
              <div class="wu-m out vnm">
                <div class="vn"><div class="vn-av you">R<em><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></em></div><svg class="vn-play" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5z"/></svg><div class="vn-col"><div class="vn-wave"><div class="b"><span style="height:6px"></span><span style="height:10px"></span><span style="height:16px"></span><span style="height:8px"></span><span style="height:20px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:14px"></span><span style="height:22px"></span><span style="height:10px"></span><span style="height:8px"></span><span style="height:18px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:16px"></span><span style="height:20px"></span><span style="height:10px"></span><span style="height:7px"></span></div><div class="fill" style="animation-delay:1.5s"><div class="b"><span style="height:6px"></span><span style="height:10px"></span><span style="height:16px"></span><span style="height:8px"></span><span style="height:20px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:14px"></span><span style="height:22px"></span><span style="height:10px"></span><span style="height:8px"></span><span style="height:18px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:16px"></span><span style="height:20px"></span><span style="height:10px"></span><span style="height:7px"></span></div></div></div><span class="vn-d">0:08</span></div></div>
                <div class="vn-tr"><small>Transcript</small>Where is my parcel?</div>
                <time>9:41 <svg class="vn-ticks" viewBox="0 0 16 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1 5.5 4 8.5 10 1.5M6 8.5l1 .5 6-7.5"/></svg></time>
              </div>
              <div class="wu-m vnm">
                <span class="vn-tg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>AI voice reply</span>
                <div class="vn"><div class="vn-av">W<em><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></em></div><svg class="vn-play" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5z"/></svg><div class="vn-col"><div class="vn-wave"><div class="b"><span style="height:6px"></span><span style="height:10px"></span><span style="height:16px"></span><span style="height:8px"></span><span style="height:20px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:14px"></span><span style="height:22px"></span><span style="height:10px"></span><span style="height:8px"></span><span style="height:18px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:16px"></span><span style="height:20px"></span><span style="height:10px"></span><span style="height:7px"></span></div><div class="fill" style="animation-delay:3s"><div class="b"><span style="height:6px"></span><span style="height:10px"></span><span style="height:16px"></span><span style="height:8px"></span><span style="height:20px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:14px"></span><span style="height:22px"></span><span style="height:10px"></span><span style="height:8px"></span><span style="height:18px"></span><span style="height:12px"></span><span style="height:6px"></span><span style="height:16px"></span><span style="height:20px"></span><span style="height:10px"></span><span style="height:7px"></span></div></div></div><span class="vn-d">0:11</span></div></div>
                <time>9:41</time>
              </div>
            </div>
            <div class="wu-in"><div>Message</div><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span></div>
          </div></div>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>

    <!-- 6 · CRM CHATS -->
    <div id="wu-crm" class="wu-row flip">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>CRM chats, <em>easy to set up.</em></h3>
        <p>Connect WhatsApp, pick your business type, and add product photos with prices.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Auto-replies with the right product photo and price</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>See customer details right beside the chat</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Easy setup for any business type</li>
        </ul>
      </div>
      <div class="wu-visual vnv" aria-hidden="true">
        <div class="wu-tips">
          <span class="wu-tip"><i></i>Business: Apparel Store</span>
          <span class="wu-tip"><i></i>WhatsApp connected</span>
        </div>
        <div class="wu-stage">
          <div class="wu-ph solo tilt-l"><div class="wu-scr wu-cc">
            <div class="wu-stat"><span>11:04</span><span></span></div>
            <div class="wu-ch">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
              <div class="wu-chav green">A</div>
              <div class="wu-chn"><b>Ananya Nair</b><small>Kochi · 3 past orders</small></div>
            </div>
            <div class="wu-body">
              <div class="wu-day">TODAY</div>
              <div class="wu-m">Olive linen shirt in L?<time>11:03</time></div>
              <div class="wu-m out">
                Yes, in stock!
                <div class="wu-crm-pic">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>
                  <div><b>Olive Linen Shirt</b><small>₹1,499 · Size L</small></div>
                </div>
                <time>11:04</time>
              </div>
              <div class="wu-crm-meta"><span>Customer</span><b>Ananya · Repeat VIP</b></div>
            </div>
            <div class="wu-in"><div>Message</div><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span></div>
          </div></div>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>

    <!-- 7 · TEAM -->
    <div id="wu-team" class="wu-row">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>Team, <em>add by phone number.</em></h3>
        <p>Admin adds members by phone number and assigns chats cleanly. Super easy to manage.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Add team members by phone number</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Assign customer chats and work in one tap</li>
        </ul>
      </div>
      <div class="wu-visual" aria-hidden="true">
        <div class="wu-shape a"></div><div class="wu-shape b"></div>
        <div class="wu-float">
          <div class="wu-team-bar"><span>+91 98765 43210</span><b>Add by phone</b></div>
          <div class="wu-tlist">
            <div class="wu-trow"><div class="wu-tav">S</div><div><b>Sarang</b><small>Admin</small></div><span class="wu-trole">Owner</span></div>
            <div class="wu-trow"><div class="wu-tav g">P</div><div><b>Priya</b><small>Assigned: Order #4821</small></div><span class="wu-trole">Support</span></div>
            <div class="wu-trow"><div class="wu-tav m">A</div><div><b>Arjun</b><small>Assigned: 4 leads</small></div><span class="wu-trole">Sales</span></div>
          </div>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>

    <!-- 8 · BROADCAST -->
    <div id="wu-broadcast" class="wu-row flip">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>Broadcast, <em>opted-in only.</em></h3>
        <p>Preview your message first, let buyers reply STOP to opt out, and stay within daily limits.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Opted-in customers only</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Preview + STOP to unsubscribe</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Safe daily sending limits</li>
        </ul>
      </div>
      <div class="wu-visual vnv" aria-hidden="true">
        <div class="wu-tips">
          <span class="wu-tip"><i></i>Opted-in only</span>
          <span class="wu-tip"><i></i>STOP to opt out</span>
        </div>
        <div class="wu-stage">
          <div class="wu-ph solo"><div class="wu-scr wu-cc">
            <div class="wu-stat"><span>12:10</span><span></span></div>
            <div class="wu-ch">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
              <div class="wu-chav">W</div>
              <div class="wu-chn"><b>Broadcast preview</b><small>180 opted-in buyers</small></div>
            </div>
            <div class="wu-body">
              <div class="wu-day">PREVIEW</div>
              <div class="wu-m out">Weekend restock is live. Reply <b>STOP</b> anytime to unsubscribe.<time>12:10</time></div>
              <div class="wu-m">STOP<time>12:11</time></div>
              <div class="wu-m out">Unsubscribed automatically.<time>12:11</time></div>
              <div class="wu-bc-bar">
                <div><span>Daily limit</span><b>180 / 500</b></div>
                <div class="wu-bc-track"><span></span></div>
              </div>
            </div>
            <div class="wu-in"><div>Message</div><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span></div>
          </div></div>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>

    <!-- 9 · COMMUNITY -->
    <div id="wu-community" class="wu-row">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="M10.4 7.6 6.6 16.4M13.6 7.6l3.8 8.8M8 19h8"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>Community, <em>share new arrivals.</em></h3>
        <p>Create your community, invite buyers with one link, and post every new arrival easily.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Create a WhatsApp community fast</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Invite customers by link and share new arrivals</li>
        </ul>
      </div>
      <div class="wu-visual vnv" aria-hidden="true">
        <div class="wu-tips">
          <span class="wu-tip"><i></i>Invite by link</span>
          <span class="wu-tip"><i></i>312 members</span>
        </div>
        <div class="wu-stage">
          <div class="wu-ph solo tilt-l"><div class="wu-scr wu-cc">
            <div class="wu-stat"><span>2:15</span><span></span></div>
            <div class="wu-ch">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
              <div class="wu-chav green">C</div>
              <div class="wu-chn"><b>Store VIP</b><small>Community · 312 members</small></div>
            </div>
            <div class="wu-body">
              <div class="wu-day">NEW ARRIVAL</div>
              <div class="wu-m out">
                <b>Summer Drop is here</b><br>12 new linen pieces just arrived.
                <div class="wu-crm-pic">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>
                  <div><b>Summer Linen Drop</b><small>12 new styles</small></div>
                </div>
                <time>2:15</time>
              </div>
              <div class="wu-link-bar">chat.whatsapp.com/sample-invite</div>
            </div>
            <div class="wu-in"><div>Announcements</div><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-5v12L3 14v-3z"/></svg></span></div>
          </div></div>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>

    <!-- 10 · TELEGRAM AUTOMATION -->
    <div id="wu-telegram" class="wu-row flip">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>Telegram automation, <em>complete bot included.</em></h3>
        <p>The exact same easy tools you get for WhatsApp — now as a complete Telegram bot from the same dashboard.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>AI replies, your API key, and voice notes on Telegram</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Same CRM chats, product photos, and team inbox</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Broadcasts, channels, and inline bot menus — easy setup</li>
        </ul>
      </div>
      <div class="wu-visual vnv" aria-hidden="true">
        <div class="wu-tips">
          <span class="wu-tip"><i></i>Complete Telegram bot</span>
          <span class="wu-tip"><i></i>Same WhatsApp features</span>
        </div>
        <div class="wu-stage">
          <div class="wu-ph solo"><div class="wu-scr wu-cc tg">
            <div class="wu-stat"><span>3:20</span><span></span></div>
            <div class="wu-ch">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
              <div class="wu-chav tg"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg></div>
              <div class="wu-chn"><b>Whape Store Bot</b><small>bot · AI + CRM active</small></div>
            </div>
            <div class="wu-body">
              <div class="wu-day">TODAY</div>
              <div class="wu-m">/start · Olive shirt in L?<time>3:19</time></div>
              <div class="wu-m tg-out">
                In stock! Here you go:
                <div class="wu-crm-pic">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>
                  <div><b>Olive Linen Shirt</b><small>₹1,499 · Size L</small></div>
                </div>
                <div class="wu-tg-kbd"><span>Order now</span><span>Talk to human</span></div>
                <time>3:20</time>
              </div>
              <div class="wu-crm-meta"><span>Synced</span><b>AI · CRM · Broadcast</b></div>
            </div>
            <div class="wu-in tg"><div>Message bot</div><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg></span></div>
          </div></div>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>

    <!-- 11 · TELEGRAM MINI APPS & PAYMENTS -->
    <div id="wu-tg-miniapp" class="wu-row">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 16h6"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>Telegram Mini Apps, <em>shop and pay in chat.</em></h3>
        <p>Open a fast store right inside Telegram with slash commands, inline menus, and instant payments.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>In-chat Mini App catalog &amp; cart — no browser needed</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Custom /shop, /orders, and /help bot commands</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Accept UPI &amp; card payments with auto receipts</li>
        </ul>
      </div>
      <div class="wu-visual vnv" aria-hidden="true">
        <div class="wu-tips">
          <span class="wu-tip"><i></i>Mini App storefront</span>
          <span class="wu-tip"><i></i>In-chat checkout</span>
        </div>
        <div class="wu-stage">
          <div class="wu-ph solo tilt-l"><div class="wu-scr wu-cc tg">
            <div class="wu-stat"><span>4:05</span><span></span></div>
            <div class="wu-ch">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
              <div class="wu-chav tg"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg></div>
              <div class="wu-chn"><b>Whape Mini Shop</b><small>Telegram Mini App</small></div>
            </div>
            <div class="wu-body">
              <div class="wu-m">/shop<time>4:04</time></div>
              <div class="wu-tg-sheet">
                <div class="wu-tg-sh-head"><span>Store Catalog</span><small>2 items</small></div>
                <div class="wu-tg-items">
                  <div class="wu-tg-item"><b>Linen Shirt</b><small>₹1,499</small></div>
                  <div class="wu-tg-item"><b>Cotton Tote</b><small>₹599</small></div>
                </div>
                <div class="wu-tg-pay">Pay ₹1,499 · Instant Receipt</div>
              </div>
              <div class="wu-m tg-out"><b>Order #4822 paid</b><br>Receipt &amp; tracking sent.<time>4:05</time></div>
            </div>
            <div class="wu-in tg"><div>/orders · /help</div><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg></span></div>
          </div></div>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>

    <!-- 12 · TELEGRAM CHANNELS, GROUPS & AUTO-MODERATION -->
    <div id="wu-tg-channels" class="wu-row flip">
      <div class="wu-copy">
        <div class="wu-head">
          <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
          <span class="wu-badge"><i></i>Coming soon</span>
        </div>
        <h3>Telegram channels &amp; groups, <em>on autopilot.</em></h3>
        <p>Broadcast to unlimited subscribers, schedule posts and polls, welcome members, and block spam automatically.</p>
        <ul class="wu-points">
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Unlimited channel posts, schedules &amp; polls</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Auto-welcome new members &amp; verify with OTP</li>
          <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Built-in spam shield blocks bad links automatically</li>
        </ul>
      </div>
      <div class="wu-visual vnv" aria-hidden="true">
        <div class="wu-tips">
          <span class="wu-tip"><i></i>Unlimited subscribers</span>
          <span class="wu-tip"><i></i>Spam shield ON</span>
        </div>
        <div class="wu-stage">
          <div class="wu-ph solo"><div class="wu-scr wu-cc tg">
            <div class="wu-stat"><span>5:10</span><span></span></div>
            <div class="wu-ch">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
              <div class="wu-chav tg"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
              <div class="wu-chn"><b>Whape VIP Channel</b><small>4,820 subscribers</small></div>
            </div>
            <div class="wu-body">
              <div class="wu-day">SCHEDULED POST</div>
              <div class="wu-m tg-out">
                <b>Which color next?</b>
                <div class="wu-tg-poll">
                  <div class="wu-tg-opt"><div><span>Olive Green</span><b>68%</b></div><div class="wu-tg-bar"><span style="width:68%"></span></div></div>
                  <div class="wu-tg-opt"><div><span>Warm Sand</span><b>32%</b></div><div class="wu-tg-bar"><span style="width:32%"></span></div></div>
                </div>
                <time>5:10</time>
              </div>
              <div class="wu-crm-meta"><span>Auto-mod</span><b>14 spam links blocked</b></div>
              <div class="wu-link-bar">t.me/whape_vip_sample</div>
            </div>
            <div class="wu-in tg"><div>Broadcast to channel</div><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg></span></div>
          </div></div>
        </div>
        <span class="wu-sample">Sample data</span>
      </div>
    </div>
  </div>
</section>`;

export default function UpcomingFeaturesSection() {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const root = host.querySelector('#upcoming');
    if (!root) return;

    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      root.classList.add('wu--js');
      const items = root.querySelectorAll('.wu-row, .wu-strip');
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add('in');
              io.unobserve(e.target);
            }
          });
        },
        { threshold: 0.1 }
      );
      items.forEach((el) => {
        el.classList.add('wu-rv');
        io.observe(el);
      });
    }

    const links = root.querySelectorAll('.wu-strip a[href^="#wu-"]');
    const cleanups = [];
    links.forEach((link) => {
      const onClick = (e) => {
        const target = root.querySelector(link.getAttribute('href'));
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      link.addEventListener('click', onClick);
      cleanups.push(() => link.removeEventListener('click', onClick));
    });

    return () => {
      if (io) io.disconnect();
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return <div ref={hostRef} dangerouslySetInnerHTML={{ __html: UPCOMING_HTML }} />;
}
