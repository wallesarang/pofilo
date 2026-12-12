<?php

namespace Whape\Exceptions;

use Exception;

class WhapeException extends Exception
{
    protected ?array $details;

    public function __construct(string $message, int $code = 500, ?array $details = null)
    {
        parent::__construct($message, $code);
        $this->details = $details;
    }

    public function getDetails(): ?array
    {
        return $this->details;
    }
}

class WhapeAuthException extends WhapeException
{
    public function __construct(string $message = "Invalid or missing Whape API key", ?array $details = null)
    {
        parent::__construct($message, 401, $details);
    }
}

class WhapeQuotaExceededException extends WhapeException
{
    public function __construct(string $message = "Daily message quota exceeded", ?array $details = null)
    {
        parent::__construct($message, 429, $details);
    }
}

class WhapeValidationException extends WhapeException
{
    public function __construct(string $message, ?array $details = null)
    {
        parent::__construct($message, 400, $details);
    }
}
