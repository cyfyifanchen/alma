package checkins

import (
	"testing"

	"github.com/egoist/mygo/ui"
)

func TestEverOSSampleMatchesBothReceipts(t *testing.T) {
	if len(sampleChecks) != 3 || len(baselineChecks) != 3 {
		t.Fatal("regenerate the recordings")
	}
	for _, pair := range [][2][]checkInMoment{{sampleChecks, baselineChecks}, {zhChecks, zhBaseline}} {
		if len(pair[0]) != 3 || len(pair[1]) != 3 {
			t.Fatal("missing language sample")
		}
		for i, s := range pair[0] {
			b := pair[1][i]
			if b.At != s.At || b.Phase != s.Phase || b.Default.Requests != 1 || s.Default.Requests != 1 || s.Preview.CheckedAt != s.At {
				t.Fatal("mismatched clocks or controls")
			}
			if i == 0 && (s.Filtered.Requests != 1 || s.Preview.Reason != "ready" || len(s.Preview.Sources) != 3) {
				t.Fatal("expected a plan with three sources")
			}
			if i != 0 && (s.Filtered.Requests != 0 || s.Preview.Reason != "cancelled" || len(s.Preview.Sources) != 0) {
				t.Fatal("unexpected prompt after cancellation")
			}
		}
	}
}

func TestSampleSceneFollowsRecordedMoment(t *testing.T) {
	for i, sc := range scenes {
		if sceneIndex(i, "") != i || sc.image() == nil {
			t.Fatalf("missing image for scene %d", i)
		}
		for _, box := range []ui.Rect{{X: 10, Y: 3, W: 485, H: 146}, {W: 190, H: 122}} {
			draw := sc.crop(box)
			if draw.X > box.X || draw.Y > box.Y || draw.X+draw.W < box.X+box.W-.01 || draw.Y+draw.H < box.Y+box.H-.01 {
				t.Errorf("scene %d leaves a gap for %+v", i, box)
			}
		}
	}
}
