package cron

import (
	"context"
	"testing"
	"time"

	"github.com/yetone/alma/server-go/internal/jsonx"
)

func TestPersonalReviewKeepsOperationDeadline(t *testing.T) {
	var useLongClient bool
	s := Service{Node: func(ctx context.Context, _ any, long bool) (any, error) {
		limit, ok := ctx.Deadline()
		if !ok || time.Until(limit) > 30*time.Second || time.Until(limit) < 20*time.Second {
			t.Errorf("unexpected deadline for personal check-in: %v", limit)
		}
		useLongClient = long
		return jsonx.NewObject(), nil
	}}
	for _, enabled := range []bool{true, false} {
		p, job := jsonx.NewObject(), jsonx.NewObject()
		p.Set("personalCheckIn", enabled)
		job.Set("payload", p)
		if _, err := s.node(false, "main-prepare", "job", job, "threadId", "main"); err != nil || useLongClient != enabled {
			t.Errorf("personal=%v, long=%v, err=%v", enabled, useLongClient, err)
		}
	}
}
