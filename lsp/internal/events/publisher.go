// Package events tells what happened in the service, to whoever listens:
// services only publish, never wait, and never know the broker.
package events

// --- CODE ---

// Publisher publishes events, without waiting and without ever failing.
type Publisher interface {

	// Publish tells that something happened, e.g. "lsp.session.ended";
	// data is what json makes of it, in snake_case.
	Publish(name string, data any)

	// Close waits for the events being published, then lets the broker go.
	Close()
}
