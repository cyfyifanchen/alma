package cronops

import (
	"database/sql"
	"testing"

	"github.com/yetone/alma/server-go/internal/personal"
	"github.com/yetone/alma/server-go/internal/routetest"
)

func TestPersonalReviewRoutesOnlyDefaultCheckInToNode(t *testing.T) {
	db := routetest.DB(t, effortSchema)
	ops := &Ops{DB: func() *sql.DB { return db }, DataDir: t.TempDir()}
	for _, tt := range []struct {
		key        string
		value      any
		expectNode bool
	}{
		{"personalCheckIn", true, true},
		{"personalCheckIn", false, false},
		{"threadId", "other", false},
		{"systemEvent", "custom", false},
		{"agentTurn", "one", false},
		{"viaAgent", true, false},
		{"deliverTo", "destination", false},
	} {
		p := obj("personalCheckIn", true, "threadId", "main", "systemEvent", personal.CheckInPrompt)
		p.Set(tt.key, tt.value)
		out, handled, err := ops.Handle("main-prepare", obj("threadId", "main", "job", obj("name", "Check in", "payload", p)))
		if err != nil || handled == tt.expectNode {
			t.Errorf("setting %s=%v, handled=%v err=%v", tt.key, tt.value, handled, err)
		}
		if handled && out.Val("found") != false {
			t.Errorf("normal preparation must still report a missing thread")
		}
	}
}
