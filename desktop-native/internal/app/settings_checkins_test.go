package app

import (
	"encoding/json"
	"image/png"
	"net/http"
	"os"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"

	"github.com/yetone/alma/desktop-native/internal/checkins"
	"github.com/yetone/alma/desktop-native/internal/i18n"
)

func TestEverOSCheckInControls(t *testing.T) {
	var calls atomic.Int32
	sh := newSettingsHarnessWith(t, "checkins", 820, func(w http.ResponseWriter, r *http.Request) bool {
		if r.URL.Path != "/api/everos/check-in/preview" {
			return false
		}
		if r.Method != "POST" || r.URL.RawQuery != "" {
			t.Errorf("preview request: %s %s", r.Method, r.URL)
		}
		calls.Add(1)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(checkins.ExamplePreview())
		return true
	})
	sh.frames(14)
	if !sh.navHas("Check-ins") {
		t.Fatal("check-ins missing from sidebar")
	}
	for _, query := range []string{"EverOS", "Plans only", "preview now", "只跟进待办", "体验示例"} {
		found := false
		for _, hit := range sh.a.settingsSearch(query) {
			if hit.tab == "checkins" {
				found = true
				break
			}
		}
		if !found {
			t.Errorf("Check-ins page not found for %q", query)
		}
	}
	sh.click(t, "Sample day")
	sh.frames(6)
	if !sh.tt.HasText("Why now?") {
		t.Fatalf("sample missing sources: %q", sh.tt.Texts())
	}
	sh.click(t, "13:30")
	sh.frames(5)
	if !sh.tt.HasText("The review was cancelled.") || sh.tt.HasText("Why now?") {
		t.Fatal("cancelled sample leaked a source")
	}
	sh.click(t, "17:30")
	sh.frames(5)
	if !sh.tt.HasText("Still quiet in a new chat.") || calls.Load() != 0 || sh.putCount() != 0 {
		t.Fatal("sample changed the live profile")
	}
	sh.click(t, "My chat")
	sh.frames(6)
	sh.clickSwitch(t, "Plans only")
	sh.waitPut(t, 1)
	sh.mu.Lock()
	memory, _ := sh.puts[0]["memory"].(map[string]any)
	sh.mu.Unlock()
	if memory["checkInPlansOnly"] != true || calls.Load() != 0 {
		t.Fatalf("expected opt-in only, got %v, %d preview requests", memory, calls.Load())
	}
	sh.click(t, "Preview now")
	for i := 0; i < 80 && !sh.tt.HasText("Why now?"); i++ {
		sh.frames(1)
	}
	if calls.Load() != 1 || !sh.tt.HasText("Why now?") || !sh.tt.HasText("EverOS · Indexed memory") {
		t.Fatalf("preview not displayed: %q", sh.tt.Texts())
	}
	sh.click(t, "Hide preview")
	sh.frames(4)
	if sh.tt.HasText("Why now?") {
		t.Fatal("hidden preview still visible")
	}
}

func saveCheckInFrame(t *testing.T, sh *settingsHarness, name string) {
	t.Helper()
	sh.tt.Move(1, 1)
	sh.tt.Advance(480 * time.Millisecond)
	sh.frames(5)
	file, err := os.Create(name)
	if err != nil {
		t.Fatal(err)
	}
	err = png.Encode(file, sh.tt.Image())
	if closeErr := file.Close(); closeErr != nil {
		t.Fatal(closeErr)
	}
	if err != nil {
		t.Fatal(err)
	}
}

// ALMA_CHECKIN_SHOTS exports the real MyGo panes using only synthetic data.
// The test server returns a recorded preview. No personal chat is accessed.
func TestEverOSSampleShots(t *testing.T) {
	dir := os.Getenv("ALMA_CHECKIN_SHOTS")
	if dir == "" {
		t.Skip("set ALMA_CHECKIN_SHOTS for native screenshots")
	}
	if err := os.MkdirAll(dir, 0755); err != nil {
		t.Fatal(err)
	}
	for _, lang := range []string{"en", "zh"} {
		for _, scheme := range []string{"light", "dark"} {
			t.Run(lang+"-"+scheme, func(t *testing.T) {
				sh := newSettingsHarnessWith(t, "checkins", 795, func(w http.ResponseWriter, r *http.Request) bool {
					if r.URL.Path != "/api/everos/check-in/preview" {
						return false
					}
					w.Header().Set("Content-Type", "application/json")
					_ = json.NewEncoder(w).Encode(checkins.ExamplePreview())
					return true
				})
				i18n.SetLanguage(lang)
				sh.a.themeSetting = "system"
				sh.a.settingsTree = map[string]any{"general": map[string]any{"theme": "system", "language": lang}}
				sh.tt.SetDark(scheme == "dark")
				sh.tt.SetScale(2)
				sh.tt.SetSize(1000, 750)
				sh.frames(16)
				if scheme == "light" {
					sh.clickSwitch(t, checkins.Text("plans"))
					sh.waitPut(t, 1)
					sh.click(t, checkins.Text("preview"))
					for i := 0; i < 80 && !sh.tt.HasText(checkins.Text("why")); i++ {
						sh.frames(1)
					}
					if !sh.tt.HasText(checkins.Text("why")) {
						t.Fatal("preview did not load")
					}
					saveCheckInFrame(t, sh, filepath.Join(dir, lang+"-light-preview.png"))
				}
				sh.click(t, checkins.Text("example"))
				sh.frames(8)
				for i, key := range []string{"open", "cancel", "restart"} {
					if i > 0 {
						sh.click(t, []string{"09:30", "13:30", "17:30"}[i])
					}
					saveCheckInFrame(t, sh, filepath.Join(dir, lang+"-"+scheme+"-"+key+".png"))
				}
			})
		}
	}
}
