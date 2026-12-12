# Whape – Official Go SDK

Official Go library for the **Whape WhatsApp Developer Gateway**. Zero external dependencies (uses standard library `net/http` and `context`).

## Installation

```bash
go get github.com/psarang098-ship-it/whape-go
```

## Quick Start

```go
package main

import (
	"context"
	"fmt"
	"log"

	"github.com/psarang098-ship-it/whape-go"
)

func main() {
	client, err := whape.NewClient("wh_live_your_api_key_here")
	if err != nil {
		log.Fatal(err)
	}

	ctx := context.Background()

	// 1. Send direct WhatsApp message
	res, err := client.Send(ctx, "+919876543210", "Your OTP code is 847291.")
	if err != nil {
		log.Fatal(err)
	}
	fmt.Printf("Delivered! Message ID: %s\n", res.MessageID)

	// 2. Broadcast with Anti-Ban Pacing
	recipients := []string{"+919876543210", "+919876543211"}
	summary, err := client.Broadcast(ctx, recipients, "Webinar in 15 mins!", func(p whape.BroadcastProgress) {
		fmt.Printf("[%d%%] Sent to %s\n", p.Percent, p.CurrentRecipient)
	})
	if err != nil {
		log.Fatal(err)
	}
	fmt.Printf("Broadcast completed: %d sent, %d failed\n", summary.Sent, summary.Failed)
}
```
