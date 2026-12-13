import { useEffect, useRef } from 'react';
import './UpcomingFeaturesSection.css';

const UPCOMING_HTML = `<section class="wu" id="upcoming">
  <div class="wu-wrap">
    <p class="wu-eyebrow">On the roadmap · 9 upcoming features</p>
    <h2 class="wu-title">More than messages. <em>Coming soon to Whape.</em></h2>
    <p class="wu-sub">Nine new tools built for your WhatsApp workflow — from calling and AI replies to CRM chats, team inbox, broadcasts, and communities.</p>
    <div class="wu-pricing-note">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>
      <span>Pricing is per message. Amounts are announced at launch.</span>
    </div>

    <nav class="wu-strip" aria-label="Upcoming roadmap features">
      <a href="#wu-calling"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>1. WhatsApp calling</a>
      <a href="#wu-ai"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>2. AI replies</a>
      <a href="#wu-key"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 21 2M16 7l3 3M14 9l2 2"/></svg>3. Your API key</a>
      <a href="#wu-aicall"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>4. AI calling</a>
      <a href="#wu-voice"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>5. Voice notes</a>
      <a href="#wu-crm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>6. CRM chats</a>
      <a href="#wu-team"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>7. Team</a>
      <a href="#wu-broadcast"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>8. Broadcast</a>
      <a href="#wu-community"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="M10.4 7.6 6.6 16.4M13.6 7.6l3.8 8.8M8 19h8"/></svg>9. Community</a>
    </nav>

    <div class="wu-list">
      <article id="wu-calling" class="wu-row">
        <div class="wu-copy">
          <div class="wu-head">
            <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg></div>
            <span class="wu-badge"><i></i>Coming soon</span>
            <span class="wu-num">01 / 09</span>
          </div>
          <h3>WhatsApp calling, <em>through the same API.</em></h3>
          <p>Make and receive WhatsApp voice calls directly through your existing Whape API — no separate telephony provider required.</p>
          <ul class="wu-points">
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Place outbound calls and accept inbound calls from one API</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Receive live call events (ringing, answered, missed) on your webhook</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Keep call logs right inside the customer's WhatsApp thread</li>
          </ul>
          <p class="wu-row-price">Pricing is per message. Amounts are announced at launch.</p>
        </div>
        <div class="wu-visual">
          <div class="wu-sample-bar">
            <span class="wu-sample-tag">Sample data</span>
            <span class="wu-sample-meta">POST /api/v1/calls</span>
          </div>
          <div class="wu-call-grid">
            <div class="wu-card-dark">
              <div class="wu-call-top">
                <div class="wu-call-av">W</div>
                <div class="wu-call-title">
                  <b>Whape Store</b>
                  <small>WhatsApp voice call · Ringing</small>
                </div>
              </div>
              <div class="wu-call-btns">
                <span class="wu-call-btn no">Decline</span>
                <span class="wu-call-btn ok">Accept</span>
              </div>
            </div>
            <div class="wu-card">
              <div class="wu-call-log">
                <span class="wu-call-dot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3l1.7 5-2 2a16 16 0 0 0 6 6l2-2 5 1.7z"/></svg></span>
                <div><b>Voice call · Answered</b><small>Incoming · 0:48 · Order #4821</small></div>
              </div>
              <div class="wu-call-log">
                <span class="wu-call-dot red"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 6 6 18M6 6l12 12"/></svg></span>
                <div><b>Missed call · Callback sent</b><small>Webhook event dispatched</small></div>
              </div>
            </div>
          </div>
          <div class="wu-mono-line"><b>webhook:</b> {"event":"call.answered","to":"+919876543210","duration":48}</div>
        </div>
      </article>

      <article id="wu-ai" class="wu-row flip">
        <div class="wu-copy">
          <div class="wu-head">
            <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg></div>
            <span class="wu-badge"><i></i>Coming soon</span>
            <span class="wu-num">02 / 09</span>
          </div>
          <h3>AI replies, <em>with human handover.</em></h3>
          <p>Automatically reply using the owner's custom prompt, business FAQs, and live order data — and hand over to a human whenever needed.</p>
          <ul class="wu-points">
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Follows the owner's prompt and tone guidelines</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Answers from your FAQs and live order status data</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Instant human handover when a customer asks for an agent</li>
          </ul>
          <p class="wu-row-price">Pricing is per message. Amounts are announced at launch.</p>
        </div>
        <div class="wu-visual">
          <div class="wu-sample-bar">
            <span class="wu-sample-tag">Sample data</span>
            <span class="wu-sample-meta">Prompt + FAQs + Orders</span>
          </div>
          <div class="wu-prompt-bar">
            <span class="wu-chip">Owner prompt active</span>
            <span class="wu-chip neutral">24 FAQs loaded</span>
            <span class="wu-chip neutral">Order lookup linked</span>
          </div>
          <div class="wu-card-wa">
            <div class="wu-wa-head">
              <div class="wu-wa-av">W</div>
              <div class="wu-wa-meta"><b>Whape Support</b><small>AI replies enabled</small></div>
              <span class="wu-chip">Auto-reply</span>
            </div>
            <div class="wu-wa-body">
              <div class="wu-msg">Where is my order #4821? And can I change the delivery address?<span class="wu-msg-time">9:40 AM</span></div>
              <div class="wu-msg out">Order #4821 shipped today and arrives Thursday by 6 PM. To update your address, I'm connecting you to our team now.<span class="wu-msg-time">9:40 AM</span></div>
              <div class="wu-handover">
                <span><strong>Human handover</strong> · Assigned to Priya</span>
                <span class="wu-chip neutral">AI paused</span>
              </div>
            </div>
          </div>
        </div>
      </article>

      <article id="wu-key" class="wu-row">
        <div class="wu-copy">
          <div class="wu-head">
            <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 21 2M16 7l3 3M14 9l2 2"/></svg></div>
            <span class="wu-badge"><i></i>Coming soon</span>
            <span class="wu-num">03 / 09</span>
          </div>
          <h3>Your API key, <em>your choice of model.</em></h3>
          <p>Bring your own AI provider key and choose the exact model you want to run. Keep full control over your provider billing and model quality.</p>
          <ul class="wu-points">
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Add your own OpenAI, Anthropic, or Gemini API key</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Pick or switch models anytime per workspace</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Stored encrypted; Whape only charges the message fee</li>
          </ul>
          <p class="wu-row-price">Pricing is per message. Amounts are announced at launch.</p>
        </div>
        <div class="wu-visual dark">
          <div class="wu-sample-bar">
            <span class="wu-sample-tag">Sample data</span>
            <span class="wu-sample-meta">BYOK · Encrypted</span>
          </div>
          <div>
            <div class="wu-klabel">// provider api key</div>
            <div class="wu-kin">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
              <span data-wu-key-mask>sk-proj-••••••••••••a91f</span>
            </div>
            <div class="wu-models-pick" role="group" aria-label="Choose sample AI model">
              <button type="button" class="wu-model-btn active" data-wu-model="gpt-4o-mini" data-wu-mask="sk-proj-••••••••••••a91f">OpenAI · gpt-4o-mini</button>
              <button type="button" class="wu-model-btn" data-wu-model="claude-sonnet-4" data-wu-mask="sk-ant-••••••••••••c42b">Anthropic · claude-sonnet</button>
              <button type="button" class="wu-model-btn" data-wu-model="gemini-2.5-flash" data-wu-mask="AIzaSy••••••••••••8xQ">Gemini · 2.5-flash</button>
            </div>
            <div class="wu-key-foot">
              <span>Active model: <strong data-wu-selected-model>gpt-4o-mini</strong></span>
              <span class="wu-chip dark">AES-256 encrypted</span>
            </div>
          </div>
        </div>
      </article>

      <article id="wu-aicall" class="wu-row flip">
        <div class="wu-copy">
          <div class="wu-head">
            <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg></div>
            <span class="wu-badge"><i></i>Coming soon</span>
            <span class="wu-num">04 / 09</span>
          </div>
          <h3>AI calling, <em>incoming and outgoing.</em></h3>
          <p>Let an AI voice assistant answer incoming customer calls 24/7 and place outgoing calls for order confirmations, reminders, and follow-ups.</p>
          <ul class="wu-points">
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Answers incoming WhatsApp calls automatically with zero wait</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Places outgoing confirmation and appointment reminder calls</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Delivers a short call summary straight to chat after hang-up</li>
          </ul>
          <p class="wu-row-price">Pricing is per message. Amounts are announced at launch.</p>
        </div>
        <div class="wu-visual">
          <div class="wu-sample-bar">
            <span class="wu-sample-tag">Sample data</span>
            <span class="wu-sample-meta">Incoming · Outgoing AI</span>
          </div>
          <div class="wu-card-dark">
            <div class="wu-call-top">
              <div class="wu-call-av">AI</div>
              <div class="wu-call-title">
                <b>Whape Voice Agent</b>
                <small>Live call · 01:12 · Outgoing COD check</small>
              </div>
              <span class="wu-chip dark" style="margin-left:auto">Live</span>
            </div>
            <div class="wu-ai-wave" aria-hidden="true">
              <span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span>
            </div>
            <div class="wu-transcript">
              <div class="wu-tr-line"><small>Whape AI</small>Hi Rahul, calling to confirm your cash-on-delivery order #4821 for today.</div>
              <div class="wu-tr-line me"><small>Customer</small>Yes, please deliver after 5 PM.</div>
            </div>
          </div>
          <div class="wu-summary-box">
            <b>Post-call summary</b>
            Order #4821 confirmed by customer. Delivery slot updated to 5–7 PM.
          </div>
        </div>
      </article>

      <article id="wu-voice" class="wu-row">
        <div class="wu-copy">
          <div class="wu-head">
            <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></div>
            <span class="wu-badge"><i></i>Coming soon</span>
            <span class="wu-num">05 / 09</span>
          </div>
          <h3>Voice notes, <em>sent and received.</em></h3>
          <p>Send voice notes through the API and receive customer voice notes cleanly — with automatic text transcripts for your team or AI.</p>
          <ul class="wu-points">
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Send voice notes directly from your app or API</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Receive incoming voice notes with audio URL and transcript</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Reply with text or a matching voice note</li>
          </ul>
          <p class="wu-row-price">Pricing is per message. Amounts are announced at launch.</p>
        </div>
        <div class="wu-visual">
          <div class="wu-sample-bar">
            <span class="wu-sample-tag">Sample data</span>
            <span class="wu-sample-meta">Audio + transcript</span>
          </div>
          <div class="wu-card-wa">
            <div class="wu-wa-head">
              <div class="wu-wa-av soft">R</div>
              <div class="wu-wa-meta"><b>Rohan Verma</b><small>Voice notes</small></div>
            </div>
            <div class="wu-wa-body">
              <div class="wu-msg">
                <div class="wu-vn" data-wu-vn>
                  <button type="button" class="wu-vn-play" aria-label="Toggle sample voice note">
                    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                  </button>
                  <div class="wu-vn-bars" aria-hidden="true">
                    <span style="height:6px"></span><span style="height:12px"></span><span style="height:18px"></span><span style="height:9px"></span><span style="height:20px"></span><span style="height:14px"></span><span style="height:8px"></span><span style="height:16px"></span><span style="height:11px"></span><span style="height:19px"></span><span style="height:10px"></span><span style="height:7px"></span><span style="height:15px"></span><span style="height:9px"></span>
                  </div>
                  <span class="wu-vn-dur">0:08</span>
                </div>
                <div class="wu-vn-tr"><small>Transcript</small>"Can you send the invoice on WhatsApp before 6 PM?"</div>
                <span class="wu-msg-time">10:12 AM</span>
              </div>
              <div class="wu-msg out">
                <div class="wu-vn" data-wu-vn>
                  <button type="button" class="wu-vn-play" aria-label="Toggle sample reply voice note">
                    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                  </button>
                  <div class="wu-vn-bars" aria-hidden="true">
                    <span style="height:8px"></span><span style="height:16px"></span><span style="height:11px"></span><span style="height:20px"></span><span style="height:15px"></span><span style="height:9px"></span><span style="height:17px"></span><span style="height:12px"></span><span style="height:19px"></span><span style="height:8px"></span><span style="height:14px"></span><span style="height:10px"></span><span style="height:13px"></span><span style="height:7px"></span>
                  </div>
                  <span class="wu-vn-dur">0:11</span>
                </div>
                <span class="wu-msg-time">10:12 AM · Voice reply</span>
              </div>
            </div>
          </div>
        </div>
      </article>

      <article id="wu-crm" class="wu-row flip">
        <div class="wu-copy">
          <div class="wu-head">
            <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></div>
            <span class="wu-badge"><i></i>Coming soon</span>
            <span class="wu-num">06 / 09</span>
          </div>
          <h3>CRM chats, <em>with product photos and customer details.</em></h3>
          <p>Connect your WhatsApp number, pick your business type, upload product photos and prices, auto-reply with the right photo, and view every customer's details alongside the chat.</p>
          <ul class="wu-points">
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Connect WhatsApp and pick your business type in minutes</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Add product photos and prices so Whape auto-replies with the right photo</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>See customer details, order history, and tags right next to the chat</li>
          </ul>
          <p class="wu-row-price">Pricing is per message. Amounts are announced at launch.</p>
        </div>
        <div class="wu-visual">
          <div class="wu-sample-bar">
            <span class="wu-sample-tag">Sample data</span>
            <span class="wu-sample-meta">WhatsApp Connected</span>
          </div>
          <div class="wu-crm-top">
            <span class="wu-chip">WhatsApp · +91 98765 00112</span>
            <span class="wu-chip neutral">Business type: Apparel Store</span>
          </div>
          <div class="wu-card-wa">
            <div class="wu-wa-body">
              <div class="wu-msg">Do you have the olive linen shirt in size L?<span class="wu-msg-time">11:04 AM</span></div>
              <div class="wu-msg out">
                Yes! Here is our Olive Linen Shirt in size L — ready to ship:
                <div class="wu-prod-card">
                  <div class="wu-prod-thumb" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>
                  </div>
                  <div class="wu-prod-info">
                    <b>Olive Linen Shirt · Size L</b>
                    <span>₹1,499</span>
                    <small>Auto-matched from product catalog</small>
                  </div>
                </div>
                <span class="wu-msg-time">11:04 AM</span>
              </div>
            </div>
          </div>
          <div class="wu-cust-strip">
            <div><small>Customer</small><b>Ananya Nair</b></div>
            <div><small>Location</small><b>Kochi, IN</b></div>
            <div><small>Past Orders</small><b>3 · Repeat VIP</b></div>
          </div>
        </div>
      </article>

      <article id="wu-team" class="wu-row">
        <div class="wu-copy">
          <div class="wu-head">
            <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div>
            <span class="wu-badge"><i></i>Coming soon</span>
            <span class="wu-num">07 / 09</span>
          </div>
          <h3>Team inbox, <em>assign work by phone number.</em></h3>
          <p>Admins add team members directly by phone number and assign customer chats or orders to the right person without sharing one phone.</p>
          <ul class="wu-points">
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Admin adds staff members using their phone number</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Assign chats and follow-ups to sales or support agents</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Track who is handling each customer in one view</li>
          </ul>
          <p class="wu-row-price">Pricing is per message. Amounts are announced at launch.</p>
        </div>
        <div class="wu-visual">
          <div class="wu-sample-bar">
            <span class="wu-sample-tag">Sample data</span>
            <span class="wu-sample-meta">3 team members</span>
          </div>
          <div class="wu-card">
            <div class="wu-team-add">
              <span>+91 98765 43210</span>
              <b>+ Add member</b>
            </div>
            <div class="wu-team-list">
              <div class="wu-member">
                <div class="wu-wa-av">S</div>
                <div class="wu-member-info"><b>Sarang (You)</b><small>+91 98470 11223 · Full access</small></div>
                <span class="wu-role admin">Admin</span>
              </div>
              <div class="wu-member">
                <div class="wu-wa-av green">P</div>
                <div class="wu-member-info"><b>Priya Menon</b><small>+91 98470 44556 · Assigned: Order #4821</small></div>
                <span class="wu-role">Support · 4 chats</span>
              </div>
              <div class="wu-member">
                <div class="wu-wa-av soft">A</div>
                <div class="wu-member-info"><b>Arjun Das</b><small>+91 98470 77889 · Assigned: Wholesale leads</small></div>
                <span class="wu-role">Sales · 6 chats</span>
              </div>
            </div>
          </div>
        </div>
      </article>

      <article id="wu-broadcast" class="wu-row flip">
        <div class="wu-copy">
          <div class="wu-head">
            <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg></div>
            <span class="wu-badge"><i></i>Coming soon</span>
            <span class="wu-num">08 / 09</span>
          </div>
          <h3>Broadcasts, <em>safe and opted-in only.</em></h3>
          <p>Reach opted-in customers with clear previews before sending, automatic STOP opt-out handling, and built-in daily sending limits.</p>
          <ul class="wu-points">
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Sends to opted-in customers only</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Live message preview before you hit send</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Automatic STOP to unsubscribe plus safe daily send limits</li>
          </ul>
          <p class="wu-row-price">Pricing is per message. Amounts are announced at launch.</p>
        </div>
        <div class="wu-visual">
          <div class="wu-sample-bar">
            <span class="wu-sample-tag">Sample data</span>
            <span class="wu-sample-meta">Campaign preview</span>
          </div>
          <div class="wu-card">
            <div class="wu-bc-meta">
              <span class="wu-chip">Opted-in only · 180 contacts</span>
              <span class="wu-chip neutral">STOP auto-unsubscribe</span>
            </div>
            <div class="wu-card-wa">
              <div class="wu-wa-body">
                <div class="wu-msg out">
                  <strong>Weekend Restock Live</strong><br />
                  Our Linen Collection is back in stock in all sizes. Order directly on WhatsApp.<br /><br />
                  <span style="color:#667781;font-size:11.5px;">Reply STOP anytime to unsubscribe.</span>
                  <span class="wu-msg-time">Preview · Ready to send</span>
                </div>
              </div>
            </div>
            <div class="wu-meter-wrap">
              <div class="wu-meter-top">
                <span>Daily broadcast limit</span>
                <b>180 / 500 used</b>
              </div>
              <div class="wu-meter" aria-label="180 of 500 daily limit used"><span></span></div>
            </div>
          </div>
        </div>
      </article>

      <article id="wu-community" class="wu-row">
        <div class="wu-copy">
          <div class="wu-head">
            <div class="wu-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="M10.4 7.6 6.6 16.4M13.6 7.6l3.8 8.8M8 19h8"/></svg></div>
            <span class="wu-badge"><i></i>Coming soon</span>
            <span class="wu-num">09 / 09</span>
          </div>
          <h3>Community, <em>share every new arrival.</em></h3>
          <p>Create your own WhatsApp community, invite buyers with a single link, and post new arrivals where your loyal customers already hang out.</p>
          <ul class="wu-points">
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Create and manage your brand community from Whape</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Invite customers with one shareable link</li>
            <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Post new arrivals and store announcements in seconds</li>
          </ul>
          <p class="wu-row-price">Pricing is per message. Amounts are announced at launch.</p>
        </div>
        <div class="wu-visual">
          <div class="wu-sample-bar">
            <span class="wu-sample-tag">Sample data</span>
            <span class="wu-sample-meta">312 members</span>
          </div>
          <div class="wu-card">
            <div class="wu-wa-head" style="padding:0 0 12px;border-bottom:1px solid var(--line);margin-bottom:12px;">
              <div class="wu-wa-av green">C</div>
              <div class="wu-wa-meta"><b>Whape Store VIP Community</b><small>Announcements · New Arrivals</small></div>
              <span class="wu-chip">Active</span>
            </div>
            <div class="wu-invite-box">
              <code data-wu-invite-link>https://chat.whatsapp.com/sample-whape-vip</code>
              <button type="button" class="wu-copy-btn" data-wu-copy-invite>Copy link</button>
            </div>
            <div class="wu-comm-post">
              <div class="wu-msg out">
                <strong>New Arrival · Summer Drop</strong><br />
                12 fresh linen styles just landed. Tap to view photos and prices in chat.
                <span class="wu-msg-time">Posted to 312 members · Just now</span>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>

    <div class="wu-foot">
      <p><strong>Pricing is per message.</strong> Amounts are announced at launch.</p>
      <a class="wu-btn" href="#upcoming">
        Back to top of roadmap
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>
      </a>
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

    const cleanups = [];

    // 1. Progressive scroll reveal
    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      root.classList.add('wu--js');
      const items = root.querySelectorAll('.wu-row, .wu-strip');
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('in');
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08 }
      );
      items.forEach((el) => {
        el.classList.add('wu-rv');
        io.observe(el);
      });
    }

    // 2. Smooth scroll & active roadmap jump link
    const navLinks = root.querySelectorAll('.wu-strip a[href^="#wu-"]');
    navLinks.forEach((link) => {
      const onClick = (e) => {
        const target = root.querySelector(link.getAttribute('href'));
        if (!target) return;
        e.preventDefault();
        navLinks.forEach((a) => a.classList.remove('is-active'));
        link.classList.add('is-active');
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      link.addEventListener('click', onClick);
      cleanups.push(() => link.removeEventListener('click', onClick));
    });

    // 3. Interactive sample model picker (Your API key preview)
    const modelBtns = root.querySelectorAll('[data-wu-model]');
    const modelOut = root.querySelector('[data-wu-selected-model]');
    const keyMask = root.querySelector('[data-wu-key-mask]');
    modelBtns.forEach((btn) => {
      const onClick = () => {
        modelBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (modelOut) modelOut.textContent = btn.getAttribute('data-wu-model') || '';
        if (keyMask) keyMask.textContent = btn.getAttribute('data-wu-mask') || '';
      };
      btn.addEventListener('click', onClick);
      cleanups.push(() => btn.removeEventListener('click', onClick));
    });

    // 4. Interactive sample voice note Play/Pause toggle
    const playBtns = root.querySelectorAll('[data-wu-vn] .wu-vn-play');
    playBtns.forEach((btn) => {
      const onClick = () => {
        const wrap = btn.closest('[data-wu-vn]');
        if (!wrap) return;
        const playing = wrap.classList.toggle('is-playing');
        btn.innerHTML = playing
          ? '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
      };
      btn.addEventListener('click', onClick);
      cleanups.push(() => btn.removeEventListener('click', onClick));
    });

    // 5. Interactive sample Community invite link copy button
    const copyBtn = root.querySelector('[data-wu-copy-invite]');
    const inviteEl = root.querySelector('[data-wu-invite-link]');
    if (copyBtn && inviteEl) {
      let timerId = null;
      const onClick = () => {
        const text = inviteEl.textContent || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(() => {});
        }
        copyBtn.textContent = 'Copied';
        clearTimeout(timerId);
        timerId = setTimeout(() => {
          copyBtn.textContent = 'Copy link';
        }, 1800);
      };
      copyBtn.addEventListener('click', onClick);
      cleanups.push(() => {
        copyBtn.removeEventListener('click', onClick);
        clearTimeout(timerId);
      });
    }

    return () => {
      if (io) io.disconnect();
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return <div ref={hostRef} dangerouslySetInnerHTML={{ __html: UPCOMING_HTML }} />;
}
