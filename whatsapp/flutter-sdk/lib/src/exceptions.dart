class WhapeException implements Exception {
  final String message;
  final int statusCode;
  final Map<String, dynamic>? details;

  WhapeException(this.message, {this.statusCode = 500, this.details});

  @override
  String toString() => 'WhapeException [$statusCode]: $message';
}

class WhapeAuthException extends WhapeException {
  WhapeAuthException([String message = 'Invalid or missing API key', Map<String, dynamic>? details])
      : super(message, statusCode: 401, details: details);
}

class WhapeQuotaExceededException extends WhapeException {
  WhapeQuotaExceededException([String message = 'Daily message quota exceeded', Map<String, dynamic>? details])
      : super(message, statusCode: 429, details: details);
}

class WhapeValidationException extends WhapeException {
  WhapeValidationException(String message, [Map<String, dynamic>? details])
      : super(message, statusCode: 400, details: details);
}
