package server

// --- IMPORTS ---
import (
	"errors"
	"io"
	"log/slog"
	"sync"
	"testing"
	"time"

	"code-royale/lsp/internal/session"
	"code-royale/lsp/internal/ticket"
)

// --- CODE ---

// recorder keeps what is published, for the tests to read.
type recorder struct {
	mu        sync.Mutex
	names     []string
	published []any
}

// Publish keeps the event.
func (r *recorder) Publish(name string, data any) {

	r.mu.Lock()
	defer r.mu.Unlock()

	r.names = append(r.names, name)
	r.published = append(r.published, data)
}

// Close has nothing to close.
func (r *recorder) Close() {}

// ended emits the event and returns what it published.
func ended(t *testing.T, event *sessionEvent) sessionEnded {

	t.Helper()

	published := &recorder{}
	event.emit(slog.New(slog.NewJSONHandler(io.Discard, nil)), published)

	if len(published.names) != 1 || published.names[0] != "lsp.session.ended" {
		t.Fatalf("published %v", published.names)
	}

	return published.published[0].(sessionEnded)
}

// TestRefusedSessionIsPublished publishes a player's refusal, with nulls
// for what never happened.
func TestRefusedSessionIsPublished(t *testing.T) {

	event := newSessionEvent(2)
	event.identify(ticket.Claims{ID: "t1", Subject: "p1", Language: "go"})
	event.refuse("player_busy", 0, errors.New("busy"))

	data := ended(t, event)

	if *data.PlayerID != "p1" || data.SetupMS != nil {
		t.Errorf("want the player and nulls, got %+v", data)
	}

	if data.Outcome != outcomeRefused || data.Reason != "player_busy" ||
		data.SessionID != event.id || data.EndedAt.Before(data.StartedAt) {
		t.Errorf("got %+v", data)
	}
}

// TestAnonymousSessionIsNotPublished keeps a connection without a valid
// ticket out of the events: anyone may open one.
func TestAnonymousSessionIsNotPublished(t *testing.T) {

	event := newSessionEvent(2)
	event.refuse("bad_ticket", 0, errors.New("bad"))

	published := &recorder{}
	event.emit(slog.New(slog.NewJSONHandler(io.Discard, nil)), published)

	if len(published.names) != 0 {
		t.Errorf("published %v", published.names)
	}
}

// TestEndedSessionIsPublished publishes who ran the session and its
// numbers.
func TestEndedSessionIsPublished(t *testing.T) {

	event := newSessionEvent(2)
	event.identify(ticket.Claims{
		ID: "t1", Subject: "p1", Language: "python",
	})
	event.active = 1
	event.stats = &session.Stats{SetupDuration: 300 * time.Millisecond}
	event.stats.MessagesIn.Store(5)
	event.stats.MessagesOut.Store(7)
	event.finish(nil)

	data := ended(t, event)

	if *data.PlayerID != "p1" || *data.Language != "python" ||
		*data.SetupMS != 300 || data.FirstReplyMS != nil {
		t.Errorf("got %+v", data)
	}

	if data.Outcome != outcomeEnded || data.MessagesIn != 5 ||
		data.MessagesOut != 7 || data.ActiveSessions != 1 {
		t.Errorf("got %+v", data)
	}
}
