package events

// --- IMPORTS ---
import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"log/slog"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/nats-io/nats.go"
	"github.com/nats-io/nats.go/jetstream"
)

// --- CODE ---

// natsURL is NATS_URL, the dev compose's by default.
func natsURL() string {

	if url := os.Getenv("NATS_URL"); url != "" {
		return url
	}

	return "nats://localhost:4222"
}

// testStream makes a stream only this test uses, dropped after it, and
// returns its subjects.
func testStream(t *testing.T) (jetstream.Stream, string) {

	t.Helper()

	conn, err := nats.Connect(natsURL())

	if err != nil {
		t.Fatalf("%s: %v", natsURL(), err)
	}

	manager, _ := jetstream.New(conn)

	buffer := make([]byte, 8)
	_, _ = rand.Read(buffer)
	id := hex.EncodeToString(buffer)
	subjects := "test." + id

	stream, err := manager.CreateStream(t.Context(), jetstream.StreamConfig{
		Name:     "TEST_" + id,
		Subjects: []string{subjects + ".>"},
	})

	if err != nil {
		t.Fatal(err)
	}

	t.Cleanup(func() {
		_ = manager.DeleteStream(context.Background(), "TEST_"+id)
		conn.Close()
	})

	return stream, subjects
}

// TestPublishesTheEnvelope sends the event in its envelope, with its id
// as the message id.
func TestPublishesTheEnvelope(t *testing.T) {

	stream, subjects := testStream(t)
	logs := &bytes.Buffer{}

	publisher, err := NewNATS(natsURL(), "lsp", subjects,
		slog.New(slog.NewJSONHandler(logs, nil)))

	if err != nil {
		t.Fatal(err)
	}

	publisher.Publish("lsp.session.ended", map[string]any{"reason": "idle"})
	publisher.Close()

	message, err := stream.GetLastMsgForSubject(t.Context(),
		subjects+".lsp.session.ended")

	if err != nil {
		t.Fatal(err, logs.String())
	}

	var event envelope

	if err := json.Unmarshal(message.Data, &event); err != nil {
		t.Fatal(err)
	}

	if event.Name != "lsp.session.ended" || event.Source != "lsp" ||
		event.Version != 1 || len(event.ID) != 36 {
		t.Errorf("got %+v", event)
	}

	if message.Header.Get(nats.MsgIdHdr) != event.ID {
		t.Errorf("message id %q, want %q",
			message.Header.Get(nats.MsgIdHdr), event.ID)
	}
}

// TestBrokerDownIsLogged drops the event and logs it, without failing.
func TestBrokerDownIsLogged(t *testing.T) {

	logs := &bytes.Buffer{}

	publisher, err := NewNATS("nats://127.0.0.1:1", "lsp", Subjects,
		slog.New(slog.NewJSONHandler(logs, nil)))

	if err != nil {
		t.Fatal(err)
	}

	started := time.Now()

	publisher.Publish("lsp.session.ended", nil)
	publisher.Close()

	if !strings.Contains(logs.String(), `"event":"event_publish_failed"`) {
		t.Errorf("not logged: %s", logs.String())
	}

	if time.Since(started) > 2*publishTimeout {
		t.Errorf("took %s", time.Since(started))
	}
}
