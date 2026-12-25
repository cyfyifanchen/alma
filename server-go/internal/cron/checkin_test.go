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

func TestPlansOnlySkipsBeforeCreatingASideThread(t *testing.T) {
	h := newHarness(t)
	h.on["main-prepare"] = func(b *jsonx.Object) (any, error) {
		return mkObj("found", true, "skipCheckIn", true), nil
	}
	job := h.mustAdd(`{"name":"check in","scheduleType":"cron","schedule":"0 3 1 * *","executionMode":"main","payload":{"systemEvent":"Check in","personalCheckIn":true,"threadId":"main"}}`)
	h.due(job)
	h.eventually("a skipped receipt", func() bool {
		runs := h.runs(job)
		return len(runs) == 1 && runs[0]["completedAt"] != nil
	})
	if h.runError(job) != "[Skipped] No open check-in plan" || len(h.opsOf("thread")) != 0 || len(h.sent()) != 0 || len(h.opsOf("post")) != 0 {
		t.Fatalf("quiet check-in created work: %#v", h.runs(job))
	}
}
