<?php

namespace Whape;

use Whape\Exceptions\WhapeAuthException;
use Whape\Exceptions\WhapeException;
use Whape\Exceptions\WhapeQuotaExceededException;
use Whape\Exceptions\WhapeValidationException;

class Whape
{
    private string $apiKey;
    private string $baseUrl;
    private float $timeout;
    private array $antiBan;

    public function __construct(string $apiKey, array $options = [])
    {
        $this->apiKey = trim($apiKey);
        if (empty($this->apiKey)) {
            throw new WhapeAuthException("A valid Whape API key is required. (e.g. wh_live_...)");
        }

        $this->baseUrl = rtrim($options['baseUrl'] ?? 'https://wapi.5araang.in', '/');
        $this->timeout = (float)($options['timeout'] ?? 15.0);

        $this->antiBan = [
            'enabled' => $options['antiBan']['enabled'] ?? true,
            'minDelayMs' => $options['antiBan']['minDelayMs'] ?? 1500,
            'maxDelayMs' => $options['antiBan']['maxDelayMs'] ?? 3800,
            'simulateTyping' => $options['antiBan']['simulateTyping'] ?? true,
        ];
    }

    private function request(string $endpoint, string $method = 'GET', ?array $data = null): array
    {
        $url = $this->baseUrl . '/' . ltrim($endpoint, '/');
        $ch = curl_init($url);

        $headers = [
            'X-API-Key: ' . $this->apiKey,
            'Accept: application/json',
            'User-Agent: whape-php-sdk/1.0.0',
        ];

        if ($data !== null) {
            $headers[] = 'Content-Type: application/json';
            $payload = json_encode($data);
            curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
        }

        curl_setopt($ch, CURLOPT_CUSTOMREQUEST, strtoupper($method));
        curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, $this->timeout);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);

        if ($response === false) {
            throw new WhapeException("Network error reaching Whape gateway: " . $curlError, 500);
        }

        $json = json_decode($response, true) ?: [];

        if ($httpCode >= 400) {
            $errorMsg = $json['error'] ?? $json['message'] ?? "HTTP error: {$httpCode}";
            if ($httpCode === 401 || $httpCode === 403) {
                throw new WhapeAuthException($errorMsg, $json);
            }
            if ($httpCode === 429) {
                throw new WhapeQuotaExceededException($errorMsg, $json);
            }
            if ($httpCode === 400) {
                throw new WhapeValidationException($errorMsg, $json);
            }
            throw new WhapeException($errorMsg, $httpCode, $json);
        }

        return $json;
    }

    /**
     * Send direct WhatsApp message or OTP
     */
    public function send(string $to, string $text, array $options = []): array
    {
        $recipient = trim($to);
        $message = trim($text);

        if (empty($recipient)) {
            throw new WhapeValidationException("Recipient phone number cannot be empty.");
        }
        if (empty($message)) {
            throw new WhapeValidationException("Message body text cannot be empty.");
        }

        $payload = [
            'phone' => $recipient,
            'message' => $message,
            'options' => [
                'simulateTyping' => $options['simulateTyping'] ?? $this->antiBan['simulateTyping'],
                'minDelayMs' => $options['minDelayMs'] ?? $this->antiBan['minDelayMs'],
                'maxDelayMs' => $options['maxDelayMs'] ?? $this->antiBan['maxDelayMs'],
            ],
        ];

        return $this->request('/api/v1/send', 'POST', $payload);
    }

    /**
     * Post to a WhatsApp Channel / Newsletter
     */
    public function sendChannel(string $channelId, string $text, array $options = []): array
    {
        $channel = trim($channelId);
        $message = trim($text);

        if (empty($channel)) {
            throw new WhapeValidationException("Channel ID cannot be empty.");
        }
        if (empty($message)) {
            throw new WhapeValidationException("Message text cannot be empty.");
        }

        $channelJid = str_ends_with($channel, '@newsletter') ? $channel : $channel . '@newsletter';

        return $this->request('/api/v1/channel/send', 'POST', [
            'channelId' => $channelJid,
            'message' => $message,
        ]);
    }

    /**
     * Safe broadcast with Anti-Ban cooldown delays
     */
    public function broadcast(array $recipients, string $message, ?callable $onProgress = null): array
    {
        if (empty($recipients)) {
            throw new WhapeValidationException("Recipients list cannot be empty.");
        }

        $total = count($recipients);
        $sent = 0;
        $failed = 0;
        $results = [];

        foreach ($recipients as $idx => $recipient) {
            $phone = trim($recipient);
            try {
                $isChan = str_ends_with($phone, '@newsletter');
                $res = $isChan ? $this->sendChannel($phone, $message) : $this->send($phone, $message);
                $sent++;
                $results[] = ['recipient' => $phone, 'success' => true, 'messageId' => $res['messageId'] ?? null];

                if ($onProgress) {
                    $onProgress([
                        'sent' => $sent,
                        'failed' => $failed,
                        'total' => $total,
                        'percent' => (int)(($idx + 1) / $total * 100),
                        'currentRecipient' => $phone,
                        'success' => true,
                    ]);
                }
            } catch (\Exception $e) {
                $failed++;
                $results[] = ['recipient' => $phone, 'success' => false, 'error' => $e->getMessage()];

                if ($onProgress) {
                    $onProgress([
                        'sent' => $sent,
                        'failed' => $failed,
                        'total' => $total,
                        'percent' => (int)(($idx + 1) / $total * 100),
                        'currentRecipient' => $phone,
                        'success' => false,
                        'error' => $e->getMessage(),
                    ]);
                }
            }

            // Anti-ban randomized delay
            if ($idx < $total - 1 && $this->antiBan['enabled']) {
                $delayUs = rand($this->antiBan['minDelayMs'] * 1000, $this->antiBan['maxDelayMs'] * 1000);
                usleep($delayUs);
            }
        }

        return [
            'success' => $failed === 0,
            'total' => $total,
            'sent' => $sent,
            'failed' => $failed,
            'results' => $results,
        ];
    }

    /**
     * Check real-time daily quota and remaining credits
     */
    public function getQuota(): array
    {
        $res = $this->request('/api/user/stats', 'GET');
        $limit = $res['limit'] ?? $res['today']['limit'] ?? 200;
        $used = $res['usedToday'] ?? $res['today']['sent'] ?? 0;

        return [
            'limit' => $limit,
            'usedToday' => $used,
            'remainingToday' => max(0, $limit - $used),
            'totalSent' => $res['totalSent'] ?? 0,
            'plan' => $res['profile']['plan'] ?? 'pro',
        ];
    }

    /**
     * Check gateway status or message delivery confirmation
     */
    public function getStatus(?string $messageId = null): array
    {
        $endpoint = $messageId ? "/api/v1/status/{$messageId}" : "/api/v1/status";
        return $this->request($endpoint, 'GET');
    }
}
