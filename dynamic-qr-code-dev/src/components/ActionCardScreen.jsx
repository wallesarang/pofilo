import React, { useState, useEffect } from 'react';
import {
  Mail,
  Send,
  Copy,
  Check,
  ExternalLink,
  Phone,
  MessageSquare,
  Wifi,
  User,
  ArrowLeft,
  Sparkles,
  Lock,
  Download,
  FileText
} from 'lucide-react';
import VCardProfileScreen from './VCardProfileScreen';

export default function ActionCardScreen({ actionData, onGoHome }) {
  const [copiedKey, setCopiedKey] = useState(null);

  const { type, forwardTarget, title } = actionData || {};

  // If vCard action, render modern full-featured Digital Profile Website
  if (type === 'vcard') {
    return (
      <VCardProfileScreen
        vcardData={actionData}
        slug={actionData?.slug}
        onGoHome={onGoHome}
      />
    );
  }

  // Safe native protocol launcher via invisible anchor on explicit user click
  const launchNativeProtocol = (uri) => {
    if (!uri) return;
    try {
      const a = document.createElement('a');
      a.href = uri;
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      try {
        window.location.href = uri;
      } catch { }
    }
  };

  const copyToClipboard = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
    }
  };

  const downloadVCard = (vcardString, filename = 'contact.vcf') => {
    const blob = new Blob([vcardString], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Gmail Web Compose Link
  const getGmailWebLink = (to, subject, body) => {
    const p = new URLSearchParams();
    p.set('view', 'cm');
    p.set('fs', '1');
    if (to) p.set('to', to);
    if (subject) p.set('su', subject);
    if (body) p.set('body', body);
    return `https://mail.google.com/mail/?${p.toString()}`;
  };

  // Outlook Web Compose Link
  const getOutlookWebLink = (to, subject, body) => {
    const p = new URLSearchParams();
    if (to) p.set('to', to);
    if (subject) p.set('subject', subject);
    if (body) p.set('body', body);
    return `https://outlook.live.com/mail/0/deeplink/compose?${p.toString()}`;
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 16px',
      background: 'radial-gradient(ellipse at top, #1e293b 0%, #0f172a 60%, #020617 100%)',
      color: '#f8fafc',
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif'
    }}>
      <div style={{
        maxWidth: '480px',
        width: '100%',
        background: '#111111',
        border: '1px solid #292929',
        borderRadius: '16px',
        overflow: 'hidden'
      }}>
        {/* Top Header Bar */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid #292929',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#171717'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: '#22c55e',
            }} />
            <span style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.04em', color: '#94a3b8', textTransform: 'uppercase' }}>
              QRWALLA Dynamic Action
            </span>
          </div>
          {onGoHome && (
            <button
              onClick={onGoHome}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '12px',
                padding: '4px 8px',
                borderRadius: '6px',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#f8fafc')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
            >
              <ArrowLeft size={14} /> Home
            </button>
          )}
        </div>

        {/* Card Body */}
        <div style={{ padding: '28px 24px' }}>
          {/* EMAIL VIEW */}
          {type === 'email' && (
            <div>
              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <div style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '20px',
                  background: 'linear-gradient(135deg, #6366f1 0%, #3b82f6 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px',
                }}>
                  <Mail size={32} color="#ffffff" />
                </div>
                <h1 style={{ fontSize: '22px', fontWeight: 700, margin: '0 0 6px', color: '#ffffff' }}>
                  {title || 'Send Email'}
                </h1>
                <p style={{ fontSize: '14px', color: '#94a3b8', margin: 0 }}>
                  Ready to compose an email message
                </p>
              </div>

              {/* Email Details Card */}
              <div style={{
                background: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '16px',
                padding: '16px',
                marginBottom: '20px'
              }}>
                <div style={{ marginBottom: actionData.subject || actionData.body ? '12px' : 0 }}>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600, letterSpacing: '0.05em', marginBottom: '4px' }}>
                    Recipient Email
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontSize: '15px', fontWeight: 600, color: '#f8fafc', wordBreak: 'break-all' }}>
                      {actionData.to || 'No recipient specified'}
                    </span>
                    {actionData.to && (
                      <button
                        onClick={() => copyToClipboard(actionData.to, 'to')}
                        style={{
                          background: 'rgba(255, 255, 255, 0.08)',
                          border: 'none',
                          color: copiedKey === 'to' ? '#10b981' : '#cbd5e1',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '12px',
                          flexShrink: 0
                        }}
                      >
                        {copiedKey === 'to' ? <Check size={13} /> : <Copy size={13} />}
                        {copiedKey === 'to' ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </div>
                </div>

                {actionData.subject && (
                  <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600, letterSpacing: '0.05em', marginBottom: '2px' }}>
                      Subject
                    </div>
                    <div style={{ fontSize: '14px', color: '#cbd5e1', fontWeight: 500 }}>
                      {actionData.subject}
                    </div>
                  </div>
                )}

                {actionData.body && (
                  <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600, letterSpacing: '0.05em', marginBottom: '2px' }}>
                      Message Preview
                    </div>
                    <div style={{ fontSize: '13px', color: '#94a3b8', whiteSpace: 'pre-wrap', maxHeight: '100px', overflowY: 'auto' }}>
                      {actionData.body}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {/* 1. Primary Default Mail App */}
                <button
                  onClick={() => launchNativeProtocol(forwardTarget)}
                  style={{
                    background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                    color: '#ffffff',
                    border: 'none',
                    padding: '14px 20px',
                    borderRadius: '12px',
                    fontWeight: 600,
                    fontSize: '15px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    transition: 'transform 0.15s ease'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
                  onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
                >
                  <Send size={18} /> Open Email App
                </button>

                {/* 2. Web Gmail Direct Compose */}
                <a
                  href={getGmailWebLink(actionData.to, actionData.subject, actionData.body)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    background: 'rgba(255, 255, 255, 0.06)',
                    color: '#f8fafc',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    padding: '12px 18px',
                    borderRadius: '12px',
                    fontWeight: 500,
                    fontSize: '14px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    textDecoration: 'none',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.2)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.12)';
                  }}
                >
                  <ExternalLink size={16} /> Compose in Gmail (Web)
                </a>

                {/* 3. Web Outlook Direct Compose */}
                <a
                  href={getOutlookWebLink(actionData.to, actionData.subject, actionData.body)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    background: 'transparent',
                    color: '#94a3b8',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    padding: '10px 16px',
                    borderRadius: '12px',
                    fontWeight: 500,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    textDecoration: 'none'
                  }}
                >
                  <ExternalLink size={14} /> Compose in Outlook (Web)
                </a>
              </div>
            </div>
          )}

          {/* PHONE VIEW */}
          {type === 'phone' && (
            <div>
              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <div style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '20px',
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px',
                }}>
                  <Phone size={32} color="#ffffff" />
                </div>
                <h1 style={{ fontSize: '22px', fontWeight: 700, margin: '0 0 6px', color: '#ffffff' }}>
                  {title || 'Call Phone Number'}
                </h1>
                <p style={{ fontSize: '14px', color: '#94a3b8', margin: 0 }}>
                  Ready to place a phone call
                </p>
              </div>

              <div style={{
                background: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '16px',
                padding: '20px',
                textAlign: 'center',
                marginBottom: '20px'
              }}>
                <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600, letterSpacing: '0.05em', marginBottom: '6px' }}>
                  Phone Number
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc', letterSpacing: '0.03em' }}>
                  {actionData.phone || 'No number'}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button
                  onClick={() => launchNativeProtocol(forwardTarget)}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    border: 'none',
                    padding: '14px 20px',
                    borderRadius: '12px',
                    fontWeight: 600,
                    fontSize: '15px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px'
                  }}
                >
                  <Phone size={18} /> Call Now
                </button>
                <button
                  onClick={() => copyToClipboard(actionData.phone, 'phone')}
                  style={{
                    background: 'rgba(255, 255, 255, 0.06)',
                    color: '#f8fafc',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    padding: '12px 18px',
                    borderRadius: '12px',
                    fontWeight: 500,
                    fontSize: '14px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px'
                  }}
                >
                  {copiedKey === 'phone' ? <Check size={16} color="#10b981" /> : <Copy size={16} />}
                  {copiedKey === 'phone' ? 'Phone Number Copied' : 'Copy Phone Number'}
                </button>
              </div>
            </div>
          )}

          {/* SMS VIEW */}
          {type === 'sms' && (
            <div>
              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <div style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '20px',
                  background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px'
                }}>
                  <MessageSquare size={32} color="#ffffff" />
                </div>
                <h1 style={{ fontSize: '22px', fontWeight: 700, margin: '0 0 6px', color: '#ffffff' }}>
                  {title || 'Send SMS Message'}
                </h1>
              </div>

              <div style={{
                background: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '16px',
                padding: '16px',
                marginBottom: '20px'
              }}>
                <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600, marginBottom: '4px' }}>
                  Send To
                </div>
                <div style={{ fontSize: '16px', fontWeight: 600, color: '#f8fafc', marginBottom: '12px' }}>
                  {actionData.phone || 'No recipient'}
                </div>
                {actionData.message && (
                  <div>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600, marginBottom: '4px' }}>
                      Prefilled Message
                    </div>
                    <div style={{ fontSize: '13px', color: '#94a3b8' }}>{actionData.message}</div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button
                  onClick={() => launchNativeProtocol(forwardTarget)}
                  style={{
                    background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                    color: '#ffffff',
                    border: 'none',
                    padding: '14px 20px',
                    borderRadius: '12px',
                    fontWeight: 600,
                    fontSize: '15px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px'
                  }}
                >
                  <MessageSquare size={18} /> Open Messaging App
                </button>
              </div>
            </div>
          )}

          {/* WI-FI VIEW */}
          {type === 'wifi' && (
            <div>
              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <div style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '20px',
                  background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px'
                }}>
                  <Wifi size={32} color="#ffffff" />
                </div>
                <h1 style={{ fontSize: '22px', fontWeight: 700, margin: '0 0 6px', color: '#ffffff' }}>
                  {title || 'Wi-Fi Network'}
                </h1>
              </div>

              <div style={{
                background: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '16px',
                padding: '16px',
                marginBottom: '20px'
              }}>
                <div style={{ marginBottom: '12px' }}>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600, marginBottom: '2px' }}>
                    Network SSID
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc' }}>
                    {actionData.ssid || 'Unknown Network'}
                  </div>
                </div>
                {actionData.password && (
                  <div>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600, marginBottom: '4px' }}>
                      Password
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <code style={{ fontSize: '15px', color: '#a7f3d0', background: 'rgba(16, 185, 129, 0.1)', padding: '4px 8px', borderRadius: '6px' }}>
                        {actionData.password}
                      </code>
                      <button
                        onClick={() => copyToClipboard(actionData.password, 'wifi_pass')}
                        style={{
                          background: 'rgba(255, 255, 255, 0.08)',
                          border: 'none',
                          color: copiedKey === 'wifi_pass' ? '#10b981' : '#cbd5e1',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '12px'
                        }}
                      >
                        {copiedKey === 'wifi_pass' ? <Check size={13} /> : <Copy size={13} />}
                        {copiedKey === 'wifi_pass' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VCARD VIEW */}
          {type === 'vcard' && (
            <div>
              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <div style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '20px',
                  background: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px'
                }}>
                  <User size={32} color="#ffffff" />
                </div>
                <h1 style={{ fontSize: '22px', fontWeight: 700, margin: '0 0 6px', color: '#ffffff' }}>
                  {actionData.fullName || title || 'Contact Card'}
                </h1>
                {actionData.org && (
                  <p style={{ fontSize: '14px', color: '#94a3b8', margin: 0 }}>{actionData.org}</p>
                )}
              </div>

              <div style={{
                background: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '16px',
                padding: '16px',
                marginBottom: '20px'
              }}>
                {actionData.phone && (
                  <div style={{ marginBottom: '10px' }}>
                    <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Phone</div>
                    <div style={{ fontSize: '15px', color: '#f8fafc', fontWeight: 600 }}>{actionData.phone}</div>
                  </div>
                )}
                {actionData.email && (
                  <div>
                    <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Email</div>
                    <div style={{ fontSize: '15px', color: '#f8fafc', fontWeight: 600 }}>{actionData.email}</div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button
                  onClick={() => downloadVCard(forwardTarget, `${actionData.fullName || 'contact'}.vcf`)}
                  style={{
                    background: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
                    color: '#ffffff',
                    border: 'none',
                    padding: '14px 20px',
                    borderRadius: '12px',
                    fontWeight: 600,
                    fontSize: '15px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px'
                  }}
                >
                  <Download size={18} /> Save Contact Card (.vcf)
                </button>
              </div>
            </div>
          )}

          {/* TEXT NOTE VIEW */}
          {type === 'text' && (
            <div>
              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <div style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '20px',
                  background: 'linear-gradient(135deg, #64748b 0%, #475569 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px'
                }}>
                  <FileText size={32} color="#ffffff" />
                </div>
                <h1 style={{ fontSize: '22px', fontWeight: 700, margin: '0 0 6px', color: '#ffffff' }}>
                  {title || 'Text Note'}
                </h1>
              </div>

              <div style={{
                background: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '16px',
                padding: '16px',
                marginBottom: '20px',
                whiteSpace: 'pre-wrap',
                fontSize: '14px',
                color: '#cbd5e1',
                maxHeight: '200px',
                overflowY: 'auto'
              }}>
                {actionData.text || forwardTarget}
              </div>

              <button
                onClick={() => copyToClipboard(actionData.text || forwardTarget, 'text_content')}
                style={{
                  width: '100%',
                  background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                  color: '#ffffff',
                  border: 'none',
                  padding: '14px 20px',
                  borderRadius: '12px',
                  fontWeight: 600,
                  fontSize: '15px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px'
                }}
              >
                {copiedKey === 'text_content' ? <Check size={18} /> : <Copy size={18} />}
                {copiedKey === 'text_content' ? 'Copied to Clipboard' : 'Copy Text'}
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '14px 24px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          textAlign: 'center',
          background: 'rgba(15, 23, 42, 0.3)'
        }}>
          <p style={{ margin: 0, fontSize: '12px', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <Sparkles size={12} color="var(--accent-primary, #22C55E)" /> Powered by QRWALLA.in
          </p>
        </div>
      </div>
    </div>
  );
}
