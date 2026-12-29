// Package checkins renders the same evidence and sample timeline in Alma
// Settings and the optional standalone WebAssembly demo. It performs no I/O.
package checkins

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"time"

	"github.com/egoist/mygo/ui"
	"github.com/yetone/alma/desktop-native/internal/api/checkin"
	"github.com/yetone/alma/desktop-native/internal/i18n"
	"github.com/yetone/alma/desktop-native/internal/theme"
)

// These are the public recordings written by integrations/everos/run.sh proof.
// No sample action reads the current account or changes its settings.
//
//go:embed samples/full-dispatch.json
var recordedCheckIns []byte

//go:embed samples/baseline-dispatch.json
var originalCheckIns []byte

type checkInMoment struct {
	Phase   string          `json:"phase"`
	At      string          `json:"at"`
	Preview checkin.Preview `json:"preview"`
	Default struct {
		Requests int `json:"requests"`
	} `json:"default"`
	Filtered struct {
		Requests int `json:"requests"`
	} `json:"plansOnly"`
}

//go:embed samples/zh-full-dispatch.json
var chineseCheckIns []byte

//go:embed samples/zh-baseline-dispatch.json
var originalChineseCheckIns []byte

var sampleChecks, baselineChecks, zhChecks, zhBaseline []checkInMoment

func loadCheckInDay(full, base []byte) ([]checkInMoment, []checkInMoment) {
	var a, b []checkInMoment
	if json.Unmarshal(full, &a) != nil || json.Unmarshal(base, &b) != nil || len(a) != 3 || len(b) != len(a) {
		return nil, nil
	}
	return a, b
}

func init() {
	sampleChecks, baselineChecks = loadCheckInDay(recordedCheckIns, originalCheckIns)
	zhChecks, zhBaseline = loadCheckInDay(chineseCheckIns, originalChineseCheckIns)
}

func recordedDay() ([]checkInMoment, []checkInMoment) {
	if i18n.Language() == "zh" && len(zhChecks) > 0 {
		return zhChecks, zhBaseline
	}
	return sampleChecks, baselineChecks
}

func Text(key string) string { return i18n.T("settings.everos."+key, key) }

func caption(c *ui.Context, p *theme.Palette, value string) {
	ui.Text(c, value).FontSize(12).LineHeight(1.4).TextColor(p.MutedForeground)
}

func HasExample() bool {
	day, _ := recordedDay()
	return len(day) > 0
}

// Example is the exact native view shared with the browser. Only its selected
// moment is mutable. The synthetic sources and counters are never edited.
func Example(c *ui.Context, p *theme.Palette, moment *int) {
	day, _ := recordedDay()
	if len(day) == 0 {
		return
	}
	if *moment < 0 || *moment >= len(day) {
		*moment = 0
	}
	checkInTimeline(c, p, moment)
	checkInSummary(c, p, &day[*moment].Preview, *moment, true)
}

func Live(c *ui.Context, p *theme.Palette, preview *checkin.Preview, filter bool) {
	checkInSummary(c, p, preview, -1, filter)
}

func ExamplePreview() checkin.Preview {
	day, _ := recordedDay()
	if len(day) == 0 {
		return checkin.Preview{}
	}
	return day[0].Preview
}

func Accent(p *theme.Palette) ui.Color {
	if p.Dark {
		return ui.Hex("#99C9FF")
	}
	return ui.Hex("#134F9C")
}

func checkInTimeline(c *ui.Context, p *theme.Palette, moment *int) {
	day, _ := recordedDay()
	ui.Row(c.Key("times")).Gap(6).Children(func() {
		for i, key := range []string{"open", "cancel", "restart"} {
			stamp := checkInTime(day[i].At, true, "15:04")
			label := Text(key)
			active := *moment == i
			button := ui.ButtonBase(c.Key(key)).Label(stamp+" "+label).Selected(active).Grow(1).Basis(0).MinWidth(0).Radius(11).Padding(10, 12)
			ink, sub := p.Foreground, p.MutedForeground
			border := p.Border.Alpha(.65)
			if active {
				border = ui.Hex(scenes[i].color)
				button.Background(border)
				ink = ui.Hex("#FFFFFF")
				sub = ink.Alpha(.92)
			} else if button.Hovered() {
				button.Background(p.Muted)
			}
			if button.FocusVisible() {
				border = p.Primary
			}
			button.Border(1, border)
			button.Children(func() {
				ui.Column(c).Gap(3).AlignItems(ui.Start).Children(func() {
					ui.Text(c, stamp).FontSize(16).FontWeight(610).TextColor(ink)
					ui.Text(c, label).FontSize(12).TextColor(sub)
				})
			})
			if button.Clicked() {
				*moment = i
			}
		}
	})
}

func checkInTime(stamp string, sample bool, format string) string {
	t, err := time.Parse(time.RFC3339, stamp)
	if err != nil {
		return ""
	}
	loc := time.Local
	if sample {
		loc = time.FixedZone("Shanghai", 8*60*60)
	}
	return t.In(loc).Format(format)
}

