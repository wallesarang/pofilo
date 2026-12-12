import fs from 'node:fs';
import path from 'node:path';

const CONFIG_PATH = path.resolve(process.cwd(), 'resend-config.json');

interface ResendConfig {
  apiKey: string;
  fromEmail: string;
}

class ResendManager {
  private apiKey = process.env.RESEND_API_KEY || '';
  private fromEmail = process.env.RESEND_FROM_EMAIL || 'THAROO <no-reply@tharoo.shop>';

  constructor() {
    this.loadSavedConfig();
  }

  private loadSavedConfig() {
    try {
      if (fs.existsSync(CONFIG_PATH)) {
        const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) as Partial<ResendConfig>;
        if (raw.apiKey) this.apiKey = raw.apiKey;
        if (raw.fromEmail) this.fromEmail = raw.fromEmail;
      }
    } catch {
      // ignore
    }
  }

  getStatus() {
    const maskedKey = this.apiKey
      ? `${this.apiKey.slice(0, 6)}...${this.apiKey.slice(-4)}`
      : null;
    return {
      configured: Boolean(this.apiKey),
      maskedKey,
      fromEmail: this.fromEmail,
    };
  }

  saveConfig(apiKey: string, fromEmail?: string) {
    if (apiKey.trim()) {
      this.apiKey = apiKey.trim();
    }
    if (fromEmail && fromEmail.trim()) {
      this.fromEmail = fromEmail.trim();
    }
    fs.writeFileSync(
      CONFIG_PATH,
      JSON.stringify({ apiKey: this.apiKey, fromEmail: this.fromEmail }, null, 2),
      'utf8'
    );
  }

  async sendEmail(params: {
    to: string;
    subject: string;
    html: string;
  }): Promise<{ ok: boolean; id?: string; error?: string }> {
    if (!this.apiKey) {
      return { ok: false, error: 'RESEND_API_KEY is not configured. Add it in the VPS panel or .env.' };
    }

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          from: this.fromEmail,
          to: [params.to],
          subject: params.subject,
          html: params.html,
        }),
        signal: AbortSignal.timeout(8000),
      });

      const data = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
      if (!res.ok) {
        return { ok: false, error: data?.message || `Resend returned HTTP ${res.status}` };
      }
      return { ok: true, id: data?.id };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to send email via Resend' };
    }
  }
}

export const resendManager = new ResendManager();
