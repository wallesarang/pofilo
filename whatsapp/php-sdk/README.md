# Whape – Official PHP SDK

Official lightweight PHP SDK for the **Whape WhatsApp Developer Gateway**. Zero external dependencies (uses native `curl` and `json`).

## Installation

```bash
composer require whape/whape-sdk
```

## Quick Start

```php
use Whape\Whape;

$whape = new Whape('wh_live_your_api_key_here');

// 1. Send direct WhatsApp message or OTP
$response = $whape->send('+919876543210', 'Your verification code is 847291.');
print_r($response);

// 2. Broadcast with Anti-Ban Pacing
$whape->broadcast(
    ['+919876543210', '+919876543211'],
    'Webinar starts in 15 minutes!',
    function ($p) {
        echo "[{$p['percent']}%] Sent to {$p['currentRecipient']}\n";
    }
);

// 3. Post to WhatsApp Channel / Newsletter
$whape->sendChannel('120363177995644671@newsletter', 'Version 2.0 release announcement!');
```
