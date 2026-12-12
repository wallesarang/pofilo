export interface AntiBanOptions {
  /** Enable human typing pacing & jitter (default: true) */
  enabled?: boolean;
  /** Minimum delay between sends in ms (default: 1500) */
  minDelayMs?: number;
  /** Maximum randomized cooldown jitter in ms (default: 3800) */
  maxDelayMs?: number;
  /** Simulate typing presence on WhatsApp before sending (default: true) */
  simulateTyping?: boolean;
}

export interface WhapeOptions {
  /** Custom API gateway URL (default: "https://wapi.5araang.in") */
  baseUrl?: string;
  /** Request timeout in milliseconds (default: 15000) */
  timeout?: number;
  /** Anti-ban protector settings */
  antiBan?: AntiBanOptions;
}

export interface SendMessagePayload {
  /** Recipient phone number with country code, e.g. "+919876543210" */
  to?: string;
  /** Alias for "to" */
  phone?: string;
  /** Text message content or OTP body */
  text?: string;
  /** Alias for "text" */
  message?: string;
}

export interface SendOptions {
  /** If true, enqueue in client strict anti-ban queue */
  queue?: boolean;
  /** Override typing simulation */
  simulateTyping?: boolean;
  minDelayMs?: number;
  maxDelayMs?: number;
}

export interface ChannelSendPayload {
  /** Channel JID or ID (e.g. "120363177995644671@newsletter") */
  channelId?: string;
  /** Alias for channelId */
  channel?: string;
  /** Text message content */
  text?: string;
  /** Alias for "text" */
  message?: string;
}

export interface BroadcastProgress {
  sent: number;
  failed: number;
  total: number;
  percent: number;
  currentRecipient: string;
  success: boolean;
  error?: string;
}

export interface BroadcastPayload {
  /** Array of recipient phone numbers or channel JIDs */
  recipients?: string[];
  /** Alias for recipients */
  phoneList?: string[];
  /** Message content */
  message?: string;
  /** Alias for message */
  text?: string;
  /** Realtime progress callback */
  onProgress?: (progress: BroadcastProgress) => void;
}

export interface BroadcastResult {
  success: boolean;
  total: number;
  sent: number;
  failed: number;
  durationMs: number;
  antiBanPaced: boolean;
  results: Array<{
    recipient: string;
    success: boolean;
    messageId?: string;
    error?: string;
  }>;
}

export interface SendMessageResponse {
  success: boolean;
  status: 'delivered' | 'queued' | 'sent';
  recipient: string;
  isChannel?: boolean;
  messageId: string;
  queueRemaining?: number;
  timestamp: string;
  quota?: {
    plan: string;
    dailyLimit: number;
    usedToday: number;
    remainingToday: number;
  };
}

export interface QuotaInfo {
  limit: number;
  usedToday: number;
  remainingToday: number;
  totalSent: number;
  plan: 'free' | 'pro' | string;
}

export interface GatewayStatusResponse {
  service: string;
  status: string;
  connectedNumber?: string | null;
  antiBanQueue?: {
    active: boolean;
    pending: number;
    processing: boolean;
    totalDispatched: number;
  };
  timestamp: string;
}

export interface QueueStats {
  pending: number;
  isProcessing: boolean;
  isPaused: boolean;
  completed: number;
  failed: number;
  totalDispatched: number;
}

export class WhapeError extends Error {
  status: number;
  details?: any;
  constructor(message: string, status?: number, details?: any);
}

export class WhapeQuotaExceededError extends WhapeError {}
export class WhapeAuthError extends WhapeError {}

export class WhapeQueue {
  size(): number;
  pause(): void;
  resume(): void;
  clear(reason?: string): { dropped: number };
  getStats(): QueueStats;
  add(payload: any): Promise<SendMessageResponse>;
  on(event: 'enqueue' | 'progress' | 'drain' | 'pause' | 'resume' | 'clear' | 'error', listener: Function): this;
}

export class Whape {
  apiKey: string;
  baseUrl: string;
  timeout: number;
  antiBan: AntiBanOptions;
  queue: WhapeQueue;
  channel: {
    send(payload: ChannelSendPayload, options?: SendOptions): Promise<SendMessageResponse>;
  };

  constructor(apiKey: string, options?: WhapeOptions);
  
  /**
   * Dispatch a WhatsApp message to any phone number
   */
  send(payload: SendMessagePayload, options?: SendOptions): Promise<SendMessageResponse>;

  /**
   * Transmit a message to a WhatsApp Channel / Newsletter
   */
  sendChannel(payload: ChannelSendPayload, options?: SendOptions): Promise<SendMessageResponse>;

  /**
   * Broadcast a message to a list of recipients with anti-ban pacing & progress tracking
   */
  broadcast(payload: BroadcastPayload, options?: { serverSide?: boolean; minDelayMs?: number; maxDelayMs?: number }): Promise<BroadcastResult>;

  /**
   * Get server-side anti-ban queue status
   */
  getQueueStatus(): Promise<{ success: boolean; queue: any; antiBan: any }>;

  /**
   * Check your current daily message quota and usage
   */
  getQuota(): Promise<QuotaInfo>;

  /**
   * Check gateway connection status
   */
  getStatus(): Promise<GatewayStatusResponse>;
}

export default Whape;
