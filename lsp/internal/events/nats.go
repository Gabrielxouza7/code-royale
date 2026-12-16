package events

// --- IMPORTS ---
import (
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"code-royale/lsp/internal/logging"

	"github.com/nats-io/nats.go"
	"github.com/nats-io/nats.go/jetstream"
)

// --- GLOBALS ---

// every event goes under this subject, followed by its name
const Subjects = "royale.events"

// how long a publish may take before it is given up and logged
const publishTimeout = 2 * time.Second

// --- CODE ---

// envelope wraps every event, the same for every service.
type envelope struct {
	ID         string    `json:"id"`
	Name       string    `json:"name"`
	Version    int       `json:"version"`
	Source     string    `json:"source"`
	OccurredAt time.Time `json:"occurred_at"`
	Data       any       `json:"data"`
}

// NATS publishes to NATS JetStream: the only code that knows the broker.
type NATS struct {
	conn     *nats.Conn
	stream   jetstream.JetStream
	source   string
	subjects string
	logger   *slog.Logger

	// publishes going on, so closing waits for them
	pending sync.WaitGroup
}

// NewNATS connects in the background, and keeps trying: nothing waits for
// the broker. Events go under subjects; tests use their own.
func NewNATS(url, source, subjects string, logger *slog.Logger) (
	*NATS,
	error,
) {

	conn, err := nats.Connect(url,
		nats.RetryOnFailedConnect(true),
		nats.MaxReconnects(-1),
	)

	if err != nil {
		return nil, fmt.Errorf("NATS_URL: %w", err)
	}

	stream, err := jetstream.New(conn)

	if err != nil {
		conn.Close()
		return nil, fmt.Errorf("nats: %w", err)
	}

	return &NATS{
		conn:     conn,
		stream:   stream,
		source:   source,
		subjects: subjects,
		logger:   logger,
	}, nil
}

// Publish sends the event without waiting; a failure is logged and the
// event is lost.
func (n *NATS) Publish(name string, data any) {

	n.pending.Add(1)

	go func() {
		defer n.pending.Done()

		if err := n.send(name, data); err != nil {
			logging.Log(n.logger, slog.LevelError, logging.EventPublishFailed,
				slog.String("event_name", name),
				slog.String("error", err.Error()),
			)
		}
	}()
}

// Close waits for the events being published, then closes the connection.
func (n *NATS) Close() {
	n.pending.Wait()
	n.conn.Close()
}

// send wraps the event in its envelope and publishes it.
func (n *NATS) send(name string, data any) error {

	event := envelope{
		ID:         newID(),
		Name:       name,
		Version:    1,
		Source:     n.source,
		OccurredAt: time.Now().UTC(),
		Data:       data,
	}

	payload, err := json.Marshal(event)

	if err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(context.Background(), publishTimeout)
	defer cancel()

	// the id lets the stream drop a publish that is repeated
	_, err = n.stream.Publish(ctx, n.subjects+"."+name, payload,
		jetstream.WithMsgID(event.ID))

	return err
}

// newID makes a random uuid, version 4.
func newID() string {

	b := make([]byte, 16)
	_, _ = rand.Read(b)

	b[6] = b[6]&0x0f | 0x40
	b[8] = b[8]&0x3f | 0x80

	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10],
		b[10:])
}
