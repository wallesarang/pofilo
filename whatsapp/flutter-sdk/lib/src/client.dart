import 'dart:convert';
import 'dart:math';
import 'package:http/http.dart' as http;
import 'exceptions.dart';

class AntiBanConfig {
  final bool enabled;
  final int minDelayMs;
  final int maxDelayMs;
  final bool simulateTyping;

  const AntiBanConfig({
    this.enabled = true,
    this.minDelayMs = 1500,
    this.maxDelayMs = 3800,
    this.simulateTyping = true,
  });
}

class BroadcastProgress {
  final int sent;
  final int failed;
  final int total;
  final int percent;
  final String currentRecipient;
  final bool success;

  BroadcastProgress({
    required this.sent,
    required this.failed,
    required this.total,
    required this.percent,
    required this.currentRecipient,
    required this.success,
  });
}

class Whape {
  final String apiKey;
  final String baseUrl;
  final AntiBanConfig antiBan;
  final http.Client _client;

  Whape(
    this.apiKey, {
    String? baseUrl,
    this.antiBan = const AntiBanConfig(),
    http.Client? customClient,
  })  : baseUrl = (baseUrl ?? 'https://wapi.5araang.in').replaceAll(RegExp(r'/+$'), ''),
        _client = customClient ?? http.Client() {
    if (apiKey.trim().isEmpty) {
      throw WhapeAuthException('A valid Whape API key is required.');
    }
  }

  Future<Map<String, dynamic>> _request(
    String endpoint,
    String method, [
    Map<String, dynamic>? body,
  ]) async {
    final cleanEndpoint = endpoint.startsWith('/') ? endpoint : '/$endpoint';
    final uri = Uri.parse('$baseUrl$cleanEndpoint');

    final headers = {
      'X-API-Key': apiKey,
      'Accept': 'application/json',
      'User-Agent': 'whape-flutter-sdk/1.0.0',
    };

    if (body != null) {
      headers['Content-Type'] = 'application/json';
    }

    http.Response response;
    try {
      if (method == 'POST') {
        response = await _client.post(uri, headers: headers, body: body != null ? jsonEncode(body) : null);
      } else {
        response = await _client.get(uri, headers: headers);
      }
    } catch (e) {
      throw WhapeException('Network error connecting to Whape gateway: $e');
    }

    Map<String, dynamic> json = {};
    try {
      json = jsonDecode(response.body) as Map<String, dynamic>;
    } catch (_) {}

    if (response.statusCode >= 400) {
      final error = json['error'] ?? json['message'] ?? 'HTTP ${response.statusCode}';
      if (response.statusCode == 401 || response.statusCode == 403) {
        throw WhapeAuthException(error, json);
      }
      if (response.statusCode == 429) {
        throw WhapeQuotaExceededException(error, json);
      }
      if (response.statusCode == 400) {
        throw WhapeValidationException(error, json);
      }
      throw WhapeException(error, statusCode: response.statusCode, details: json);
    }

    return json;
  }

  /// Send a WhatsApp text message or OTP code
  Future<Map<String, dynamic>> send({
    required String to,
    required String text,
    bool? simulateTyping,
  }) async {
    final recipient = to.trim();
    final message = text.trim();

    if (recipient.isEmpty) throw WhapeValidationException('Recipient phone is required.');
    if (message.isEmpty) throw WhapeValidationException('Message text is required.');

    final payload = {
      'phone': recipient,
      'message': message,
      'options': {
        'simulateTyping': simulateTyping ?? antiBan.simulateTyping,
        'minDelayMs': antiBan.minDelayMs,
        'maxDelayMs': antiBan.maxDelayMs,
      }
    };

    return await _request('/api/v1/send', 'POST', payload);
  }

  /// Post directly to a WhatsApp Channel or Newsletter
  Future<Map<String, dynamic>> sendChannel({
    required String channelId,
    required String text,
  }) async {
    var chan = channelId.trim();
    if (!chan.endsWith('@newsletter')) {
      chan = '$chan@newsletter';
    }

    final payload = {
      'channelId': chan,
      'message': text.trim(),
    };

    return await _request('/api/v1/channel/send', 'POST', payload);
  }

  /// Broadcast messages to multiple contacts with human anti-ban pacing
  Future<Map<String, dynamic>> broadcast({
    required List<String> recipients,
    required String message,
    void Function(BroadcastProgress progress)? onProgress,
  }) async {
    if (recipients.isEmpty) {
      throw WhapeValidationException('Recipients list cannot be empty.');
    }

    final total = recipients.length;
    var sent = 0;
    var failed = 0;
    final results = <Map<String, dynamic>>[];
    final random = Random();

    for (var i = 0; i < total; i++) {
      final phone = recipients[i].trim();
      try {
        final isChan = phone.endsWith('@newsletter');
        final res = isChan
            ? await sendChannel(channelId: phone, text: message)
            : await send(to: phone, text: message);

        sent++;
        results.add({'recipient': phone, 'success': true, 'messageId': res['messageId']});

        onProgress?.call(BroadcastProgress(
          sent: sent,
          failed: failed,
          total: total,
          percent: (((i + 1) / total) * 100).round(),
          currentRecipient: phone,
          success: true,
        ));
      } catch (e) {
        failed++;
        results.add({'recipient': phone, 'success': false, 'error': e.toString()});

        onProgress?.call(BroadcastProgress(
          sent: sent,
          failed: failed,
          total: total,
          percent: (((i + 1) / total) * 100).round(),
          currentRecipient: phone,
          success: false,
        ));
      }

      if (i < total - 1 && antiBan.enabled) {
        final delayMs = random.nextInt(antiBan.maxDelayMs - antiBan.minDelayMs + 1) + antiBan.minDelayMs;
        await Future.delayed(Duration(milliseconds: delayMs));
      }
    }

    return {
      'success': failed == 0,
      'total': total,
      'sent': sent,
      'failed': failed,
      'results': results,
    };
  }

  /// Fetch daily remaining limits and quota
  Future<Map<String, dynamic>> getQuota() async {
    final res = await _request('/api/user/stats', 'GET');
    final limit = (res['limit'] ?? res['today']?['limit'] ?? 200) as num;
    final used = (res['usedToday'] ?? res['today']?['sent'] ?? 0) as num;
    final remaining = (res['remainingToday'] as num?) ?? max<num>(0, limit - used);

    return {
      'limit': limit,
      'usedToday': used,
      'remainingToday': remaining,
      'totalSent': res['totalSent'] ?? 0,
      'plan': res['profile']?['plan'] ?? 'pro',
    };
  }

  /// Dispose HTTP resources
  void close() {
    _client.close();
  }
}
