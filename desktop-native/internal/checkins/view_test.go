package checkins

import "testing"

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