func checkInSummary(c *ui.Context, p *theme.Palette, preview *checkin.Preview, moment int, filter bool) {
	sample := moment >= 0
	ready := preview.Reason == "ready"
	title, desc := "quiet", preview.Reason
	if ready {
		title, desc = "ready", "eligible"
	} else if desc == "unavailable" || desc == "disabled" || desc == "no-main" {
		title = "blocked"
	} else if !filter {
		title = "empty"
	}
	if sample {
		title = []string{"sampleReady", "sampleCancel", "sampleLater"}[moment]
		desc = []string{"sampleAsk", "sampleStop", "sampleBack"}[moment]
	}
	brand := "Alma × EverOS"
	if !sample {
		switch preview.Scope {
		case "indexed":
			brand = Text("scopeIndexed")
		case "markdown":
			brand = Text("scopeMarkdown")
		case "chat":
			brand = Text("scopeChat")
		default:
			brand = Text("scopeUnknown")
		}
		if title == "blocked" {
			brand = Text("scopeUnknown")
		}
	}
	Banner(c, moment, preview.CheckedAt, brand, Text(title), Text(desc), p.Foreground)
	if ready {
		ui.Column(c.Key("why")).Gap(4).Children(func() {
			ui.Text(c, Text("why")).FontSize(16).FontWeight(620).TextColor(p.Foreground)
			for i, source := range preview.Sources {
				checkInSourceRow(c.Key(i), p, source, sample)
			}
		})
	} else if sample {
		ui.Column(c.Key("stopped")).Gap(8).Padding(16, 18).Border(1, p.Border).Radius(12).Children(func() {
			ui.Text(c, Text("guard")).FontSize(15).FontWeight(600).TextColor(Accent(p))
			ui.Text(c, Text("noSources")).FontSize(13).LineHeight(1.4).TextColor(p.MutedForeground)
		})
	} else if title != "blocked" {
		note := "standard"
		if filter {
			note = "skip"
		}
		caption(c, p, Text(note))
	}
	if sample {
		checkInComparison(c, p, moment)
		caption(c, p, Text("sampleHint"))
	}
}

func checkInSourceRow(c *ui.Context, p *theme.Palette, source checkin.Source, sample bool) {
	kind := "sourcePlan"
	if source.Kind == "preference" {
		kind = "sourcePref"
	} else if source.Kind == "reference" {
		kind = "sourceRef"
	}
	origin := source.Label
	if source.Kind != "reference" {
		origin = Text(source.Origin)
		if stamp := checkInTime(source.At, sample, "01/02"); stamp != "" {
			origin += "  ·  " + stamp
		}
	}
	accent := Accent(p)
	ui.Row(c).AlignItems(ui.Start).Gap(13).Padding(7, 0).Children(func() {
		ui.Box(c).Size(32, 32).Radius(16).Background(accent.Alpha(.08)).Justify(ui.Center).AlignItems(ui.Center).Children(func() {
			symbol := snClock
			if source.Kind == "reference" {
				symbol = siDataFileText
			} else if source.Kind == "preference" {
				symbol = snBrain
			}
			ui.Icon(c, symbol).Size(17, 17).TextColor(accent)
		})
		ui.Column(c).Grow(1).Basis(0).MinWidth(0).Gap(4).Children(func() {
			ui.Row(c).Gap(9).Wrap().AlignItems(ui.Center).Children(func() {
				ui.Text(c, Text(kind)).FontSize(12).FontWeight(610).TextColor(accent)
				ui.Text(c, origin).FontSize(12).TextColor(p.MutedForeground)
			})
			ui.Text(c, source.Text).FontSize(14).LineHeight(1.4).TextColor(p.Foreground).Selectable()
		})
	})
}

// Show each independent dispatch counter rather than inferring calls from
// visible chat bubbles. These numbers are limited to the recorded example.
func checkInComparison(c *ui.Context, p *theme.Palette, moment int) {
	captures, baseline := recordedDay()
	accent := Accent(p)
	ui.Column(c.Key("count-grid")).Gap(1).Padding(2, 0).Children(func() {
		for row, name := range []string{"count", "base", "standardMemory", "plans"} {
			color := p.Foreground
			size := float32(13)
			weight := 490
			line := ui.Row(c.Key(name)).AlignItems(ui.Center).MinHeight(27).Padding(5, 9).Radius(6)
			switch row {
			case 0:
				color = p.MutedForeground
				size = 12
			case 3:
				color = accent
				weight = 630
				line.Background(accent.Alpha(.09))
			}
			line.Children(func() {
				ui.Text(c, Text(name)).Grow(2.2).Basis(0).MinWidth(0).TextColor(color).FontSize(size).FontWeight(weight)
				total := 0
				for i, entry := range captures {
					count := []int{0, baseline[i].Default.Requests, entry.Default.Requests, entry.Filtered.Requests}[row]
					total += count
					value := fmt.Sprint(count)
					col := color
					bold := weight
					if i == moment {
						col = accent
						bold = 650
					}
					if row == 0 {
						value = checkInTime(entry.At, true, "15:04")
					}
					ui.Text(c, value).Grow(1).Basis(0).MinWidth(0).TextAlign(ui.Center).FontSize(size).FontWeight(bold).TextColor(col)
				}
				value := fmt.Sprint(total)
				if row == 0 {
					value = Text("total")
				}
				ui.Text(c, value).Grow(1).Basis(0).MinWidth(0).TextAlign(ui.Center).FontSize(size).FontWeight(650).TextColor(color)
			})
		}
	})
}
