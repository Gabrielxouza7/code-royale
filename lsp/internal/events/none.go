package events

// --- CODE ---

// None drops every event: used when no broker is configured.
type None struct{}

// Publish drops the event.
func (None) Publish(string, any) {}

// Close has nothing to close.
func (None) Close() {}
