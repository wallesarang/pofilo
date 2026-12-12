# Whape – Official Flutter & Dart SDK

Official client library for the **Whape WhatsApp Developer Gateway** for Flutter and Dart applications (Android, iOS, Web, Desktop, Server).

## Installation

Add to your `pubspec.yaml`:

```yaml
dependencies:
  whape: ^1.0.0
```

Or via command line:

```bash
flutter pub add whape
```

## Quick Start

```dart
import 'package:whape/whape.dart';

void main() async {
  final whape = Whape('wh_live_your_api_key_here');

  // 1. Send direct WhatsApp OTP or notification
  final response = await whape.send(
    to: '+919876543210',
    text: 'Your verification code is 847291. Valid for 10 minutes.',
  );
  print('Message ID: ${response['messageId']}');

  // 2. Broadcast with Anti-Ban Pacing
  final summary = await whape.broadcast(
    recipients: ['+919876543210', '+919876543211'],
    message: 'Webinar starts in 15 minutes!',
    onProgress: (p) => print('[${p.percent}%] Sent to ${p.currentRecipient}'),
  );
  print('Completed: ${summary['sent']} sent, ${summary['failed']} failed');

  // 3. Post to WhatsApp Channel
  await whape.sendChannel(
    channelId: '120363177995644671@newsletter',
    text: 'Version 2.0 release announcement!',
  );
}
```
